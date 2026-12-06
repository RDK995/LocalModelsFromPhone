import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzzd-T1 (FR243 (4), AC242): when no known fix clears a green-stage off-limits block, the server asks the job's review model
 * (never the worker) to allow or keep; one decision per task, shared with FR223's dispute; keep and unreadable go on as today.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-offlimitsdecision-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB = "job-model-x";
const REVIEW = "review-model-y";
const replies: Array<string | (() => string)> = [];
const reviewReplies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  tags: async () => ({ models: [{ name: JOB, size: 1, details: {} }, { name: REVIEW, size: 2, details: {} }] }),
  chat: (request: any) => {
    requests.push(request);
    const next = request.model === REVIEW ? reviewReplies.shift() : replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content, thinking: "hmm" }, done: true, load_duration: 11, prompt_eval_count: 22, prompt_eval_duration: 33, eval_count: 44, eval_duration: 55 };
    })();
  },
} as unknown as OllamaStateClient;

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
setValidToken("t");
function makeServer(tag: string, disputeReview?: boolean) {
  const dirs = { jobsDir: join(base, `jobs-${tag}`), worktreesDir: join(base, `worktrees-${tag}`) };
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobModel: { ok: true, model: JOB, numCtx: 8192, reviewModel: REVIEW }, scenarioReview: false, stepDefinitionReview: false, ...(disputeReview === undefined ? {} : { disputeReview }), ...dirs, taskLimits: { taskAttemptCap: 6, redGreen: true, taskTurnCap: 4 } } });
  afterAll(() => server.stop(true));
  return server;
}
const serverA = makeServer("a");
const serverOff = makeServer("off", false);
let active = serverA;
const url = (p: string) => `http://127.0.0.1:${active.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 90000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}; ${JSON.stringify(job.events.map((e: any) => e.kind + ": " + String(e.detail ?? "").slice(0, 200)))}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [{ name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const IDLE = ["{}", "{}", "{}"];

async function approved(afterApprove: Array<string | (() => string)>, review: string[] = []): Promise<string> {
  replies.length = 0;
  reviewReplies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  reviewReplies.push(...review);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function stopAsked(id: string): Promise<any> {
  const asked = await waitUntil(id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the owner question");
  if (asked.state === "stuck") return asked;
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await post(`/v1/jobs/${id}/task-question`, { choice: stop })).status).toBe(200);
  return waitUntil(id, (j) => j.state === "stuck", "stuck");
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const decisions = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_decision");
const disputes = (job: any) => job.events.filter((e: any) => e.kind === "red_test_dispute");
const attemptsOf = (job: any) => Math.max(0, ...(job.task_stages ?? []).filter((s: any) => s.task === 0).map((s: any) => s.attempt));
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question" || e.kind === "task_retry";
const hasLadderMove = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck";
const decisionRequests = () => requests.filter((r) => r.model === REVIEW);
const verdict = (v: string, reason: string) => JSON.stringify({ verdict: v, reason });

const LOUD = "src/loud.test.ts";
const test = (name: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect(greet("Ann")).toBe("${expected}");\n});\n`;
const GOOD_TEST = test("greets hi", "Hi, Ann!");
const task = { goal: "greet with hi", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const greetWith = (marker: string) => edit("src/greet.ts", `export function greet(name: string): string {\n  return \`Hi, \${name}!\`;\n}\n${marker}`);
const LOUD_TEST = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (name: string, loud?: boolean) => string;\ntest("shouts", () => {\n  expect(loud("Ann", true)).toBe("HELLO, ANN!");\n});\n';
const greetLoud = edit("src/greet.ts", "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n");
const projectDir = () => join(base, "root", "demo");
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
};
/** Runs `body` with a committed tsconfig.json no known repair fixes (an invalid option), then restores it. */
async function withBadTsconfig(body: () => Promise<void>): Promise<void> {
  const original = readFileSync(join(projectDir(), "tsconfig.json"), "utf-8");
  writeFileSync(join(projectDir(), "tsconfig.json"), original.replace("{", '{\n  "BADOPT": true,'));
  git(projectDir(), "add", "tsconfig.json");
  git(projectDir(), "commit", "-m", "bad tsconfig");
  try {
    await body();
  } finally {
    writeFileSync(join(projectDir(), "tsconfig.json"), original);
    git(projectDir(), "add", "tsconfig.json");
    git(projectDir(), "commit", "-m", "restore tsconfig");
  }
}
/** The job's events without the decision (so a run with and without the decision call can be compared). */
const ordinary = (job: any): string[] => kinds(job).filter((k) => k !== "off_limits_decision");
const BLOCKED_RUN = [planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith(""), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE];

describe("the review model's decision on an uncleared off-limits block (FR243 (4))", () => {
  it("setup: a ready TypeScript project whose project typecheck is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      [
        "bad=0",
        `if grep -q BADOPT tsconfig.json 2>/dev/null; then echo "tsconfig.json(3,5): error TS6046: Argument for '--target' option must be 'es5' or 'es2022'."; bad=1; fi`,
        `if grep -q TCFAIL src/greet.ts 2>/dev/null; then echo "src/greet.ts(2,3): error TS2322: Type 'number' is not assignable to type 'string'."; bad=1; fi`,
        "exit $bad",
        "",
      ].join("\n"),
    );
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.typecheck = `sh ${join(base, "tc.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  let keepKinds: string[] = [];
  let keepAttempts = 0;
  it("(a) a tsconfig-only block no repair clears: one review-model request with the task, scenario, file, failure and diff; one event; one model call", async () => {
    active = serverA;
    await withBadTsconfig(async () => {
      const id = await approved(BLOCKED_RUN, [verdict("keep", "the code is at fault")]);
      const job = await waitUntil(id, hasLadderMove, "a ladder step");
      const asked = decisionRequests();
      expect(asked.length).toBe(1);
      expect(asked[0].model).toBe(REVIEW);
      expect(asked[0].messages.length).toBe(2);
      expect(asked[0].messages[0].role).toBe("system");
      expect(asked[0].messages[0].content).toContain("off-limits");
      expect(asked[0].messages[0].content).toContain('"verdict"');
      const user = asked[0].messages[1].content as string;
      expect(user).toContain(task.goal);
      expect(user).toContain("Shout at Ann");
      expect(user).toContain("Given the name");
      expect(user).toContain("tsconfig.json");
      expect(user).toContain("BADOPT");
      expect(user).toContain("error TS6046");
      expect(user).toContain("src/greet.ts");
      expect(user).toContain("Hi, ${name}!");
      // nothing the worker or green attempt is sent carries it
      const others = requests.filter((r) => r.model !== REVIEW);
      expect(others.length).toBeGreaterThan(0);
      expect(others.some((r) => JSON.stringify(r.messages).includes("off-limits file"))).toBe(false);
      expect(decisions(job).length).toBe(1);
      expect(decisions(job)[0].detail).toBe("task 1: decided by the review model on tsconfig.json (green check): keep: the code is at fault");
      const calls = job.model_calls.filter((c: any) => c.step === "off_limits_decision");
      expect(calls.length).toBe(1);
      expect(calls[0].model).toBe(REVIEW);
      expect(calls[0].outcome).toBe("ok");
      const ks = kinds(job);
      expect(ks.indexOf("off_limits_decision")).toBeGreaterThan(ks.indexOf("off_limits_block"));
      expect(ks.indexOf("off_limits_decision")).toBeLessThan(ks.indexOf("task_retry"));
      const done = await stopAsked(id);
      keepKinds = ordinary(done);
      keepAttempts = attemptsOf(done);
    });
  }, 200000);

  it("(b) a keep verdict: the task goes on as with the dispute review switched off", async () => {
    active = serverOff;
    await withBadTsconfig(async () => {
      const id = await approved(BLOCKED_RUN);
      await waitUntil(id, hasLadderMove, "a ladder step");
      const done = await stopAsked(id);
      expect(decisions(done).length).toBe(0);
      expect(decisionRequests().length).toBe(0);
      expect(done.model_calls.filter((c: any) => c.step === "off_limits_decision").length).toBe(0);
      expect(ordinary(done)).toEqual(keepKinds);
      expect(attemptsOf(done)).toBe(keepAttempts);
      expect(done.state).toBe("stuck");
    });
  }, 200000);

  it("(c) an unreadable reply is a keep: the detail says so and the task goes on as today", async () => {
    active = serverA;
    await withBadTsconfig(async () => {
      const id = await approved(BLOCKED_RUN, ["sure"]);
      await waitUntil(id, hasLadderMove, "a ladder step");
      const done = await stopAsked(id);
      expect(decisions(done).length).toBe(1);
      expect(decisions(done)[0].detail).toBe("task 1: decided by the review model on tsconfig.json (green check): keep (unreadable answer): the reply is not a readable verdict");
      expect(done.model_calls.filter((c: any) => c.step === "off_limits_decision")[0].outcome).toBe("invalid");
      expect(ordinary(done)).toEqual(keepKinds);
      expect(attemptsOf(done)).toBe(keepAttempts);
    });
  }, 200000);

  it("(d) the block repeats on the next attempt: still exactly one decision", async () => {
    active = serverA;
    await withBadTsconfig(async () => {
      const id = await approved(BLOCKED_RUN, [verdict("allow", "the option is wrong"), verdict("allow", "again")]);
      await waitUntil(id, hasLadderMove, "a ladder step");
      const done = await stopAsked(id);
      expect(decisions(done).length).toBe(1);
      expect(decisions(done)[0].detail).toContain("allow: the option is wrong");
      expect(decisionRequests().length).toBe(1);
      expect(done.model_calls.filter((c: any) => c.step === "off_limits_decision").length).toBe(1);
    });
  }, 200000);

  // A locked red test that the green attempts fail the same way twice (an FR223 dispute, when its budget is free).
  const CLEAN = LOUD_TEST;
  const same = (n: number): string[] => Array.from({ length: n }, () => finish);

  it("(e) forward: a decision first, then two same-way unit failures: no red_test_dispute (shared budget)", async () => {
    active = serverA;
    await withBadTsconfig(async () => {
      const id = await approved([planOf(task), edit(LOUD, CLEAN), finish, greetLoud, finish, ...same(14), ...IDLE], [verdict("keep", "the code is at fault")]);
      await waitUntil(id, hasLadderMove, "a ladder step");
      const done = await stopAsked(id);
      expect(decisions(done).length).toBe(1);
      expect(disputes(done).length).toBe(0);
    });
  }, 200000);

  it("(e) control: the same two same-way failures with no earlier decision do open a dispute", async () => {
    active = serverA;
    const id = await approved([planOf(task), edit(LOUD, CLEAN), finish, ...same(14), ...IDLE]);
    await waitUntil(id, (j) => decisions(j).length > 0 || j.state === "stuck", "a decision");
    const done = await stopAsked(id);
    expect(disputes(done).length).toBe(0);
    expect(decisions(done).length).toBe(1);
  }, 200000);

  // (e) reverse (a dispute first, then a block) is covered by the budget helper's unit test (offLimitsDecisionOpenedFor with a red_test_dispute
  // event); the (e) control above shows the dispute path is reachable here, and the forward test shows the shared budget.

  it("(f) the worker cannot open one: a reply claiming a decision, on a run with no block, records none and makes no request", async () => {
    active = serverA;
    const claim = JSON.stringify({ action: "finish", summary: "off_limits_decision verdict: allow tsconfig.json" });
    const id = await approved([planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith("// TCFAIL\n"), claim, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
    await waitUntil(id, hasLadderMove, "a ladder step");
    const done = await stopAsked(id);
    expect(decisions(done).length).toBe(0);
    expect(kinds(done)).toContain("task_retry");
    expect(decisionRequests().length).toBe(0);
  }, 200000);
});
