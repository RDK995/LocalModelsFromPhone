import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { firstFailingLine, typecheckFailedReason } from "../jobs/redRules";

/**
 * M63zzzzzq T1 (FR233, AC232): a red test that passes at once because an earlier task already wrote this task's file part-way,
 * and whose only failing check is one of this task's frozen scenarios, goes straight to green; any other passed-at-once
 * turn-down after the already-done check ran names the first failing line.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-redpartlydone-"));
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

// FR41 log lines go to console.log as JSON; keep them out of the test output.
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

// one frozen scenario: Bob is shouted at in capitals
const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [{ name: "Shout at Bob", label: "new", given: [{ phrase: "the name {string}", args: ["Bob"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: "the greeting shouts at Bob" }] }],
});
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content:
        'import { greet } from "../../src/greet.ts";\nimport assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n' +
        'const loud = greet as (name: string, loud?: boolean) => string;\n' +
        'Then("the greeting shouts at Bob", () => {\n  assert.equal(loud("Bob", true), "HELLO, BOB!");\n});\n',
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** Task 1's set-up writes task 2's file part-way: a loud mode that does not upper-case the name. */
const GREET_PART = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const SETUP = "src/setup.test.ts";
const LOUD2 = "src/loud2.test.ts";
const SETUP_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud mode", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Bob", true).startsWith("HELLO, ")).toBe(true);\n});\n';
/** Task 2's red test: passes at once on task 1's part-way loud mode. */
const PASSING_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud bob", () => {\n  expect(greet("Bob", true)).toContain("HELLO");\n});\n';
/** Passes at once too, but has a type error, so the already-done check fails at typecheck. */
const TYPE_ERROR_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud bob", () => {\n  const out: number = greet("Bob", true);\n  expect(out).toBe("HELLO, Bob!");\n});\n';
const setupTask = { goal: "set up the loud mode", files: ["src/greet.ts"], test_file: SETUP, unit_test_command: `bun test ${SETUP}`, scenarios: [] as string[] };
const bobTask = { goal: "shout at Bob", files: ["src/greet.ts"], test_file: LOUD2, unit_test_command: `bun test ${LOUD2}`, scenarios: ["Shout at Bob"] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const only = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const settled = (j: any) => j.state !== "queued" && j.state !== "running";
const AT_ONCE_TEXT = "Red stage: the new test passed before any code was written, so it does not test the change. Write a test that fails until the task's code exists.";
const setupTurns = [edit(SETUP, SETUP_TEST), finish, edit("src/greet.ts", GREET_PART), finish];

async function approved(afterApprove: string[], planReply: string): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at Bob" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, planReply, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("a red test that passes at once after an earlier task wrote its file part-way (FR233)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzzq-AC1 (a): the only failing check is the task's frozen scenario, so the red is held and green fixes the scenario", async () => {
    const id = await approved([...setupTurns, edit(LOUD2, PASSING_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish], planOf(setupTask, bobTask));
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    const partly = only(job, "red_partly_done");
    expect(partly.length).toBe(1);
    expect(partly[0].detail.startsWith("task 2: ")).toBe(true);
    expect(partly[0].detail).toContain(LOUD2);
    expect(partly[0].detail).toContain("Shout at Bob");
    expect(only(job, "check_failed").some((e: any) => String(e.detail).includes("passed before any code was written"))).toBe(false);
    expect(only(job, "task_already_done")).toEqual([]);
    expect((job.protected_tests ?? []).map((t: any) => t.path)).toContain(LOUD2);
    // the green turn after task 2's red finish carries the failing scenario output
    const users = workerRequests().map((r) => String(r.messages.at(-1).content));
    const green = users.find((u) => u.includes("Shout at Bob") && u.includes("HELLO, Bob!"));
    expect(green).toBeDefined();
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_checked").map((e: any) => e.detail)).toEqual(["task 1", "task 2"]);
    // no forced red: task 2 has one red stage record and one attempt
    expect((job.task_stages ?? []).filter((st: any) => st.task === 1 && st.stage === "red").length).toBe(1);
    expect(workerRequests().length).toBe(8);
    expect(replies.length).toBe(0);
  }, 240000);

  it("M63zzzzzq-AC2 (b): the already-done check fails at typecheck, so the red is turned down as today with the first failing line added", async () => {
    const attempt = [edit(LOUD2, TYPE_ERROR_TEST), finish];
    const id = await approved([...setupTurns, ...attempt, ...attempt, ...attempt], planOf(setupTask, bobTask));
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || only(j, "check_failed").some((e: any) => String(e.detail).includes("passed before any code was written")), "the turn-down");
    const TYPECHECK_TEXT = typecheckFailedReason(LOUD2, "bunx tsc --noEmit");
    expect(only(job, "check_failed").map((e: any) => e.detail)[0]).toBe(`task 2: ${TYPECHECK_TEXT}`);
    expect(only(job, "check_failed").some((e: any) => String(e.detail).includes("passed before any code was written"))).toBe(false);
    expect(only(job, "red_partly_done")).toEqual([]);
    const done = await waitUntil(id, settled, "the job to settle");
    expect(only(done, "check_failed").some((e: any) => String(e.detail).includes("passed before any code was written"))).toBe(false);
    expect((done.task_stages ?? []).find((st: any) => st.task === 1 && st.stage === "red")?.detail).toBe(TYPECHECK_TEXT);
    // the worker's next attempt is told the typecheck reason
    const told = workerRequests()
      .flatMap((r) => r.messages.map((m: any) => String(m.content)))
      .find((c: string) => c.includes(TYPECHECK_TEXT));
    expect(told).toBeDefined();
    const after = (told as string).slice((told as string).indexOf(TYPECHECK_TEXT) + TYPECHECK_TEXT.length);
    expect(after.startsWith("\n")).toBe(true);
    expect(after.split("\n")[1]).toBe("src/loud2.test.ts(5,9): error TS2322: Type 'string' is not assignable to type 'number'.");
  }, 240000);

  it("M63zzzzzq-AC2 (c): a red that passes at once with no earlier task's file is turned down exactly as today", async () => {
    const passing = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("hello", () => {\n  expect(greet("Bob")).toBe("Hello, Bob!");\n});\n';
    const attempt = [edit(LOUD2, passing), finish];
    const id = await approved([...attempt, ...attempt, ...attempt], planOf(bobTask));
    const job = await waitUntil(id, settled, "the job to settle");
    expect(only(job, "check_failed").filter((e: any) => String(e.detail).includes("passed before any code was written")).map((e: any) => e.detail)[0]).toBe(`task 1: ${AT_ONCE_TEXT}`);
    expect(only(job, "red_partly_done")).toEqual([]);
    const told = workerRequests()
      .flatMap((r) => r.messages.map((m: any) => String(m.content)))
      .find((c: string) => c.includes(AT_ONCE_TEXT));
    expect(told).toBeDefined();
    const after = (told as string).slice((told as string).indexOf(AT_ONCE_TEXT) + AT_ONCE_TEXT.length);
    expect(after.split("\n")[0]).toBe("");
    expect(after.startsWith("\nThe task's checks")).toBe(false);
  }, 240000);
});

describe("firstFailingLine: the line a passed-at-once turn-down adds (FR233 (2))", () => {
  const scenarios =
    "The scenarios check failed (bun run scenarios --name ^Shout at Bob$, exit 1).\n..F\n\nFailed scenarios:\n  1) Shout at Bob # features/a.feature:3\n       Then the greeting shouts at Bob # features/steps/shout.steps.ts:5\n           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n";

  it("names the failing scenario step for a scenarios run", () => {
    expect(firstFailingLine(scenarios, "scenarios")).toBe("Then the greeting shouts at Bob # features/steps/shout.steps.ts:5");
  });

  it("prefers a line marked failed, then a line saying error or fail, and skips the header line", () => {
    expect(firstFailingLine("The unit check failed (bun test, exit 1).\nsrc/a.test.ts:\n✗ loud bob\n(fail) loud bob", "unit")).toBe("✗ loud bob");
    expect(firstFailingLine("The typecheck check failed (bun run typecheck, exit 2).\n$ tsc --noEmit\nsrc/a.ts(1,1): error TS2322: no.\n", "typecheck")).toBe("src/a.ts(1,1): error TS2322: no.");
    expect(firstFailingLine("The lint check failed (bun run lint, exit 1).\n\n  src/a.ts lint/x  \n", "lint")).toBe("src/a.ts lint/x");
  });
});
