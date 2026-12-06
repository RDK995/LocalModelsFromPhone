import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redisolation-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep them, pass nothing else through quietly.
const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// M63p T2 (FR118): red/green job rule on; three attempts per task so a rejected stage can be tried again.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 3, redGreen: true } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      // red until src/greet.ts gets a loud mode: greet(name, true) must shout
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const extraSteps = JSON.stringify({
  files: [
    ...JSON.parse(goodSteps).files,
    { path: "features/steps/unused.steps.ts", content: "export const unused = 1;\n" },
  ],
});
const wt = () => join(worktreesDir, currentJobId);
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);

/** Create a job, approve it, script the replies from the step definitions on. Returns the job id. */
let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function approvedWith(steps: string, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const checksOf = (job: any) => job.checks.map((c: any) => `${c.check}:${c.exit_status === 0 ? "ok" : "fail"}`);
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const lastUser = (r: any) => r.messages.at(-1).content as string;

const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
/** A scripted reply that first changes the worktree with fs (something the server's edit action refuses), then answers. */
const doing = (change: () => void, reply: string) => () => {
  change();
  return reply;
};
const guards = (job: any) => job.checks.filter((c: any) => c.check === "guard");
const frozenCount = (job: any) => gitCount(job.worktree.path, job.frozen_checks.commit);

const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const worktreeFile = (job: any, path: string) => readFileSync(join(job.worktree.path, path), "utf-8");

// FR201 (1), (2), (4), (5), AC200 (c): a protected red test that leaks state between its tests goes back to red once.
const LOUD = "src/loud.test.ts";
const LOUD_CALL = '(greet as (n: string, l?: boolean) => string)("Ann", true)';
/** Passes alone, fails in the full file: `calls` is never cleared, so the second test sees two entries. */
const leaking = (tag: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst calls: string[] = [];\n\ntest("records ${tag} first", () => {\n  calls.push("a");\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n\ntest("counts ${tag} calls", () => {\n  calls.push("b");\n  expect(calls.length).toBe(1);\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
const CLEAN = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
const ALWAYS_RED = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\n${[1, 2, 3, 4].map((n) => `test("fails ${n}", () => {\n  expect(greet("Ann").length + ${n}).toBe(0);\n});\n`).join("\n")}`;
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const clashes = (job: any) => job.events.filter((e: any) => e.kind === "red_test_isolation_clash");
const isolationRuns = (job: any) => job.checks.filter((c: any) => c.command.includes(" -t "));
const stages = (job: any) => job.task_stages.map((s: any) => `${s.stage}:${s.result}:${s.attempt}`);
const settled = (j: any) => j.state !== "running" && j.state !== "planning" && j.state !== "waiting_for_you";
const GREEN = edit("src/greet.ts", "", GREET_LOUD);

describe("a protected red test that leaks state between its tests (FR201)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC2: a test that passes alone but fails in the full file: one clash event, the test removed, a fresh red stage in the same attempt", async () => {
    const seen: any[] = [];
    const atFreshRed = (reply: string) => () => {
      const job = JSON.parse(readFileSync(join(jobsDir, `${currentJobId}.json`), "utf-8"));
      seen.push({
        testExists: existsSync(join(job.worktree.path, LOUD)),
        protectedPaths: (job.protected_tests ?? []).map((t: any) => t.path),
        feedback: lastUser(requests[requests.length - 1]),
        clashEvents: clashes(job).length,
        kinds: kinds(job),
      });
      return reply;
    };
    const id = await approved([planOf(task), edit(LOUD, "", leaking("a")), finish, GREEN, finish, atFreshRed(edit(LOUD, "", CLEAN)), finish, GREEN, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expect(clashes(job)[0].detail).toContain(`"counts a calls"`);
    expect(clashes(job)[0].detail).toContain(LOUD);
    expect(seen.length).toBe(1);
    expect(seen[0].clashEvents).toBe(1);
    expect(seen[0].testExists).toBe(false);
    expect(seen[0].protectedPaths).not.toContain(LOUD);
    expect(seen[0].feedback).toContain("counts a calls");
    expect(seen[0].feedback).toContain("beforeEach");
    expect(seen[0].feedback).toContain("share state");
    for (const kind of ["task_split", "task_split_skipped", "task_question", "task_retry", "task_retry_fresh"]) expect(seen[0].kinds).not.toContain(kind);
    expect(isolationRuns(job).length).toBe(1);
    expect(isolationRuns(job)[0].command).toContain("-t");
    expect(isolationRuns(job)[0].exit_status).toBe(0);
    // same attempt: the green stage that failed and the fresh red stage both say attempt 1
    expect(stages(job).slice(0, 3)).toEqual(["red:passed:1", "green:failed:1", "red:passed:1"]);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(CLEAN) }]);
  }, 240000);

  it("AC2: four failing tests that fail alone too: at most 3 isolation runs, no clash, none more for the same file hash", async () => {
    const id = await approved([planOf(task), edit(LOUD, "", ALWAYS_RED), finish, finish, finish]);
    const job = await waitUntil(id, (j) => settled(j) && j.checks.filter((c: any) => c.check === "unit" && c.exit_status !== 0).length >= 2, "two failed unit checks");
    expect(clashes(job).length).toBe(0);
    expect(isolationRuns(job).length).toBe(3);
    expect(isolationRuns(job).every((c: any) => c.exit_status !== 0)).toBe(true);
    expect(job.checks.filter((c: any) => c.check === "unit" && c.exit_status !== 0).length).toBeGreaterThanOrEqual(2);
  }, 240000);

  it("AC2: a unit command that is not bun test never runs isolation (gate, unit level: a Python job-API test is impractical)", async () => {
    const { isBunTestRunner } = await import("../jobs/redIsolation");
    for (const command of ["pytest tests/test_x.py", "uv run pytest", "python -m pytest", "npm test", "bunx vitest"]) expect(isBunTestRunner(command)).toBe(false);
    expect(isBunTestRunner("bun test src/loud.test.ts")).toBe(true);
  });

  it("AC2: a second leak in the same task: no second clash event, today's path follows", async () => {
    const id = await approved([planOf(task), edit(LOUD, "", leaking("a")), finish, GREEN, finish, edit(LOUD, "", leaking("b")), finish, GREEN, finish]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "task_retry"), "task_retry");
    expect(clashes(job).length).toBe(1);
    expect(isolationRuns(job).length).toBe(1); // only the first leak was isolated
    // today's path: the second red test is protected, green fails again, the replies run out, the loop guard stops the attempt and the ladder retries
    const k: string[] = kinds(job);
    expect(k.slice(k.indexOf("red_test_isolation_clash"), k.indexOf("task_retry") + 1)).toEqual(["red_test_isolation_clash", "red_passed", "check_failed", "loop_guard", "task_retry"]);
    expect(stages(job).slice(0, 4)).toEqual(["red:passed:1", "green:failed:1", "red:passed:1", "green:failed:1"]);
    for (const kind of ["task_split", "task_split_skipped", "task_question"]) expect(k).not.toContain(kind);
  }, 240000);
});
