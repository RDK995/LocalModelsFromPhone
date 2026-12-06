import { describe, it, expect, afterAll } from "bun:test";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-guards-"));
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
const extraSteps = JSON.stringify({
  files: [
    ...JSON.parse(goodSteps).files,
    { path: "features/steps/unused.steps.ts", content: "export const unused = 1;\n" },
  ],
});
const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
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

describe("task file guard", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M40b-AC1: the frozen checks are committed first; a passing task is exactly one commit holding only its files, with a clean worktree", async () => {
    const id = await approved([goodPlan, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const path = job.worktree.path;
    expect(gitOut(path, "rev-parse", "--abbrev-ref", "HEAD")).toBe(`ken-code/${id}`);
    expect(gitCount(path)).toBe(gitCount(path, job.worktree.base_commit) + 2);
    expect(frozenCount(job)).toBe(gitCount(path, job.worktree.base_commit) + 1);
    // the kit's own feature and steps were already committed; the commit holds the job's new check files
    expect(gitOut(path, "show", "--name-only", "--format=", job.frozen_checks.commit).split("\n").sort()).toEqual([
      `features/job-${id}.feature`,
      "features/steps/shout.steps.ts",
    ]);
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain("features/greet.feature");
    expect(gitOut(path, "show", "--name-only", "--format=", "HEAD")).toBe("src/greet.ts");
    expect(gitOut(path, "rev-parse", "HEAD~1")).toBe(job.frozen_checks.commit);
    expect(gitOut(path, "status", "--porcelain")).toBe("");
    expect(guards(job).map((c: any) => [c.command, c.exit_status, c.output])).toEqual([["file guard", 0, ""]]);
    expect(kinds(job)).toContain("task_committed");
  }, 240000);

  it("M40b-AC1: a file outside the task's list is rejected and not committed, the stray file is removed, and the worker is told its path", async () => {
    const stray = doing(() => writeFileSync(join(wt(), "src/stray.ts"), "export const stray = 1;\n"), finish);
    const id = await approved([goodPlan, fix, stray, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(checksOf(job)).toEqual([
      "lint:ok", "typecheck:ok", "unit:ok", "scenarios:ok", "guard:fail",
      "lint:ok", "typecheck:ok", "unit:ok", "scenarios:ok", "guard:ok",
      "final_unit:ok", "final_scenarios:ok",
    ]);
    expect(guards(job)[0].command).toBe("file guard");
    expect(guards(job)[0].output).toContain("src/stray.ts");
    expect(kinds(job)).toContain("check_failed");
    expect(lastUser(workerRequests()[2])).toContain("src/stray.ts");
    expect(lastUser(workerRequests()[2])).toContain("nothing was committed");
    // the rejection committed nothing; the retry is the one task commit and does not contain the stray file
    expect(frozenCount(job) + 1).toBe(gitCount(job.worktree.path));
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD")).toBe("src/greet.ts");
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M40b-AC1: a rejected task that never recovers leaves the branch at the frozen-checks commit", async () => {
    const stray = () => doing(() => writeFileSync(join(wt(), "src/stray.ts"), "export const stray = 1;\n"), finish);
    const id = await approved([goodPlan, fix, ...Array(14).fill(0).map(stray)]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(guards(job).length).toBeGreaterThan(0);
    expect(guards(job).every((c: any) => c.exit_status === 1)).toBe(true);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job));
  }, 240000);

  it("M40b-AC1: a change to a frozen .feature file (hash mismatch) is rejected, restored and not committed", async () => {
    const featurePath = () => `features/job-${currentJobId}.feature`;
    const featureTask = () => planOf({ ...goodTask, files: ["src/greet.ts", featurePath()] });
    // same scenario name and steps, so all four checks still pass; only the hash differs
    const featureEdit = () => edit(featurePath(), "", `# a note\n${readFileSync(join(wt(), featurePath()), "utf-8")}`);
    const id = await approved([featureTask, fix, featureEdit, finish, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(checksOf(job).slice(4, 9)).toEqual(["guard:fail", "lint:ok", "typecheck:ok", "unit:ok", "scenarios:ok"]);
    expect(guards(job)[0].output).toContain(`features/job-${id}.feature was changed`);
    expect(lastUser(workerRequests()[3])).toContain(`features/job-${id}.feature`);
    const frozenFeature = job.frozen_checks.files.find((f: any) => f.path.endsWith(".feature"));
    const now = new Bun.CryptoHasher("sha256").update(readFileSync(join(job.worktree.path, frozenFeature.path))).digest("hex");
    expect(now).toBe(frozenFeature.sha256);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD")).toBe("src/greet.ts");
  }, 240000);

  it("M40b-AC1: deleting a frozen step-definition file is rejected, restored and not committed", async () => {
    const del = doing(() => rmSync(join(wt(), "features/steps/unused.steps.ts")), finish);
    replies.length = 0;
    const id = await approvedWith(extraSteps, [goodPlan, fix, del, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(guards(job)[0].exit_status).toBe(1);
    expect(guards(job)[0].output).toContain("features/steps/unused.steps.ts was deleted");
    expect(lastUser(workerRequests()[2])).toContain("features/steps/unused.steps.ts");
    expect(readFileSync(join(job.worktree.path, "features/steps/unused.steps.ts"), "utf-8")).toBe("export const unused = 1;\n");
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD")).toBe("src/greet.ts");
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
  }, 240000);

  it("M40b-AC1: newly skipping a test in an allowed file is rejected and not committed; the worker can then remove the skip", async () => {
    const testPath = "src/greet.test.ts";
    const skipTask = planOf({ ...goodTask, files: ["src/greet.ts", testPath] });
    const addSkip = doing(() => appendFileSync(join(wt(), testPath), 'test.skip("later", () => {});\n'), finish);
    // a short file is rewritten whole (FR68): send its text without the skip line
    const unskip = () => edit(testPath, "", readFileSync(join(wt(), testPath), "utf-8").replace('test.skip("later", () => {});\n', ""));
    const id = await approved([skipTask, fix, addSkip, unskip, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(guards(job)[0].exit_status).toBe(1);
    expect(guards(job)[0].output).toContain("newly skips a test");
    expect(guards(job)[0].output).toContain(testPath);
    expect(lastUser(workerRequests()[2])).toContain("newly skips a test");
    expect(guards(job).at(-1).exit_status).toBe(0);
    expect(readFileSync(join(job.worktree.path, testPath), "utf-8")).not.toContain("skip");
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
  }, 240000);
});
