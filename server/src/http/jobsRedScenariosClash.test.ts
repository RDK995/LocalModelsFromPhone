import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redclash-"));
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

// FR200 (2), (3), (4), AC199 (c): a protected red test and the frozen scenarios that cannot both pass.
const LOUD = "src/loud.test.ts";
const testBody = (call: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${call}).toBe("${expected}");\n});\n`;
const SAYS_HI = testBody('greet("Ann")', "Hi, Ann!");
const SAYS_HEY = testBody('greet("Ann")', "Hey, Ann!");
const LOUD_TEST = testBody('(greet as (n: string, l?: boolean) => string)("Ann", true)', "HELLO, ANN!");
const plain = (word: string) => edit("src/greet.ts", "", `export function greet(name: string): string {\n  return \`${word}, \${name}!\`;\n}\n`);
const HI_CODE = plain("Hi");
const HEY_CODE = plain("Hey");
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const clashes = (job: any) => job.events.filter((e: any) => e.kind === "red_test_scenarios_clash");
const CLASH_DETAIL = `task 1: ${LOUD} and the approved scenarios ask for different things; the test goes back to red`;
const stages = (job: any) => job.task_stages.map((s: any) => `${s.stage}:${s.result}:${s.attempt}`);
const UNIT_LINE = `The unit check failed (bun test ${LOUD}, exit 1).`;
const SCENARIOS_LINE = "The scenarios check failed (bun run scenarios --name ^Shout at Ann$, exit 1).";
/** The checks up to the clash: red, then the two green finishes; `server` is the server's own scenarios run. */
const UNIT_FAIL_FIRST = ["red:ok", "red:fail", "lint:ok", "typecheck:ok", "unit:fail", "scenarios:ok", "lint:ok", "typecheck:ok", "unit:ok", "scenarios:fail"];
const SCENARIOS_FAIL_FIRST = ["red:ok", "red:fail", "lint:ok", "typecheck:ok", "unit:ok", "scenarios:fail", "lint:ok", "typecheck:ok", "unit:fail", "scenarios:ok"];
/** What the fresh red turn sees at the moment the worker is asked again (the job record on disk is saved before each model call). */
type Seen = { testExists: boolean; protectedPaths: string[]; feedback: string; clashEvents: number };
const seeAtFreshRed = (seen: Seen[], reply: string) => () => {
  const job = JSON.parse(readFileSync(join(jobsDir, `${currentJobId}.json`), "utf-8"));
  seen.push({
    testExists: existsSync(join(job.worktree.path, LOUD)),
    protectedPaths: (job.protected_tests ?? []).map((t: any) => t.path),
    feedback: lastUser(requests[requests.length - 1]),
    clashEvents: clashes(job).length,
  });
  return reply;
};
function expectFreshRed(seen: Seen[]): void {
  expect(seen.length).toBe(1);
  // at the clash: the test left job.protected_tests and was removed from the worktree before the red turn
  expect(seen[0].clashEvents).toBe(1);
  expect(seen[0].testExists).toBe(false);
  expect(seen[0].protectedPaths).not.toContain(LOUD);
  // the red-stage feedback carries both failure lines and the words about the frozen scenarios
  expect(seen[0].feedback).toContain(`The unit check: ${UNIT_LINE}`);
  expect(seen[0].feedback).toContain(`The scenarios check: ${SCENARIOS_LINE}`);
  expect(seen[0].feedback).toContain("The test must agree with the frozen scenarios: the approved scenarios are fixed and cannot change.");
  expect(seen[0].feedback).toContain(`Write a new failing test in ${LOUD}`);
}
/** The events between the red pass and the clash: one check_failed per green failure, none for the server's scenarios run, no split / question / retry. */
function expectOnlyGreenFailuresBeforeClash(job: any): void {
  const k: string[] = kinds(job);
  expect(k.slice(k.indexOf("red_passed"), k.indexOf("red_test_scenarios_clash") + 1)).toEqual(["red_passed", "check_failed", "check_failed", "red_test_scenarios_clash"]);
  for (const kind of ["task_split", "task_split_skipped", "task_question", "task_retry", "task_retry_fresh"]) expect(k).not.toContain(kind);
}

describe("a red test and the frozen scenarios that clash (FR200 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC199 (c): unit fails with the scenarios passing, then unit passes with the scenarios failing: one clash, the test goes back to red", async () => {
    const seen: Seen[] = [];
    const id = await approved([planOf(task), edit(LOUD, "", SAYS_HI), finish, fix, finish, HI_CODE, finish, seeAtFreshRed(seen, edit(LOUD, "", LOUD_TEST)), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expect(clashes(job)[0].detail).toBe(CLASH_DETAIL);
    expectOnlyGreenFailuresBeforeClash(job);
    // the server's own scenarios run on the unit-failing tree (index 5) is a check record like any other
    expect(checksOf(job).slice(0, 10)).toEqual(UNIT_FAIL_FIRST);
    expect(stages(job).slice(0, 4)).toEqual(["red:passed:1", "green:failed:1", "green:failed:1", "red:passed:1"]);
    expectFreshRed(seen);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(LOUD_TEST) }]);
    expect(workerRequests().filter((r) => lastUser(r).includes("approved scenarios are fixed")).length).toBe(1);
  }, 240000);

  it("AC199 (c): scenarios fail with the unit passing, then unit fails with the scenarios passing: one clash", async () => {
    const seen: Seen[] = [];
    const id = await approved([planOf(task), edit(LOUD, "", SAYS_HI), finish, HI_CODE, finish, fix, finish, seeAtFreshRed(seen, edit(LOUD, "", LOUD_TEST)), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expect(clashes(job)[0].detail).toBe(CLASH_DETAIL);
    expectOnlyGreenFailuresBeforeClash(job);
    // the server's own scenarios run on the unit-failing tree (index 9) is a check record like any other
    expect(checksOf(job).slice(0, 10)).toEqual(SCENARIOS_FAIL_FIRST);
    expect(stages(job).slice(0, 4)).toEqual(["red:passed:1", "green:failed:1", "green:failed:1", "red:passed:1"]);
    expectFreshRed(seen);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(LOUD_TEST) }]);
  }, 240000);

  it("a second clash in the same task takes today's path: no second clash event", async () => {
    const id = await approved([planOf(task), edit(LOUD, "", SAYS_HI), finish, fix, finish, HI_CODE, finish, edit(LOUD, "", SAYS_HEY), finish, fix, finish, HEY_CODE, finish]);
    const job = await waitUntil(id, (j) => j.state !== "running" && j.state !== "planning" && j.events.some((e: any) => e.kind === "red_test_scenarios_clash") && j.model_calls.length > 14, "past the second clash");
    expect(clashes(job).length).toBe(1);
    // today's path after the fresh red test clashes again: no server scenarios run, the green turns run out,
    // the ladder retries (a second attempt is used), and the task ends at its attempt cap
    expect(checksOf(job).slice(0, 10)).toEqual(UNIT_FAIL_FIRST);
    expect(checksOf(job).slice(10)).toEqual(["red:ok", "red:fail", "lint:ok", "typecheck:ok", "unit:fail", "lint:ok", "typecheck:ok", "unit:ok", "scenarios:fail"]);
    const k: string[] = kinds(job);
    expect(k.slice(k.indexOf("red_test_scenarios_clash"), k.indexOf("task_retry") + 1)).toEqual(["red_test_scenarios_clash", "red_passed", "check_failed", "check_failed", "task_retry"]);
    expect(stages(job)).toEqual(["red:passed:1", "green:failed:1", "green:failed:1", "red:passed:1", "green:failed:1", "green:failed:1"]);
    expect(job.state).toBe("stuck");
    expect(job.events.at(-1).kind).toBe("stuck");
    expect(job.events.at(-1).detail).toContain("reached its attempt cap (3 attempts)");
  }, 240000);
});
