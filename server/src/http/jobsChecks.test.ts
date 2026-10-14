import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-checks-"));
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
// FR71 (M45): one attempt per task, so a failing task makes the job stuck at once, as these tests were written to show.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1 } } });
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
const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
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
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const checksOf = (job: any) => job.checks.map((c: any) => `${c.check}:${c.exit_status === 0 ? "ok" : "fail"}`);
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const lastUser = (r: any) => r.messages.at(-1).content as string;

const BROKEN_LINT = "export function greet(name: string, loud = false): string {\n  debugger;\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const BROKEN_TYPES = `${GREET_LOUD}export const bad: number = "a";\n`;
const BROKEN_UNIT = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hi, ${name}!`;\n}\n";

describe("task checks", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  const cases: Array<[string, string, string[]]> = [
    ["a lint error", BROKEN_LINT, ["lint:fail"]],
    ["a type error", BROKEN_TYPES, ["lint:ok", "typecheck:fail"]],
    ["a failing unit test", BROKEN_UNIT, ["lint:ok", "typecheck:ok", "unit:fail"]],
  ];
  for (const [name, content, expected] of cases) {
    it(`M40a-AC2: ${name} stops the checks at the first failure; the next worker turn gets the trimmed output`, async () => {
      const id = await approved([goodPlan, edit("src/greet.ts", "", content), finish, ...Array(12).fill("oops")]);
      const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
      // every finish ran the same checks and failed at the same place
      const first = job.checks.slice(0, expected.length).map((c: any) => `${c.check}:${c.exit_status === 0 ? "ok" : "fail"}`);
      expect(first).toEqual(expected);
      expect(checksOf(job).length).toBe(expected.length);
      expect(job.checks.every((c: any) => c.task === 0 && typeof c.command === "string" && typeof c.at === "string")).toBe(true);
      expect(kinds(job)).toContain("check_failed");
      expect(kinds(job)).not.toContain("task_checked");
      expect(job.current_task).toBe(0);
      const next = lastUser(workerRequests()[2]);
      expect(next).toContain(`The ${expected[expected.length - 1].split(":")[0]} check failed`);
      expect(next).not.toContain("node_modules");
    }, 240000);
  }

  it("M40a-AC2: the failing unit test's assertion text reaches the next worker request without foreign stack frames", async () => {
    const id = await approved([goodPlan, edit("src/greet.ts", "", BROKEN_UNIT), finish, fix, finish]);
    await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const next = lastUser(workerRequests()[2]);
    expect(next).toContain('Expected: "Hello, World!"');
    expect(next).toContain('Received: "Hi, World!"');
    expect(next).not.toContain("node_modules");
    expect(next).not.toContain("greet.test.ts:5");
  }, 240000);

  it("M40a-AC2: a finish that claims success while the unit test fails is not believed; a fix then passes all four checks", async () => {
    const id = await approved([goodPlan, edit("src/greet.ts", "", BROKEN_UNIT), JSON.stringify({ action: "finish", summary: "all tests pass, done" }), fix, finish]);
    const mid = await waitUntil(id, (j) => j.checks.length >= 3, "a failed unit check");
    expect(kinds(mid)).not.toContain("task_checked");
    // a failing task commits nothing: the branch still ends at the frozen-checks commit
    expect(gitCount(mid.worktree.path)).toBe(gitCount(mid.worktree.path, mid.frozen_checks.commit));
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(checksOf(job)).toEqual(["lint:ok", "typecheck:ok", "unit:fail", "lint:ok", "typecheck:ok", "unit:ok", "scenarios:ok", "guard:ok", "final_unit:ok", "final_scenarios:ok"]);
    expect(kinds(job).filter((k: string) => k === "task_checked").length).toBe(1);
    const scenarios = job.checks.filter((c: any) => c.check === "scenarios").at(-1);
    expect(scenarios.command).toContain("--name");
    expect(scenarios.command).toContain("Shout at Ann");
    // the passing task is exactly one commit on top of the frozen-checks commit
    expect(gitCount(job.worktree.path)).toBe(gitCount(job.worktree.path, job.frozen_checks.commit) + 1);
    expect(Bun.spawnSync(["git", "rev-parse", "HEAD~1"], { cwd: job.worktree.path }).stdout.toString().trim()).toBe(job.frozen_checks.commit);
    expect(lastUser(workerRequests()[2])).toContain("unit check failed");
  }, 240000);

  it("M40a-AC2: a good edit runs all four checks in order, each exit 0, and ends with task_checked", async () => {
    const id = await approved([goodPlan, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(job.checks.map((c: any) => c.check)).toEqual(["lint", "typecheck", "unit", "scenarios", "guard", "final_unit", "final_scenarios"]);
    expect(job.checks.every((c: any) => c.exit_status === 0)).toBe(true);
    expect(kinds(job)).toContain("task_checked");
    expect(kinds(job)).not.toContain("check_failed");
  }, 240000);

  it("M40a-AC2: a scenario failure (lint, typecheck, unit pass) is recorded as the fourth check failing and its assertion text reaches the worker", async () => {
    const NO_COMMA = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
    const id = await approved([goodPlan, edit("src/greet.ts", "", NO_COMMA), finish, ...Array(12).fill("oops")]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(job.checks.slice(0, 4).map((c: any) => [c.check, c.exit_status === 0])).toEqual([["lint", true], ["typecheck", true], ["unit", true], ["scenarios", false]]);
    expect(checksOf(job).length).toBe(4);
    expect(kinds(job)).not.toContain("task_checked");
    expect(gitCount(job.worktree.path)).toBe(gitCount(job.worktree.path, job.frozen_checks.commit));
    const next = lastUser(workerRequests()[2]);
    expect(next).toContain("The scenarios check failed");
    expect(next).toContain("AssertionError");
    expect(next).not.toContain("node_modules");
  }, 240000);

  it("M40a-AC2: a scenario name that matches nothing in the project is a failed scenarios check, not a pass", async () => {
    // the task may edit the feature file; the edit renames the approved scenario, so the task's filter matches nothing
    const featureTask = () => planOf({ ...goodTask, files: ["src/greet.ts", `features/job-${currentJobId}.feature`] });
    const renamed = 'Feature: Greeting\n\n  Scenario: Shout at Bob\n    Given the name "Ann"\n    When I greet them\n    Then the greeting shouts "HELLO, ANN!"\n';
    const renameEdit = () => edit(`features/job-${currentJobId}.feature`, "", renamed);
    const id = await approved([featureTask, fix, renameEdit, finish, ...Array(12).fill("oops")]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(job.checks.slice(0, 4).map((c: any) => [c.check, c.exit_status === 0])).toEqual([["lint", true], ["typecheck", true], ["unit", true], ["scenarios", false]]);
    expect(kinds(job)).not.toContain("task_checked");
    const next = lastUser(workerRequests()[3]);
    expect(next).toContain("No scenario matched");
    expect(next).toContain('"Shout at Ann"');
  }, 240000);
});
