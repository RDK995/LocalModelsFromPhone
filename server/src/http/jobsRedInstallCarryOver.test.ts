import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzy-T2 (FR241 (2), AC240): the files of an install the owner allowed in one attempt of a task (package.json, bun.lock) are
 * still the server's own in the next attempt of the same task when no reset happens between them (a plain "task_retry"), so its red
 * check and guarded commit do not turn them down; a manifest change with no allowed install is still turned down.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-red-install-carry-"));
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
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 2, taskTurnCap: 8, taskWallMs: 60000, redGreen: true, installRunner, installTimeoutMs: 1234 } },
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

async function startJob(project: string, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  installs.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const read = (line: number) => JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: line });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);

describe("an allowed install's files carry over to the next attempt of the task when nothing was reset (FR241 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC240 (1): attempt 1 allows an install then runs out of turns; attempt 2 (task_retry, no reset) finishes red with only the test file changed and red passes", async () => {
    onInstall = addsPackage;
    const id = await startJob("demo", [planOf(task), addPackage("zod", "3.23.8"), ...[2, 3, 4, 5, 6, 7, 8].map(read), writeTest(PLAIN_TEST), finish, fix, finish]);
    await waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");
    expect((await post(`/v1/jobs/${id}/package/allow`)).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(installs.length).toBe(1);
    // attempt 1 failed on its turns and the retry kept the tree: a plain task_retry, no fresh retry, no split
    expect(kinds(job)).toContain("task_retry");
    expect(kinds(job)).not.toContain("task_retry_fresh");
    expect(kinds(job)).not.toContain("task_split");
    const turnedDown = job.events.filter((e: any) => e.kind === "check_failed" && (/bun\.lock|package\.json/.test(e.detail ?? "")));
    expect(turnedDown).toEqual([]);
    expect(kinds(job)).toContain("red_passed");
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);

  it("AC240 (2): a manifest change with no allowed install in the task is still turned down by the red file guard", async () => {
    let wt = "";
    const sneak = () => {
      const pkg = JSON.parse(readFileSync(join(wt, "package.json"), "utf8"));
      pkg.dependencies = { ...pkg.dependencies, zod: "3.23.8" };
      writeFileSync(join(wt, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
      return finish;
    };
    const id = await startJob("demo", [planOf(task), writeTest(PLAIN_TEST), sneak, finish]);
    wt = join(worktreesDir, id);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "check_failed"), "a turned-down red check");
    const failed = job.events.find((e: any) => e.kind === "check_failed");
    expect(failed.detail).toContain("package.json");
    expect(installs.length).toBe(0);
    await post(`/v1/jobs/${id}/cancel`); // free the queue; the job may already have ended
  }, 240000);
});
