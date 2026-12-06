import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redgreen-"));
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


const LOUD = "src/loud.test.ts";
const testBody = (call: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${call}).toBe("${expected}");\n});\n`;
const PASSING_TEST = testBody('greet("Ann")', "Hello, Ann!");
const FAILING_TEST = testBody('(greet as (n: string, l?: boolean) => string)("Ann", true)', "HELLO, ANN!");
const LINT_ERROR_TEST = `${FAILING_TEST}\ndebugger;\n`;
// a typecheck error only: the module it imports is not written yet; at run time the import fails, so the test is red
const MISSING_IMPORT_TEST = `import { expect, test } from "bun:test";\nimport { shout } from "./greet.ts";\n\ntest("loud", () => {\n  expect(shout("Ann")).toBe("HELLO, ANN!");\n});\n`;
const sourceTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sourcePlan = planOf(sourceTask);
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const reds = (job: any) => job.checks.filter((c: any) => c.check === "red");
const checkFailedEvents = (job: any): string[] => job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);
const worktreeFile = (job: any, path: string) => readFileSync(join(job.worktree.path, path), "utf-8");

describe("red and green in the task loop (FR118)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63p-AC2: red writes only the test file and it fails; green changes the source; one commit holds both and the test is protected", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const red = reds(job);
    expect(red.map((c: any) => c.command)).toContain(`bun test ${LOUD}`);
    const unitRed = red.find((c: any) => c.command === `bun test ${LOUD}`);
    expect(unitRed.exit_status).not.toBe(0);
    expect(unitRed.task).toBe(0);
    expect(red.every((c: any) => c.task === 0)).toBe(true);
    // red came before green: the red run precedes the task's lint/typecheck/unit checks
    const order = job.checks.filter((c: any) => c.task === 0).map((c: any) => c.check);
    expect(order.indexOf("red")).toBeLessThan(order.indexOf("lint"));
    expect(order).toContain("unit");
    expect(job.checks.find((c: any) => c.check === "unit").exit_status).toBe(0);
    expect(checksOf(job)).not.toContain("fail_first:fail");
    expect(job.checks.some((c: any) => c.check === "fail_first")).toBe(false);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD").split("\n").sort()).toEqual(["src/greet.ts", LOUD]);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(worktreeFile(job, LOUD)).toBe(FAILING_TEST);
    // the red conversation says it is red and names the one file it may write
    const redFirst = lastUser(workerRequests()[0]);
    expect(redFirst.toLowerCase()).toContain("red stage");
    expect(redFirst).toContain(LOUD);
    expect(redFirst).toContain("must fail");
    // the green conversation carries on with the task's file and the protected test
    const greenFeedback = lastUser(workerRequests()[2]);
    expect(greenFeedback.toLowerCase()).toContain("green stage");
    expect(greenFeedback).toContain("src/greet.ts");
    expect(greenFeedback).toContain("protected");
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M63p-AC2: a red test that passes is rejected with a plain reason; the next attempt writes a failing test", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", PASSING_TEST), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const red = reds(job);
    expect(red.some((c: any) => c.command === `bun test ${LOUD}` && c.exit_status === 0)).toBe(true);
    expect(checkFailedEvents(job).some((d) => d.includes("passed before any code was written"))).toBe(true);
    expect(lastUser(workerRequests()[2])).toContain("the new test passed before any code was written");
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
    expect(worktreeFile(job, LOUD)).toBe(FAILING_TEST);
  }, 240000);

  it("M63p-AC2: a red stage that leaves the test file unchanged fails the attempt as no test change", async () => {
    const id = await approved([sourcePlan, finish, finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(checkFailedEvents(job).some((d) => d.includes("no test change"))).toBe(true);
    expect(lastUser(workerRequests()[1])).toContain("no test change");
    expect(reds(job).filter((c: any) => c.command === `bun test ${LOUD}`).length).toBe(1);
  }, 240000);

  it("M63p-AC2: red edits to a source file are refused; a source file changed behind the edit action rejects the attempt and is undone", async () => {
    const sneak = doing(() => writeFileSync(join(wt(), "src/greet.ts"), GREET_LOUD), finish);
    const id = await approved([sourcePlan, fix, edit(LOUD, "", FAILING_TEST), sneak, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    // the edit action refused the source file in red
    expect(lastUser(workerRequests()[1])).toContain("not one of this task's files");
    expect(lastUser(workerRequests()[1])).toContain(LOUD);
    // the changed source file was named in the rejection and undone before the next attempt
    expect(checkFailedEvents(job).some((d) => d.includes("Red stage") && d.includes("src/greet.ts"))).toBe(true);
    expect(readFileSync(join(job.worktree.path, "src/greet.ts"), "utf-8")).toBe(GREET_LOUD);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
  }, 240000);

  it("M63p-AC2: a red test file with a lint error is rejected; one with only a typecheck error from a missing import is accepted as red", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", LINT_ERROR_TEST), finish, edit(LOUD, "", MISSING_IMPORT_TEST), finish]);
    const job = await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running" && reds(j).length >= 3, "the red stage to be tried twice");
    const red = reds(job);
    const lint = red.find((c: any) => c.exit_status !== 0 && !c.command.startsWith("bun test"));
    expect(lint).toBeDefined();
    expect(lint.output).toContain(LOUD);
    expect(checkFailedEvents(job).some((d) => d.includes("Red stage") && d.toLowerCase().includes("lint"))).toBe(true);
    // the second attempt passed red (no typecheck gate) and the test file is protected from then on
    expect(red.filter((c: any) => c.command === `bun test ${LOUD}` && c.exit_status !== 0).length).toBe(1);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(MISSING_IMPORT_TEST) }]);
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);

  it("M63p-AC3: after red, a green attempt that changes the test file is rejected by the protection and the file keeps its red content", async () => {
    const tamper = doing(() => writeFileSync(join(wt(), LOUD), `${FAILING_TEST}// tampered\n`), finish);
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, tamper, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const rejected = guards(job).find((c: any) => c.exit_status === 1);
    expect(rejected.output).toContain(`Protected test file ${LOUD} was changed`);
    expect(worktreeFile(job, LOUD)).toBe(FAILING_TEST);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(reds(job).filter((c: any) => c.command === `bun test ${LOUD}`).length).toBe(1);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
  }, 240000);

  it("M63p-AC3: a green attempt that fails its checks goes straight back to green; red is not repeated and the test file is kept", async () => {
    // green fails (the source is not fixed), attempt 2 retries in the same worktree; attempt 3 starts from the last commit but the protected test file is put back
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, finish, finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(reds(job).filter((c: any) => c.command === `bun test ${LOUD}`).length).toBe(1);
    expect(worktreeFile(job, LOUD)).toBe(FAILING_TEST);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD").split("\n").sort()).toEqual(["src/greet.ts", LOUD]);
  }, 240000);

  it("M63p-AC1: a config-only task skips red and is committed through today's flow", async () => {
    const config = { goal: "note the greeting", files: ["notes.md"], test_file: "", unit_test_command: "bun test", scenarios: [] };
    const id = await approved([planOf(config, sourceTask), edit("notes.md", "", "greeting notes\n"), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(reds(job).every((c: any) => c.task === 1)).toBe(true);
    expect(job.checks.filter((c: any) => c.task === 0).map((c: any) => c.check)).not.toContain("red");
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 2);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD~1")).toBe("notes.md");
    expect(lastUser(workerRequests()[0]).toLowerCase()).not.toContain("red stage");
  }, 240000);

  // M63zza / FR147: a failing unit check in the red stage is wanted; the worker is told to finish and the turn is not an error turn.
  const RED_NOTE = 'This is the red stage: the test failing now is what is wanted. Send {"action":"finish","summary"} to have the red stage checked and move on to the green stage, where you write the code.';
  const unitCheck = JSON.stringify({ action: "check", check: "unit" });
  const unitCommand = JSON.stringify({ action: "check", command: `bun test ${LOUD}` });
  for (const [form, reply] of [["check form", unitCheck], ["command form", unitCommand]] as const) {
    it(`M63zza-AC1: red stage, ${form}: a failing unit check gets the finish hint, is not an error turn, and finish then moves to green`, async () => {
      const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), reply, reply, reply, finish, fix, finish]);
      const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
      expect(lastUser(workerRequests()[0])).toContain("The test must fail because the code is not written yet; a test that passes now is rejected. When your test fails because the code is missing, send finish.");
      for (const n of [2, 3, 4]) {
        const feedback = lastUser(workerRequests()[n]);
        expect(feedback).toContain("exited 1");
        expect(feedback).toContain(`\n${RED_NOTE}`);
      }
      // three failing unit checks in a row would stop the attempt as the same error; none did
      expect(job.events.some((e: any) => e.kind === "loop_guard")).toBe(false);
      // red was checked only on finish, then green began
      expect(reds(job).filter((c: any) => c.command === `bun test ${LOUD}`).length).toBe(1);
      expect(lastUser(workerRequests()[5]).toLowerCase()).toContain("green stage");
      expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    }, 240000);
  }

  it("M63zza-AC2: green stage: a failing unit check has no red-stage note and is still an error turn", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, unitCheck, unitCheck, unitCheck, fix, finish]);
    const job = await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running" && j.events.some((e: any) => e.kind === "loop_guard"), "the loop guard");
    const feedback = lastUser(workerRequests()[3]);
    expect(feedback).toContain("exited 1");
    expect(feedback).not.toContain("This is the red stage");
    expect(job.events.find((e: any) => e.kind === "loop_guard").detail).toContain("same_error");
  }, 240000);
});
