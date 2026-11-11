import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redforcedsendback-"));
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
// red/green job rule on; six attempts per task so the ladder can reach its split step.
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

async function approved(afterApprove: string[]): Promise<string> {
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
const OTHER = "src/other.test.ts";
const test = (name: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect(greet("Ann")).toBe("${expected}");\n});\n`;
const PASSES_AT_ONCE = test("greets", "Hello, Ann!");
const NEVER_GREEN = test("greets loudly", "NEVER, Ann!");
const OTHER_FAILS = test("other fails", "ALSO NEVER, Ann!");
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const taskTwoFiles = { ...task, files: ["src/greet.ts", OTHER], unit_test_command: `bun test ${LOUD} ${OTHER}` };
const SEND_BACK_DETAIL = `task 1: ${LOUD} could not be passed and the worker asked to change it; the test goes back to red`;
const TURNED_DOWN = "task 1: Red stage: the new test passed before any code was written";

describe("a forced red test that keeps failing alone goes back to red once (FR205 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 100000);

  it("M63zzzzi-AC3 (a): turned down at once, then an impossible test: one send-back just before the split, then today's split step", async () => {
    const id = await approved([
      planOf(task),
      edit(LOUD, PASSES_AT_ONCE), finish, // attempt 1: passes before any code: turned down
      edit(LOUD, NEVER_GREEN), finish, plain("A"), finish, ...IDLE, // attempt 2: red accepted, green fails
      plain("B"), finish, ...IDLE, // attempt 3: green fails; the ladder would split here: back to red instead
      edit(LOUD, NEVER_GREEN), finish, plain("C"), finish, // the new red attempt, green fails again
    ]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "red_test_send_back") && reachedLadderStep(j), "the send-back and a ladder step");
    expect(job.events.some((e: any) => e.kind === "check_failed" && e.detail.startsWith(TURNED_DOWN))).toBe(true);
    expect(sendBacks(job).length).toBe(1);
    expect(sendBacks(job)[0].detail).toBe(SEND_BACK_DETAIL);
    const k = kinds(job);
    expect(k.indexOf("red_test_send_back")).toBeGreaterThan(k.indexOf("task_retry_fresh"));
    expect(k.slice(0, k.indexOf("red_test_send_back")).some((x) => x === "task_split" || x === "task_split_skipped" || x === "task_question")).toBe(false);
    expect(k.filter((x) => x === "red_passed").length).toBe(2);
    expect(stages(job).filter((x) => x.startsWith("red:passed")).length).toBe(2);
    expect(job.events.slice(k.indexOf("red_test_send_back")).some(LADDER_STEP)).toBe(true);
    await stopAsked(id);
  }, 100000);

  it("M63zzzzi-AC3 (b): the same failing ladder without a passed-at-once turn-down: no send-back, today's split step", async () => {
    const id = await approved([planOf(task), edit(LOUD, NEVER_GREEN), finish, plain("A"), finish, ...IDLE, plain("B"), finish, ...IDLE, plain("C"), finish, ...IDLE]);
    const job = await waitUntil(id, reachedLadderStep, "a ladder step");
    expect(sendBacks(job).length).toBe(0);
    expect(kinds(job)).not.toContain("red_test_send_back");
    await stopAsked(id);
  }, 100000);

  it("M63zzzzi-AC3 (c): a forced red test, but another test file fails too: no send-back, today's split step", async () => {
    const id = await approved([
      planOf(taskTwoFiles),
      edit(LOUD, PASSES_AT_ONCE), finish,
      edit(LOUD, NEVER_GREEN), finish, edit(OTHER, OTHER_FAILS), plain("A"), finish, ...IDLE,
      edit(OTHER, OTHER_FAILS), plain("B"), finish, ...IDLE,
      edit(OTHER, OTHER_FAILS), plain("C"), finish, ...IDLE,
    ]);
    const job = await waitUntil(id, reachedLadderStep, "a ladder step");
    expect(job.events.some((e: any) => e.kind === "check_failed" && e.detail.startsWith(TURNED_DOWN))).toBe(true);
    expect(sendBacks(job).length).toBe(0);
    await stopAsked(id);
  }, 100000);
});
