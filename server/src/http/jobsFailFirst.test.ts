import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-failfirst-"));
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

const LOUD = "src/loud.test.ts";
const testBody = (call: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${call}).toBe("${expected}");\n});\n`;
const PASSING_TEST = testBody('greet("Ann")', "Hello, Ann!");
const FAILING_TEST = testBody('(greet as (n: string, l?: boolean) => string)("Ann", true)', "HELLO, ANN!");
const twoFiles = planOf({ ...goodTask, files: ["src/greet.ts", LOUD] });
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const failFirst = (job: any) => job.checks.filter((c: any) => c.check === "fail_first");

describe("fail-first for new unit tests", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M40b-AC1: a new test that already passes before the change is rejected and not committed; the worker is told why", async () => {
    const id = await approved([twoFiles, fix, edit(LOUD, "", PASSING_TEST), finish, ...Array(14).fill(finish)]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    const ff = failFirst(job)[0];
    expect(ff.command).toBe("bun test");
    expect(ff.exit_status).toBe(0);
    expect(ff.output).toContain("passed before the change");
    expect(ff.output).toContain(LOUD);
    expect(kinds(job)).toContain("check_failed");
    expect(kinds(job)).not.toContain("task_committed");
    expect(lastUser(workerRequests()[3])).toContain("passed before the change");
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job));
    expect(job.protected_tests).toEqual([]);
    // the worker's files are back exactly after the fail-first run
    expect(readFileSync(join(job.worktree.path, "src/greet.ts"), "utf-8")).toBe(GREET_LOUD);
    expect(readFileSync(join(job.worktree.path, LOUD), "utf-8")).toBe(PASSING_TEST);
  }, 240000);

  it("M40b-AC1: a new test that fails first is committed and protected; the worker's files are untouched by the run", async () => {
    const id = await approved([twoFiles, fix, edit(LOUD, "", FAILING_TEST), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(failFirst(job).length).toBe(1);
    expect(failFirst(job)[0].exit_status).not.toBe(0);
    expect(kinds(job)).not.toContain("check_failed");
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD").split("\n").sort()).toEqual(["src/greet.ts", LOUD]);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(readFileSync(join(job.worktree.path, "src/greet.ts"), "utf-8")).toBe(GREET_LOUD);
    expect(readFileSync(join(job.worktree.path, LOUD), "utf-8")).toBe(FAILING_TEST);
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M40b-AC1: a later task that changes a protected test is rejected and not committed", async () => {
    const plan = JSON.stringify({
      tasks: [
        { ...goodTask, files: ["src/greet.ts", LOUD] },
        { goal: "tweak the loud test", files: [LOUD], unit_test_command: "bun test", scenarios: [] },
      ],
    });
    const tweak = edit(LOUD, "", FAILING_TEST.replace('test("loud"', 'test("loud again"'));
    const id = await approved([plan, fix, edit(LOUD, "", FAILING_TEST), finish, tweak, finish, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const rejected = guards(job).find((c: any) => c.task === 1 && c.exit_status === 1);
    expect(rejected.output).toContain(`Protected test file ${LOUD} was changed`);
    expect(job.protected_tests.map((t: any) => t.path)).toEqual([LOUD]);
    expect(rejected.output).toContain("nothing was committed");
    expect(lastUser(workerRequests()[5])).toContain(`Protected test file ${LOUD}`);
    // the rejected tweak committed nothing and was undone; task 2 then finished with no change
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 2);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD")).toBe("");
    expect(readFileSync(join(job.worktree.path, LOUD), "utf-8")).toBe(FAILING_TEST);
  }, 240000);
});
