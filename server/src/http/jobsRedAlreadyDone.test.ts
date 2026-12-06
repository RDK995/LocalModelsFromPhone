import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-redalreadydone-"));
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

describe("a red test that passes at once after an earlier task's commit (FR205 (1))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzi-AC1 (a): task 2's checks pass already, so its test is committed alone, with no green turn", async () => {
    const id = await approved("HELLO, BOB!", [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(LOUD2, BOB_TEST), finish], planOf(task1, task2));
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_already_done").map((e: any) => e.detail)).toEqual([ALREADY]);
    expect(only(job, "task_question")).toEqual([]);
    expect(workerRequests().length).toBe(6);
    expect(replies.length).toBe(0);
    expect(gitOut(job.worktree.path, "show", "--name-only", "--format=", "HEAD")).toBe(LOUD2);
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M63zzzzi-AC1 (b): task 2 has a scenario that still fails, so its red is held as partly done and green fixes the scenario (FR233)", async () => {
    // task 2's red test passes on task 1's code; only its frozen scenario "Shout at Bob" (two marks) still fails, and green adds the mark
    const bobPartly = body("loud bob", "Bob", "HELLO, BOB!").replace(").toBe(", ").toContain(");
    const louder = GREET_LOUD.replace("!` :", '!${name === "Bob" ? "!" : ""}` :');
    const id = await approved("HELLO, BOB!!", [edit(LOUD, ANN_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, edit(LOUD2, bobPartly), finish, edit("src/greet.ts", louder), finish], planOf(task1, task2));
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(only(job, "red_partly_done").length).toBe(1);
    expect(only(job, "red_partly_done")[0].detail).toContain('"Shout at Bob"');
    expect(only(job, "check_failed").some((e: any) => e.detail.startsWith(AT_ONCE))).toBe(false);
    expect(only(job, "task_already_done")).toEqual([]);
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);

  it("M63zzzzi-AC1 (c): a single-task job whose red test passes at once is turned down as today", async () => {
    const one = { ...task1, scenarios: ["Shout at Ann", "Shout at Bob"] };
    const passing = body("hello", "Ann", "Hello, Ann!").replace('("Ann", true)', '("Ann")');
    const attempt = [edit(LOUD, passing), finish];
    const id = await approved("HELLO, BOB!", [...attempt, ...attempt, ...attempt], planOf(one));
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || only(j, "check_failed").some((e: any) => e.detail.includes("passed before any code was written")), "the turn-down");
    expect(only(job, "check_failed").some((e: any) => e.detail.includes("passed before any code was written"))).toBe(true);
    expect(only(job, "task_already_done")).toEqual([]);
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);
});
