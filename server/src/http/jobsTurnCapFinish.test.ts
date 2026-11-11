import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-turncap-finish-"));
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
// FR206 (1): red/green job rule on; one attempt and a five-turn cap per task.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 5, redGreen: true } } });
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
const bobSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      // the unit test passes with GREET_LOUD but this scenario asks Bob to get Ann's greeting, so it fails
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Bob", true), expected);\n});\n`,
    },
  ],
});
const extraSteps = JSON.stringify({
  files: [
    ...JSON.parse(goodSteps).files,
    { path: "features/steps/unused.steps.ts", content: "export const unused = 1;\n" },
  ],
});
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });
const unit = JSON.stringify({ action: "check", check: "unit" });

let currentJobId = "";
async function approvedWith(steps: string, afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const capText = (job: any) => job.events.filter((e: any) => String(e.detail ?? "").includes("did not pass its checks within"));

const LOUD = "src/loud.test.ts";
const FAILING_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sourcePlan = planOf({ goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] });
const redTestEdit = edit(LOUD, "", FAILING_TEST);

describe("a passing unit check on the last allowed turn is a finish (FR206 (1))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC205 (a): green unit check passing on the last turn runs the task's checks and commits the task", async () => {
    const id = await approvedWith(goodSteps, [sourcePlan, redTestEdit, finish, fix, read, unit]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(workerRequests().length).toBe(5);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job).filter((k: string) => k === "turn_cap_finish").length).toBe(1);
    expect(kinds(job)).toContain("task_checked");
    expect(capText(job)).toEqual([]);
    expect(job.checks.some((c: any) => c.check === "unit" && c.task === 0 && c.exit_status === 0)).toBe(true);
    expect(gitCount(job.worktree.path)).toBe(gitCount(job.worktree.path, job.frozen_checks.commit) + 1);
    expect(Bun.spawnSync(["git", "show", "--name-only", "--format=", "HEAD"], { cwd: job.worktree.path }).stdout.toString()).toContain("src/greet.ts");
  }, 240000);

  it("AC205 (b): when the task's checks fail the unchanged turn-cap failure stands, after one cap finish", async () => {
    const id = await approvedWith(bobSteps, [sourcePlan, redTestEdit, finish, fix, read, unit]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(5);
    expect(kinds(job).filter((k: string) => k === "turn_cap_finish").length).toBe(1);
    expect(kinds(job)).not.toContain("task_checked");
    expect(capText(job).length).toBeGreaterThan(0);
    expect(job.events.at(-1).detail).toContain("did not pass its checks within 5 turns");
  }, 240000);

  it("AC205 (c): a last turn in the red stage keeps the turn-cap failure and no cap finish", async () => {
    const id = await approvedWith(goodSteps, [sourcePlan, redTestEdit, read, read, read, unit]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(5);
    expect(kinds(job)).not.toContain("turn_cap_finish");
    expect(job.events.at(-1).detail).toContain("did not pass its checks within 5 turns");
  }, 240000);

  it("AC205 (c): a passing green unit check before the last turn is not a finish", async () => {
    const id = await approvedWith(goodSteps, [sourcePlan, redTestEdit, finish, fix, unit, read]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(5);
    expect(kinds(job)).not.toContain("turn_cap_finish");
    expect(kinds(job)).not.toContain("task_checked");
    expect(job.events.at(-1).detail).toContain("did not pass its checks within 5 turns");
  }, 240000);
});
