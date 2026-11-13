import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

// M63zzzzze T1 (FR224 first part): a task may change, and read as its own, any file its job may change; a file outside the job
// is still refused; a task's own red test must still fail first, and the already-done path is kept.

const base = mkdtempSync(join(tmpdir(), "jobs-jobwidefiles-"));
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

// FR41 log lines go to console.log as JSON; drop them, pass nothing else through quietly.
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") return;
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
// shared so a test can turn the refactor stage on
const limits: TaskLimits = { taskAttemptCap: 3, taskTurnCap: 8, redGreen: true };
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: limits },
});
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
// both scenarios are red until greet gets a loud mode
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content:
        `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\n` +
        `Then("the greeting shouts at Ann", () => {\n  assert.equal(loud("Ann", true), "HELLO, ANN!");\n});\n` +
        `Then("the greeting shouts at Bob", () => {\n  assert.equal(loud("Bob", true), "HELLO, BOB!");\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const GREET_TOUCHED = `${GREET_LOUD}\n// touched by task 2\nexport const touched = true;\n`;
const SHOUT = 'import { greet } from "./greet.ts";\n\nexport function shout(name: string): string {\n  return greet(name, true);\n}\n';
const body = (name: string, who: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect((greet as (n: string, l?: boolean) => string)("${who}", true)).toBe("${expected}");\n});\n`;
const LOUD = "src/loud.test.ts";
const LOUD2 = "src/loud2.test.ts";
const SHOUT_TEST_FILE = "src/b.test.ts";
const ANN_TEST = body("loud ann", "Ann", "HELLO, ANN!");
const BOB_TEST = body("loud bob", "Bob", "HELLO, BOB!");
/** Task 2's red test: it reads its own src/b.ts (missing until its green stage) and task 1's src/greet.ts. */
const SHOUT_TEST =
  'import { expect, test } from "bun:test";\nimport { shout } from "./b.ts";\nimport { greet } from "./greet.ts";\n\n' +
  'test("shout bob", () => {\n  expect(shout("Bob")).toBe("HELLO, BOB!");\n  expect(greet("Bob")).toBe("Hello, Bob!");\n});\n';
/** A red test that passes with no new code: it only reads task 1's finished greet. */
const TRIVIAL_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("trivial", () => {\n  expect(greet("Bob")).toBe("Hello, Bob!");\n});\n';
/** Task 1's red test that also reads task 2's src/b.ts, which does not exist yet. */
const ANN_AND_SHOUT_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\nimport { shout } from "./b.ts";\n\n' +
  'test("loud ann", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n  expect(shout("Ann")).toBe("HELLO, ANN!");\n});\n';
const greetTask = { goal: "shout at Ann", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann", "Shout at Bob"] };
const shoutTask = { goal: "shout at Bob", files: ["src/b.ts"], test_file: SHOUT_TEST_FILE, unit_test_command: `bun test ${SHOUT_TEST_FILE}`, scenarios: [] as string[] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const only = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const details = (job: any) => job.events.map((e: any) => String(e.detail ?? ""));
const settled = (j: any) => j.state !== "queued" && j.state !== "running";

async function approved(afterApprove: string[], planReply: string): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, planReply, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("a task may change and read any file its job may change (FR224)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzze-AC1 (a, b): task 2's green edit of task 1's file is applied and the task finishes; an edit of a file outside the job is refused as today", async () => {
    const id = await approved(
      [
        edit(LOUD, ANN_TEST),
        finish,
        edit("src/greet.ts", GREET_LOUD),
        finish,
        edit(SHOUT_TEST_FILE, SHOUT_TEST),
        finish,
        edit("src/other.ts", "export const other = 1;\n"),
        edit("src/greet.ts", GREET_TOUCHED),
        edit("src/b.ts", SHOUT),
        finish,
      ],
      planOf(greetTask, shoutTask)
    );
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    const users = workerRequests().map((r) => r.messages.at(-1).content as string);
    // the reply to the out-of-job edit is today's refusal wording
    const refusal = users.find((u) => u.includes('"src/other.ts"'));
    expect(refusal).toContain('Rejected: "src/other.ts" is not one of this task\'s files');
    // the reply to task 2's edit of task 1's file is not a refusal, and the file changed on disk
    const afterTouch = users[users.indexOf(refusal as string) + 1];
    expect(afterTouch).not.toContain("Rejected");
    expect(readFileSync(join(job.worktree.path, "src/greet.ts"), "utf-8")).toBe(GREET_TOUCHED);
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_checked").map((e: any) => e.detail)).toEqual(["task 1", "task 2"]);
    expect(details(job).some((d: string) => d.includes("may not create") || d.includes("belong to task"))).toBe(false);
  }, 240000);

  it("M63zzzzze-AC1 (a): a red test reading a file only a later task of the same job lists is not sent back as another task's file", async () => {
    const id = await approved([edit(LOUD, ANN_AND_SHOUT_TEST), finish, edit("src/greet.ts", GREET_LOUD), edit("src/b.ts", SHOUT), finish], planOf(greetTask, shoutTask));
    // task 1 gets past red and green (its green stage also wrote task 2's src/b.ts); task 2 then has no replies left and stops
    const job = await waitUntil(id, (j) => settled(j) && j.state !== "waiting_for_you", "the job to settle");
    expect(details(job).some((d: string) => d.includes("may not create") || d.includes("belong to task"))).toBe(false);
    expect(only(job, "red_passed").some((e: any) => e.detail.startsWith("task 1:"))).toBe(true);
    expect(only(job, "task_checked").map((e: any) => e.detail)).toContain("task 1");
  }, 240000);

  it("M63zzzzze-AC2 (a): a red test that passes because an earlier task changed its file without listing it ends on the already-done path", async () => {
    // task 1's green stage also writes task 2's src/b.ts (allowed now); no earlier task lists src/b.ts, but task 1's commit changed it
    const id = await approved(
      [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), edit("src/b.ts", SHOUT), finish, edit(SHOUT_TEST_FILE, SHOUT_TEST), finish],
      planOf(greetTask, shoutTask)
    );
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_already_done").map((e: any) => e.detail)).toEqual([
      "task 2: its checks already pass after an earlier task's commit; nothing to build; the new test is kept",
    ]);
    expect(only(job, "check_failed")).toEqual([]);
    // no green stage for task 2: no green stage record, and only task 2's red turns were asked of the model (red 2 + green 3 + red 2)
    expect((job.task_stages ?? []).filter((st: any) => st.task === 1 && st.stage === "green")).toEqual([]);
    expect((job.task_stages ?? []).some((st: any) => st.task === 0 && st.stage === "green")).toBe(true);
    expect(workerRequests().length).toBe(7);
    expect(replies.length).toBe(0);
    await waitUntil(id, settled, "the job to settle");
  }, 240000);

  it("M63zzzzze-AC2 (c): a red test that passes with no code, when no earlier task changed or lists its files, still has to fail first", async () => {
    const attempt = [edit(SHOUT_TEST_FILE, TRIVIAL_TEST), finish];
    const id = await approved([edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, ...attempt, ...attempt, ...attempt], planOf(greetTask, shoutTask));
    const AT_ONCE = "task 2: Red stage: the new test passed before any code was written";
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || only(j, "check_failed").some((e: any) => e.detail.startsWith(AT_ONCE)), "the turn-down");
    expect(only(job, "check_failed").some((e: any) => e.detail.startsWith(AT_ONCE))).toBe(true);
    expect(only(job, "task_already_done")).toEqual([]);
    await waitUntil(id, settled, "the job to settle");
  }, 240000);

  it("M63zzzzze-AC2 (b): a red test that passes because an earlier task listing the same file did the work ends on the already-done path", async () => {
    const task1 = { ...greetTask, scenarios: ["Shout at Ann"] };
    const task2 = { goal: "shout at Bob", files: ["src/greet.ts"], test_file: LOUD2, unit_test_command: `bun test ${LOUD2}`, scenarios: ["Shout at Bob"] };
    const id = await approved([edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(LOUD2, BOB_TEST), finish], planOf(task1, task2));
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_already_done").map((e: any) => e.detail)).toEqual([
      "task 2: its checks already pass after an earlier task's commit; nothing to build; the new test is kept",
    ]);
    expect(workerRequests().length).toBe(6);
    expect(replies.length).toBe(0);
  }, 240000);

  it("M63zzzzze-C2 F3: in a send-back fix round, a red test that passes at once is not already-done because of the PREVIOUS round's commit", async () => {
    // round 1: task 2's green stage builds src/b.ts
    const id = await approved(
      [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(SHOUT_TEST_FILE, SHOUT_TEST), finish, edit("src/b.ts", SHOUT), finish],
      planOf(greetTask, shoutTask)
    );
    const ready = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");
    // the fixture would hit the old behaviour: round 1's commits (since the job's starting commit) changed src/b.ts
    const changed = Bun.spawnSync(["git", "diff", "--name-only", ready.worktree.base_commit, "HEAD"], { cwd: ready.worktree.path, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
    expect(new TextDecoder().decode(changed.stdout).split("\n")).toContain("src/b.ts");
    // round 2: task 1 builds a new src/c.ts and does not list or touch src/b.ts; task 2 lists src/b.ts and its test passes at once
    const C_TEST = 'import { expect, test } from "bun:test";\nimport { c } from "./c.ts";\n\ntest("c", () => {\n  expect(c()).toBe(1);\n});\n';
    const cTask = { goal: "add c", files: ["src/c.ts"], test_file: "src/c.test.ts", unit_test_command: "bun test src/c.test.ts", scenarios: ["Shout at Ann", "Shout at Bob"] };
    // passes at once: round 1 already built src/b.ts
    const B_PASSES = 'import { expect, test } from "bun:test";\nimport { shout } from "./b.ts";\n\ntest("shout bob again", () => {\n  expect(shout("Bob")).toBe("HELLO, BOB!");\n});\n';
    const B2_TEST_FILE = "src/b2.test.ts";
    const shout2Task = { ...shoutTask, test_file: B2_TEST_FILE, unit_test_command: `bun test ${B2_TEST_FILE}` };
    const attempt = [edit(B2_TEST_FILE, B_PASSES), finish];
    replies.length = 0;
    replies.push(planOf(cTask, shout2Task), edit("src/c.test.ts", C_TEST), finish, edit("src/c.ts", "export function c(): number {\n  return 1;\n}\n"), finish, ...attempt, ...attempt, ...attempt);
    requests.length = 0;
    expect((await post(`/v1/jobs/${id}/send-back`, { note: "add c" })).status).toBe(200);
    const AT_ONCE = "task 2: Red stage: the new test passed before any code was written";
    // the job still reads ready_for_sign_off for a moment after the send-back, so wait for round 2's own outcome
    await waitUntil(id, (j) => j.state === "stuck" || only(j, "task_already_done").length > 0 || only(j, "check_failed").some((e: any) => e.detail.startsWith(AT_ONCE)), "the turn-down");
    const job = await waitUntil(id, (j) => settled(j) && j.state !== "waiting_for_you", "the job to settle");
    expect(only(job, "check_failed").some((e: any) => e.detail.startsWith(AT_ONCE))).toBe(true);
    expect(only(job, "task_already_done")).toEqual([]);
  }, 240000);

  it("M63zzzzze-C1 F2: task 2's refactor prompt lists a file only task 1 lists and says edits go in this job's files", async () => {
    limits.refactor = true;
    try {
      const id = await approved(
        [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, finish, edit(SHOUT_TEST_FILE, SHOUT_TEST), finish, edit("src/b.ts", SHOUT), finish, finish],
        planOf(greetTask, shoutTask)
      );
      const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
      expect(job.state).toBe("ready_for_sign_off");
      expect(only(job, "refactor_unchanged").map((e: any) => e.detail)).toEqual(["task 1", "task 2"]);
      const isRefactor = (r: any) => r.messages.some((m: any) => m.role === "user" && String(m.content).includes("This is the refactor stage."));
      const refactors = workerRequests().filter(isRefactor);
      expect(refactors.length).toBe(2);
      const task2 = refactors[1];
      const user = String(task2.messages.find((m: any) => m.role === "user").content);
      expect(user).toContain("Goal of the task: shout at Bob");
      const mayChange = user.split("\n").find((l: string) => l.startsWith("Files you may change: ")) ?? "";
      expect(mayChange.split(": ")[1].split(", ").sort()).toEqual(["src/b.ts", "src/greet.ts"]);
      const system = String(task2.messages.find((m: any) => m.role === "system").content);
      expect(system).toContain("in one of this job's files");
      expect(system).not.toContain("in one of the task's files");
    } finally {
      delete limits.refactor;
    }
  }, 240000);
});
