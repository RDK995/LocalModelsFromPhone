import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redgreenlockedtypecheck-"));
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
setValidToken("t");
// red/green job rule on; six attempts per task.
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 6, redGreen: true } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 40000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}; ${JSON.stringify(job.events.map((e: any) => e.kind + ": " + String(e.detail ?? "").slice(0, 200)))}`);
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
// a green attempt ends once the worker takes no action for three turns in a row
const IDLE = ["{}", "{}", "{}"];
const plain = (word: string) => edit("src/greet.ts", `export function greet(name: string): string {\n  return \`${word}, \${name}!\`;\n}\n`);

async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
/** The ladder ends in a question to the owner; choosing "Stop the job" lets the next job in the queue run. */
async function stopAsked(id: string): Promise<void> {
  const asked = await waitUntil(id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the owner question");
  if (asked.state === "stuck") return;
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await post(`/v1/jobs/${id}/task-question`, { choice: stop })).status).toBe(200);
  await waitUntil(id, (j) => j.state === "stuck", "stuck");
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const stages = (job: any): string[] => job.task_stages.map((s: any) => `${s.stage}:${s.result}:${s.attempt}`);
const sendBacks = (job: any) => job.events.filter((e: any) => e.kind === "red_test_send_back");
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question";
const reachedLadderStep = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck";

const LOUD = "src/loud.test.ts";
const test = (name: string, expected: string, tail = "") =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect(greet("Ann")).toBe("${expected}");\n});\n${tail}`;
// the stand-in project typecheck reports a type error on any file that carries the marker TCFAIL
const BAD_TEST = test("greets hi", "Hi, Ann!", "// TCFAIL\n");
const FIXED_TEST = test("greets hi again", "Hi, Ann!");
const task = { goal: "greet with hi", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const LOCKED_DETAIL = `task 1: the locked test ${LOUD} has type errors of its own, which the code cannot fix; the test goes back to red`;
const greetWith = (marker: string) => edit("src/greet.ts", `export function greet(name: string): string {\n  return \`Hi, \${name}!\`;\n}\n${marker}`);
const hasLadderMove = (j: any) => j.events.some((e: any) => e.kind === "task_retry" || e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question") || j.state === "stuck";

describe("a locked test with type errors of its own goes back to red at once (FR239 (3))", () => {
  it("setup: a ready TypeScript project whose project typecheck is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      [
        "bad=0",
        `if grep -q TCFAIL ${LOUD} 2>/dev/null; then echo "${LOUD}(7,3): error TS2345: Argument of type 'number' is not assignable to parameter of type 'string'."; bad=1; fi`,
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

  let jobId = "";
  const wt = () => join(worktreesDir, jobId);

  it("M63zzzzzw-AC3 (a): the green finish fails only on the locked test's own type errors: back to red at once, no attempt used, no question", async () => {
    const seen: { gone: boolean | null } = { gone: null };
    const id = await approved([
      planOf(task),
      edit(LOUD, BAD_TEST), finish, // red accepted, test locked
      greetWith(""), finish, // green: only the typecheck fails, on the locked test alone
      () => {
        seen.gone = !existsSync(join(wt(), LOUD)); // the worker's next turn: the test file is removed
        return edit(LOUD, FIXED_TEST);
      },
      finish, // red again
      greetWith(""), finish, // green passes the typecheck now
      ...IDLE,
    ]);
    jobId = id;
    const job = await waitUntil(id, (j) => kinds(j).filter((k: string) => k === "red_passed").length === 2, "the second red");
    expect(sendBacks(job).length).toBe(1);
    expect(sendBacks(job)[0].detail).toBe(LOCKED_DETAIL);
    expect(seen.gone).toBe(true);
    // the worker was told the plain reason
    const told = requests.map((r) => r.messages?.at(-1)?.content as string).find((t) => typeof t === "string" && t.includes("has type errors of its own"));
    expect(told).toBeDefined();
    expect(told).toContain("TS2345");
    // no ladder attempt was used: every stage entry so far belongs to attempt 1
    expect(stages(job).every((s: string) => s.endsWith(":1"))).toBe(true);
    expect(stages(job)).toContain("green:failed:1");
    expect(kinds(job)).not.toContain("task_retry");
    expect(kinds(job)).not.toContain("task_question");
    expect(job.task_question ?? null).toBeNull();
    await stopAsked(id);
  }, 100000);

  it("M63zzzzzw-AC3 (b): a second such failure in the same task keeps today's ladder: no second send-back", async () => {
    const id = await approved([
      planOf(task),
      edit(LOUD, BAD_TEST), finish, greetWith(""), finish, // first: sent back
      edit(LOUD, BAD_TEST), finish, greetWith(""), finish, ...IDLE, // second: stays in the ladder
      ...IDLE, ...IDLE, ...IDLE,
    ]);
    jobId = id;
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(sendBacks(job).length).toBe(1);
    expect(kinds(job).filter((k: string) => k === "red_passed").length).toBe(2);
    expect(kinds(job)).toContain("task_retry");
    await stopAsked(id);
  }, 100000);

  it("M63zzzzzw-AC3 (c): the typecheck also names a task code file: no send-back, today's ladder", async () => {
    const id = await approved([planOf(task), edit(LOUD, BAD_TEST), finish, greetWith("// TCFAIL\n"), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
    jobId = id;
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(sendBacks(job).length).toBe(0);
    expect(kinds(job).filter((k: string) => k === "red_passed").length).toBe(1);
    expect(kinds(job)).toContain("task_retry");
    await stopAsked(id);
  }, 100000);
});
