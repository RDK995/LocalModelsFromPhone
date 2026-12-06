import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-checkonly-"));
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
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 4, redGreen: true } } });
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

const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      label: "new",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
    {
      name: "Greet Ann politely",
      label: "keeps_working",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: "the greeting is polite" }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
// the polite scenario already passes on the starting commit and keeps passing after the shout change
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content:
        `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\n` +
        `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n` +
        `Then("the greeting is polite", () => {\n  assert.equal(greet("Ann"), "Hello, Ann!");\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const LOUD = "src/loud.test.ts";
const FAILING_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
// A plan that names a keeps-working-only task next to a new-scenario task has that task folded away at plan acceptance (FR199 (1)),
// and every plan must name a new scenario, so a keeps-working-only task reaches the loop through a split (split mode never folds):
// the one task fails its red stage three times (no test change), is split into a build task and a keeps-working-only task.
const bothTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann", "Greet Ann politely"] };
const buildTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const keepsTask = { goal: "check the polite greeting", files: ["src/greet.ts"], test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts", scenarios: ["Greet Ann politely"] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
/** The replies that take the one task to its split: three red attempts that leave the test file unchanged, then the split. */
const toSplit = (...tasks: object[]) => [planOf(bothTask), finish, finish, finish, finish, finish, finish, planOf(...tasks)];
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const reds = (job: any) => job.checks.filter((c: any) => c.check === "red");
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const only = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);

async function approved(afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("a keeps-working-only task in a red/green job runs as a check-only task (FR199 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzc-AC3: its checks pass already, so it is done with no worker turn, no red stage and no commit", async () => {
    // 6 turns before the split (two no-test-change finishes per red attempt, FR208), then 4 for the build task (red, then green); the keeps-working-only task gets none
    const id = await approved([...toSplit(buildTask, keepsTask), edit(LOUD, FAILING_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_check_only_passed").map((e: any) => e.detail)).toEqual(["task 2: its keeps-working scenarios pass already; nothing to build"]);
    expect(workerRequests().length).toBe(10);
    expect(only(job, "task_split").length).toBe(1);
    expect(reds(job).every((c: any) => c.task === 0)).toBe(true);
    expect(job.events.filter((e: any) => e.kind === "task_committed").map((e: any) => e.detail)).toEqual([expect.stringMatching(/^task 1: /)]);
    expect(only(job, "check_failed").filter((e: any) => e.detail.startsWith("task 2"))).toEqual([]);
    // the task's checks did run once, on the starting commit
    expect(job.checks.filter((c: any) => c.task === 1 && c.check === "unit").map((c: any) => c.exit_status)).toEqual([0]);
    expect(job.checks.some((c: any) => c.task === 1 && c.check === "scenarios" && c.exit_status === 0)).toBe(true);
    expect(gitCount(job.worktree.path)).toBe(gitCount(job.worktree.path, job.frozen_checks.commit) + 1);
  }, 240000);

  it("M63zzzzc-AC3: a check that fails on the starting commit sends the task through the single flow: a worker turn, no red stage", async () => {
    // the build task's code makes the polite greeting wrong, so the keeps-working-only task's checks fail on its starting commit
    const BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hi, ${name}!`;\n}\n";
    const id = await approved([...toSplit(buildTask, keepsTask), edit(LOUD, FAILING_TEST), finish, edit("src/greet.ts", BROKEN), finish, edit("src/greet.ts", GREET_LOUD), finish]);
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "task_check_only_passed")).toEqual([]);
    expect(workerRequests().length).toBe(12);
    const turn = workerRequests()[10];
    expect(turn.messages.at(-1).content).toContain("src/greet.ts");
    expect(turn.messages.at(-1).content.toLowerCase()).not.toContain("red stage");
    expect(reds(job).every((c: any) => c.task === 0)).toBe(true);
    expect(job.checks.some((c: any) => c.task === 1 && c.check === "unit" && c.exit_status !== 0)).toBe(true);
    expect(job.checks.some((c: any) => c.task === 1 && c.check === "unit" && c.exit_status === 0)).toBe(true);
    expect(job.events.filter((e: any) => e.kind === "task_committed").map((e: any) => e.detail)).toEqual([expect.stringMatching(/^task 1: /), expect.stringMatching(/^task 2: /)]);
  }, 240000);
});
