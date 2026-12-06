import { describe, it, expect, afterAll, mock } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import * as realShape from "../jobs/redTestShape";
import type { OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzo-C1 (FR185 (3), AC184 (b), M63zzzo-AC2): outOfTaskPaths never returns a task file today, so the checker-fault path
 * is reached by wrapping it. The wrapper calls the real function and adds the task file ONLY for this file's unique sentinel
 * test file, so if bun leaks the module mock into another test file in the same process, behaviour there is unchanged.
 */

const SENTINEL_TEST = "src/oottfault.sentinel.test.ts";
const TASK_FILE = "src/greet.ts";
const real = { ...realShape };
mock.module("../jobs/redTestShape", () => ({
  ...real,
  outOfTaskPaths: (testFile: string, source: string, taskFiles: readonly string[], exists: (p: string) => boolean) => {
    const found = real.outOfTaskPaths(testFile, source, taskFiles, exists);
    return testFile === SENTINEL_TEST ? [...found, TASK_FILE] : found;
  },
}));

// required (not imported) so they load after mock.module above, without top-level await
const { createServer, setValidToken } = require("./server") as typeof import("./server");
const { checkRedStage } = require("../jobs/taskRedGreen") as typeof import("../jobs/taskRedGreen");

const base = mkdtempSync(join(tmpdir(), "jobs-oot-fault-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const PLAIN_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;

describe("checkRedStage: a task file flagged as out of task is a checker fault, not a rejection (FR185 (3))", () => {
  it("M63zzzo-AC2: result carries outOfTaskCheckerFault and red carries on to the normal outcome", async () => {
    const wt = mkdtempSync(join(base, "wt-"));
    const git = (...a: string[]) => Bun.spawnSync(["git", ...a], { cwd: wt });
    git("init", "-q");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    mkdirSync(join(wt, "src"));
    writeFileSync(join(wt, TASK_FILE), "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    writeFileSync(join(wt, SENTINEL_TEST), PLAIN_TEST);
    const r = await checkRedStage({
      worktree: wt,
      testFile: SENTINEL_TEST,
      unitTestCommand: `bun test ${SENTINEL_TEST}`,
      commands: { unit_test: "bun test" } as never,
      language: "typescript",
      lintFile: "",
      taskFiles: [TASK_FILE],
    });
    expect(r.outOfTaskCheckerFault).toEqual([TASK_FILE]);
    expect(r.reason).not.toContain("may not create");
    expect(r.reason).not.toContain(TASK_FILE);
    expect(r.ok).toBe(true);
  }, 120000);
});

const received: string[] = [];
const replies: string[] = [];
const fakeOllama = {
  chat: (req: { messages?: Array<{ content?: unknown }> }) => {
    for (const m of req?.messages ?? []) received.push(String(m.content));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 60000, redGreen: true } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.checks.slice(-3)])}`);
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: TASK_FILE, content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const task = { goal: "shout the greeting", files: [TASK_FILE], test_file: SENTINEL_TEST, unit_test_command: `bun test ${SENTINEL_TEST}`, scenarios: ["Shout at Ann"] };

describe("through the job API: the dropped task file is an event, never worker feedback (FR185 (3), AC184 (b))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzo-AC2: out_of_task_checker_fault names the task file; no check_failed; nothing sent to the model names it as out of task", async () => {
    replies.length = 0;
    received.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(goodSteps, JSON.stringify({ tasks: [task] }), JSON.stringify({ action: "edit", path: SENTINEL_TEST, content: PLAIN_TEST }), finish, fix, finish);
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const end = await waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    const kinds: string[] = end.events.map((e: any) => e.kind);
    const fault = end.events.find((e: any) => e.kind === "out_of_task_checker_fault");
    expect(fault).toBeDefined();
    expect(fault.detail).toContain(TASK_FILE);
    expect(kinds).not.toContain("check_failed");
    expect(kinds).toContain("red_passed");
    expect(received.length).toBeGreaterThan(0);
    for (const m of received) {
      expect(m).not.toContain("out_of_task_checker_fault");
      expect(m).not.toContain("may not create");
      expect(m).not.toContain(`reads ${TASK_FILE}`);
    }
  }, 240000);
});
