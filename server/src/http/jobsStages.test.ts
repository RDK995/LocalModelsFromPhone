import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-stages-"));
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
// M63q T2 (FR118 stage results): red/green rule and the refactor stage on. The limits object is shared so a test can change a limit.
const limits: TaskLimits = { taskAttemptCap: 3, redGreen: true, refactor: true };
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: limits } });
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
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const LOUD = "src/loud.test.ts";
const testBody = (call: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${call}).toBe("${expected}");\n});\n`;
const PASSING_TEST = testBody('greet("Ann")', "Hello, Ann!");
const FAILING_TEST = testBody('(greet as (n: string, l?: boolean) => string)("Ann", true)', "HELLO, ANN!");
const LINT_ERROR_TEST = `${FAILING_TEST}\ndebugger;\n`;
// a typecheck error only: the module it imports is not written yet; at run time the import fails, so the test is red
const MISSING_IMPORT_TEST = `import { expect, test } from "bun:test";\nimport { shout } from "./shout.ts";\n\ntest("loud", () => {\n  expect(shout("Ann")).toBe("HELLO, ANN!");\n});\n`;
const sourceTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sourcePlan = planOf(sourceTask);
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const reds = (job: any) => job.checks.filter((c: any) => c.check === "red");
const checkFailedEvents = (job: any): string[] => job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);



const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const GREET_TIDY =
  "export function greet(name: string, loud = false): string {\n  const upper = name.toUpperCase();\n  return loud ? `HELLO, ${upper}!` : `Hello, ${name}!`;\n}\n";
const stagesOf = (job: any) => (job.task_stages ?? []).map((s: any) => `${s.task}/${s.attempt}/${s.stage}/${s.result}`);

describe("the job record keeps each stage's result (FR118)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63q-AC3: red failed, then red passed, green passed and refactor kept, in order with task and attempt numbers", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", PASSING_TEST), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish, edit("src/greet.ts", "", GREET_TIDY), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(stagesOf(job)).toEqual(["0/1/red/failed", "0/2/red/passed", "0/2/green/passed", "0/2/refactor/kept"]);
    const s = job.task_stages;
    expect(typeof s[0].at).toBe("string");
    expect(s[0].detail.length).toBeGreaterThan(0);
    expect(s[1].detail).toBe(`${LOUD} fails as expected`);
    const short = Bun.spawnSync(["git", "rev-parse", "--short=7", "HEAD"], { cwd: job.worktree.path }).stdout.toString().trim();
    expect(s[3].detail).toBe(short);
    expect(s[2].detail).toBe(Bun.spawnSync(["git", "rev-parse", "--short=7", "HEAD~1"], { cwd: job.worktree.path }).stdout.toString().trim());
  }, 240000);

  it("M63q-AC3: a green rejection shows green failed, then the worker fixes it and green passes", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, edit("src/greet.ts", "", GREET_BROKEN), finish, fix, finish, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(stagesOf(job)).toEqual(["0/1/red/passed", "0/1/green/failed", "0/1/green/passed", "0/1/refactor/unchanged"]);
    expect(job.task_stages[1].detail.length).toBeGreaterThan(0);
    expect(job.task_stages[1].detail.includes("\n")).toBe(false);
  }, 240000);

  it("M63q-AC3: a thrown-away refactor shows refactor thrown_away", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, edit("src/greet.ts", "", GREET_BROKEN), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(stagesOf(job)).toEqual(["0/1/red/passed", "0/1/green/passed", "0/1/refactor/thrown_away"]);
    expect(job.task_stages[2].detail.length).toBeGreaterThan(0);
    expect(job.task_stages[2].detail.includes("\n")).toBe(false);
  }, 240000);

  it("M63q-AC3: a config-only task has no entries; the source task after it does", async () => {
    const config = { goal: "note the greeting", files: ["notes.md"], test_file: "", unit_test_command: "bun test", scenarios: [] };
    const id = await approved([planOf(config, sourceTask), edit("notes.md", "", "greeting notes\n"), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(stagesOf(job)).toEqual(["1/1/red/passed", "1/1/green/passed", "1/1/refactor/unchanged"]);
  }, 240000);

  it("M63q-AC3: an old-rule job has no task_stages entries", async () => {
    limits.redGreen = false;
    let id = "";
    try {
      const oldTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
      id = await approved([planOf(oldTask), fix, finish, finish]);
    } finally {
      limits.redGreen = true;
    }
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(job.task_rule).toBeUndefined();
    expect(job.task_stages ?? []).toEqual([]);
  }, 240000);
});
