import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzm-T2 (FR209 (1)-(4), AC208 (a), (e), (f)): a TypeScript job whose worktree holds a Playwright spec has it listed in
 * bunfig.toml's [test] pathIgnorePatterns before its checks, so the task's own `bun test` (which would otherwise collect the spec
 * and fail on its @playwright/test import) passes; the task commit holds bunfig.toml and the worker is told. A job without a
 * spec is left alone.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-dom-preload-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const requests: string[][] = [];
const replies: Array<string | (() => string)> = [];
const fakeOllama = {
  chat: (req: { messages: Array<{ role: string; content: string }> }) => {
    requests.push(req.messages.filter((m) => m.role === "user").map((m) => m.content));
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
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

const installRunner = async (_cwd: string, _argv: string[], _timeoutMs: number) => ({ exit_status: 0, output: "installed", timed_out: false });
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 60000, redGreen: true, installRunner, installTimeoutMs: 1234 } },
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
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const LOUD = "src/loud.test.ts";
const testWith = (importLine: string) =>
  `import { expect, test } from "bun:test";\n${importLine}\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const ORDINARY_TEST = testWith("");
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const planOf = (t: object) => JSON.stringify({ tasks: [t] });
const writeTest = (content: string) => JSON.stringify({ action: "edit", path: LOUD, content });

async function runJob(project: string, afterApprove: Array<string | (() => string)>): Promise<any> {
  replies.length = 0;
  requests.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  const end = await waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
  return end;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const event = (job: any, kind: string) => job.events.find((e: any) => e.kind === kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const taskSha = (cwd: string) => gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
const taskCommitFiles = (cwd: string) => gitOut(cwd, "show", "--name-only", "--format=", taskSha(cwd)).trim().split("\n").sort();

const SPEC = "tests/e2e.spec.ts";
const SPEC_SOURCE = 'import { test, expect } from "@playwright/test";\n\ntest("home", async ({ page }) => {\n  await page.goto("/");\n  await expect(page).toHaveTitle(/x/);\n});\n';
const FEEDBACK = `The server kept ${SPEC} out of bun test (pathIgnorePatterns in bunfig.toml), because it imports @playwright/test and only runs under Playwright's own runner.`;

describe("the server keeps a Playwright spec out of bun test (FR209 (1)-(4), AC208 (a), (e), (f))", () => {
  it("setup: ready TypeScript projects, one holding a Playwright spec", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "withspec", language: "typescript" });
    await createProject(configFile, { name: "nospec", language: "typescript" });
    const folder = join(base, "root", "withspec");
    mkdirSync(join(folder, "tests"), { recursive: true });
    writeFileSync(join(folder, SPEC), SPEC_SOURCE);
    // a stub @playwright/test whose import makes bun test fail, as the real package does outside Playwright's runner
    const dir = join(folder, "node_modules", "@playwright", "test");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "@playwright/test", version: "1.0.0", main: "index.js" }));
    writeFileSync(join(dir, "index.js"), 'throw new Error("Playwright Test did not expect test() to be called here");\n');
    Bun.spawnSync(["git", "add", "-A"], { cwd: folder });
    Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "spec"], { cwd: folder });
  }, 240000);

  it("AC208 (a), (e), (f): the spec is listed in bunfig.toml before the checks, the task passes and commits it, and the worker is told", async () => {
    const job = await runJob("withspec", [planOf(task), writeTest(ORDINARY_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job).filter((k) => k === "playwright_specs_ignored").length).toBe(1);
    expect(event(job, "playwright_specs_ignored").detail).toBe(`task 1: kept ${SPEC} out of bun test; set bunfig.toml`);
    expect(kinds(job)).not.toContain("playwright_specs_not_ignored");
    expect(kinds(job)).toContain("red_passed");
    expect(taskCommitFiles(job.worktree.path)).toContain("bunfig.toml");
    const bunfig = readFileSync(join(job.worktree.path, "bunfig.toml"), "utf-8");
    expect(bunfig).toContain("[test]");
    expect(bunfig).toContain("pathIgnorePatterns");
    expect(bunfig).toContain(SPEC);
    expect(requests.some((user) => user[user.length - 1]?.includes(FEEDBACK))).toBe(true);
  }, 240000);

  it("FR209 (4): a TypeScript job with no Playwright spec records neither event and gets no bunfig.toml", async () => {
    const job = await runJob("nospec", [planOf(task), writeTest(ORDINARY_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job).filter((k) => k.startsWith("playwright_specs"))).toEqual([]);
    expect(existsSync(join(job.worktree.path, "bunfig.toml"))).toBe(false);
    expect(taskCommitFiles(job.worktree.path)).not.toContain("bunfig.toml");
    expect(requests.some((user) => user.some((m) => m.includes("@playwright/test")))).toBe(false);
  }, 240000);
});
