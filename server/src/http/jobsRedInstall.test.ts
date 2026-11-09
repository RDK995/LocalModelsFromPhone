import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzo-T2 (FR185 (1), AC184 (b)): the files the server itself changes for an owner-allowed npm install (package.json,
 * bun.lock) do not count as the worker's other changes in the red stage, so a red finish that changed only the test file
 * passes and the install survives; any other changed file is still turned down with the "only the test file" reason.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-red-install-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const fakeOllama = {
  chat: () => {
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

type InstallResult = { exit_status: number; output: string; timed_out: boolean };
const installs: Array<{ cwd: string; argv: string[] }> = [];
let onInstall: (cwd: string, argv: string[]) => InstallResult = () => ({ exit_status: 0, output: "installed", timed_out: false });
const installRunner = async (cwd: string, argv: string[], _timeoutMs: number) => {
  installs.push({ cwd, argv });
  return onInstall(cwd, argv);
};
const addsPackage = (cwd: string): InstallResult => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.dependencies = { ...pkg.dependencies, zod: "3.23.8" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  return { exit_status: 0, output: "installed", timed_out: false };
};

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
const addPackage = (pkg: string, version: string) =>
  JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "the UI needs it" });
const LOUD = "src/loud.test.ts";
const PLAIN_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (t: object) => JSON.stringify({ tasks: [t] });
const writeTest = (content: string) => JSON.stringify({ action: "edit", path: LOUD, content });

async function runJob(project: string, afterApprove: Array<string | (() => string)>, allowPackage = false): Promise<any> {
  replies.length = 0;
  installs.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  if (allowPackage) {
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");
    expect((await post(`/v1/jobs/${job.id}/package/allow`)).status).toBe(200);
  }
  const end = await waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
  return end;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const event = (job: any, kind: string) => job.events.find((e: any) => e.kind === kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const taskSha = (cwd: string) => gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
const taskCommitFiles = (cwd: string) => gitOut(cwd, "show", "--name-only", "--format=", taskSha(cwd)).trim().split("\n").sort();


describe("the server's own allowed install does not count as the worker's red change (FR185 (1))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzo-AC1: an allowed npm install, then a red finish that changed only the test file, passes red and keeps package.json and bun.lock", async () => {
    onInstall = addsPackage;
    const job = await runJob("demo", [planOf(task), addPackage("zod", "3.23.8"), writeTest(PLAIN_TEST), finish, fix, finish], true);
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs.length).toBe(1);
    expect(kinds(job)).toContain("red_passed");
    expect(kinds(job)).not.toContain("check_failed");
    expect(job.stages?.some?.((s: any) => s.stage === "red" && s.status === "failed") ?? false).toBe(false);
    const files = taskCommitFiles(job.worktree.path);
    expect(files).toContain("package.json");
    expect(files).toContain("bun.lock");
    expect(files).toContain(LOUD);
    expect(gitOut(job.worktree.path, "show", `${taskSha(job.worktree.path)}:package.json`)).toContain('"zod"');
  }, 240000);

  it("M63zzzo-AC1: after the allowed install, another changed non-server file still fails red with the only-the-test-file reason and is reset", async () => {
    // the red stage only lets the worker edit the test file, so the other change is made by the install step itself
    onInstall = (cwd) => {
      writeFileSync(join(cwd, "src/side.ts"), "export const side = 1;\n");
      return addsPackage(cwd);
    };
    const job = await runJob("demo", [planOf(task), addPackage("zod", "3.23.8"), writeTest(PLAIN_TEST), finish], true);
    const failed = job.events.find((e: any) => e.kind === "check_failed");
    expect(failed.detail).toContain("only the test file");
    expect(failed.detail).toContain("src/side.ts");
    expect(failed.detail).not.toContain("package.json");
    expect(kinds(job)).not.toContain("red_passed");
    expect(existsSync(join(job.worktree.path, "src/side.ts"))).toBe(false);
  }, 240000);
});
