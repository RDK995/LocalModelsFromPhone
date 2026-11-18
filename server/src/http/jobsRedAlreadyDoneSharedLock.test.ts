import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-redshared-"));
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

const scenario = (name: string, who: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: [who] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the greeting shouts at ${who}` }],
});
const proposal = JSON.stringify({ feature: "Greeting", scenarios: [scenario("Shout at Ann", "Ann"), scenario("Shout at Bob", "Bob")] });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
// Ann's scenario is red until greet gets a loud mode; Bob's is green after that unless he is expected to be shouted at twice
const stepsFor = (bobExpected: string) =>
  JSON.stringify({
    files: [
      {
        path: "features/steps/shout.steps.ts",
        content:
          `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\n` +
          `Then("the greeting shouts at Ann", () => {\n  assert.equal(loud("Ann", true), "HELLO, ANN!");\n});\n` +
          `Then("the greeting shouts at Bob", () => {\n  assert.equal(loud("Bob", true), "${bobExpected}");\n});\n`,
      },
    ],
  });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const body = (name: string, who: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect((greet as (n: string, l?: boolean) => string)("${who}", true)).toBe("${expected}");\n});\n`;
const LOUD = "src/loud.test.ts";
const LOUD2 = "src/loud2.test.ts";
const ANN_TEST = body("loud ann", "Ann", "HELLO, ANN!");
const BOB_TEST = body("loud bob", "Bob", "HELLO, BOB!");
const task1 = { goal: "shout at Ann", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const task2 = { goal: "shout at Bob", files: ["src/greet.ts"], test_file: LOUD2, unit_test_command: `bun test ${LOUD2}`, scenarios: ["Shout at Bob"] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const only = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
const ALREADY = "task 2: its checks already pass after an earlier task's commit; nothing to build; the new test is kept";
const AT_ONCE = "task 2: Red stage: the new test passed before any code was written";

async function approved(bobExpected: string, afterApprove: string[], planReply: string): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(stepsFor(bobExpected), planReply, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

const BOTH_TESTS = `${ANN_TEST}\ntest("loud bob", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Bob", true)).toBe("HELLO, BOB!");\n});\n`;
const sharedTask1 = { goal: "shout at Ann", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const sharedTask2 = { goal: "shout at Bob", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Bob"] };
const GUARD_LINE = "The task's checks were run because an earlier task already wrote one of its files and they all passed, but the file guard refused the change:";
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");

describe("an already-done task whose test file an earlier task locked (FR251, AC250)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzzzn-AC1: task 2 adds a passing test to task 1's locked file; the lock moves to the new hash and no guard check fails", async () => {
    const id = await approved("HELLO, BOB!", [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(LOUD, BOTH_TESTS), finish], planOf(sharedTask1, sharedTask2));
    let others: any;
    const job = await waitUntil(id, (j) => {
      if (!others && only(j, "task_committed").length === 1) others = JSON.parse(JSON.stringify((j.protected_tests ?? []).filter((t: any) => t.path !== LOUD)));
      return j.state === "ready_for_sign_off" || j.state === "stuck";
    }, "ready_for_sign_off");
    expect(others).toBeDefined();
    expect((job.protected_tests ?? []).filter((t: any) => t.path !== LOUD)).toEqual(others);
    expect(only(job, "task_already_done").length).toBe(1);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD")).toBe(LOUD);
    const locks = (job.protected_tests ?? []).filter((t: any) => t.path === LOUD);
    expect(locks.length).toBe(1);
    expect(locks[0].sha256).toBe(sha(BOTH_TESTS));
    expect(JSON.stringify(job.checks)).not.toMatch(/Protected test file[^"]*was changed/);
    expect(JSON.stringify(job.events)).not.toMatch(/Protected test file[^"]*was changed/);
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);

  it("M63zzzzzzn-AC2: the guard refuses (a newly skipped test); the lock keeps task 1's hash and the reason names the guard's line", async () => {
    // the red-stage edit action refuses any other file, so the guard is tripped from inside the test file: a newly skipped test
    const SKIPPED = `${BOTH_TESTS}\ntest.skip("later", () => {});\n`;
    const id = await approved("HELLO, BOB!", [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(LOUD, SKIPPED), finish], planOf(sharedTask1, sharedTask2));
    let before: any;
    let headAfterOne = "";
    const job = await waitUntil(id, (j) => {
      if (!before && only(j, "task_committed").length === 1 && j.worktree?.path) {
        before = JSON.parse(JSON.stringify(j.protected_tests));
        headAfterOne = gitOut(j.worktree.path, "rev-parse", "HEAD");
      }
      return j.state === "stuck" || j.state === "ready_for_sign_off" || only(j, "check_failed").length > 0;
    }, "the turn-down");
    await waitUntil(id, (j) => requests.some((r) => JSON.stringify(r).includes(GUARD_LINE)) || j.state === "stuck" || j.state === "ready_for_sign_off", "the next red message");
    const final = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(only(final, "task_already_done")).toEqual([]);
    const lock = (final.protected_tests ?? []).find((t: any) => t.path === LOUD);
    expect(lock.sha256).toBe(sha(ANN_TEST));
    expect(before).toBeDefined();
    expect(final.protected_tests).toEqual(before);
    const sent = JSON.stringify(requests.filter((r) => r.format?.properties?.action));
    const at = sent.indexOf(GUARD_LINE);
    expect(at).toBeGreaterThan(-1);
    expect(sent.indexOf("passed before any code was written")).toBeLessThan(at);
    expect(sent.slice(at, at + 600)).toContain("newly skips a test");
    expect(gitOut(final.worktree.path, "rev-parse", "HEAD")).toBe(headAfterOne);
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);

  it("M63zzzzzzn-AC2: the guard refuses (another frozen file changed while the checks ran); the lock keeps task 1's hash and the reason names that file", async () => {
    // the red-stage edit action refuses any other file, so the new test itself appends a line to the frozen step file when the unit check runs it
    const STEPS = "features/steps/shout.steps.ts";
    const TOUCHING = `${BOTH_TESTS}\nimport { appendFileSync } from "fs";\nimport { join } from "path";\nappendFileSync(join(import.meta.dir, "..", "${STEPS}"), "// touched by a check\\n");\n`;
    const id = await approved("HELLO, BOB!", [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(LOUD, TOUCHING), finish], planOf(sharedTask1, sharedTask2));
    let before: any;
    let headAfterOne = "";
    await waitUntil(id, (j) => {
      if (!before && only(j, "task_committed").length === 1 && j.worktree?.path) {
        before = JSON.parse(JSON.stringify(j.protected_tests));
        headAfterOne = gitOut(j.worktree.path, "rev-parse", "HEAD");
      }
      return j.state === "stuck" || j.state === "ready_for_sign_off" || only(j, "check_failed").length > 0;
    }, "the turn-down");
    await waitUntil(id, (j) => requests.some((r) => JSON.stringify(r).includes(GUARD_LINE)) || j.state === "stuck" || j.state === "ready_for_sign_off", "the next red message");
    const final = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(only(final, "task_already_done")).toEqual([]);
    const lock = (final.protected_tests ?? []).find((t: any) => t.path === LOUD);
    expect(lock.sha256).toBe(sha(ANN_TEST));
    expect(before).toBeDefined();
    expect(final.protected_tests).toEqual(before);
    const sent = JSON.stringify(requests.filter((r) => r.format?.properties?.action));
    const at = sent.indexOf(GUARD_LINE);
    expect(at).toBeGreaterThan(-1);
    expect(sent.indexOf("passed before any code was written")).toBeLessThan(at);
    expect(sent.slice(at, at + 800)).toContain(`${STEPS} was changed`);
    expect(gitOut(final.worktree.path, "rev-parse", "HEAD")).toBe(headAfterOne);
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);
});
