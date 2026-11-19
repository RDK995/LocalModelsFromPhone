import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR255 (1), (2) / AC254: a valid add_package is auto-allowed and installed at once (no pause); an invalid one is refused as before; a failed
 * install is reported as before; an auto-allowed install counts as owner-allowed for FR206 (already installed, restored after a reset).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-packages-auto-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep the test output readable.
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

/** The fake install runner: records each call; `onInstall` may change files in the worktree. */
const installs: Array<{ cwd: string; argv: string[]; timeoutMs: number }> = [];
let onInstall: (cwd: string) => { exit_status: number; output: string; timed_out: boolean } = () => ({ exit_status: 0, output: "installed", timed_out: false });
const installRunner = async (cwd: string, argv: string[], timeoutMs: number) => {
  installs.push({ cwd, argv, timeoutMs });
  return onInstall(cwd);
};

let clockMs = 0;
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
// FR71 (M45): one attempt per task, so a failing task makes the job stuck at once, as these tests were written to show.
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 1000, clock: () => clockMs, installRunner, installTimeoutMs: 1234 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const apiOf = (port: () => number | undefined) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${port()}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: (path: string) => fetch(`http://127.0.0.1:${port()}${path}`, { headers: auth }),
});
const { post, get } = apiOf(() => server.port);

async function waitUntil(id: string, ok: (job: any) => boolean, what: string, getter: typeof get = get): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await getter(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.model_calls.slice(-3), job.checks.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForPackage = (id: string) => waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");

// TypeScript fixtures (as in jobsWorkerActions.test.ts)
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
const goodPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const read = (line: number) => JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: line });
const addPackage = (registry: string, pkg: string, version: string, reason = "it pads strings") =>
  JSON.stringify({ action: "add_package", registry, package: pkg, version, reason });

// Python fixtures (as in jobsRedGatePython.test.ts)
const pyProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "A scenario",
      given: [{ phrase: 'the name "{name}"', args: ["Alice"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ALICE!"' }],
    },
  ],
});
const PY_HEADER = `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]

`;
const pySteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: `${PY_HEADER}@then('the greeting shouts "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n`,
    },
  ],
});
const pyPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/kit/greet.py"], unit_test_command: "uv run pytest", scenarios: ["A scenario"] }] });

/** Create a job, approve its proposal, then script the replies from the step definitions on. */
async function approved(project: string, proposal: string, steps: string, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages.at(-1).content as string;
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
/** Files of the commit whose subject starts "ken-code: task 1". */
const taskCommitFiles = (cwd: string) => {
  const sha = gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
  return gitOut(cwd, "show", "--name-only", "--format=", sha).trim().split("\n").sort();
};

/** Writes package.json with one more dependency and touches bun.lock, as `bun add` would. */
const fakeBunAdd = (cwd: string) => {
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
  pkg.dependencies = { ...(pkg.dependencies ?? {}), "left-pad": "1.3.0" };
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
  writeFileSync(join(cwd, "bun.lock"), `${readFileSync(join(cwd, "bun.lock"), "utf-8")}\n`);
  return { exit_status: 0, output: "installed left-pad@1.3.0", timed_out: false };
};


const ended = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off";
/** Polls the job until it ends, returning every distinct (state, waiting_for) seen on the way. */
async function runToEnd(id: string): Promise<{ job: any; seen: Set<string> }> {
  const seen = new Set<string>();
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    seen.add(`${job.state}/${job.waiting_for ?? ""}`);
    if (ended(job)) return { job, seen };
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}`);
    await Bun.sleep(20);
  }
}

describe("package requests are auto-allowed (FR255, AC254)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC1: a valid add_package is recorded auto_allowed, installed at once and the job never waits for a package", async () => {
    installs.length = 0;
    onInstall = fakeBunAdd;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "1.3.0"), fix, finish]);
    const before = () => workerRequests().length;
    const { job, seen } = await runToEnd(id);
    expect(job.state).toBe("ready_for_sign_off");
    expect([...seen].some((s) => s.endsWith("/package"))).toBe(false);
    expect(kinds(job)).not.toContain("package_requested");
    expect(job.package_requests.length).toBe(1);
    expect(job.package_requests[0]).toMatchObject({ n: 1, task: 0, registry: "npm", package: "left-pad", version: "1.3.0", decision: { kind: "auto_allowed" } });
    expect(job.package_requests[0].install).toEqual({ command: "bun add --exact left-pad@1.3.0", exit_status: 0, output: "installed left-pad@1.3.0", timed_out: false });
    const ev = job.events.find((e: any) => e.kind === "package_auto_allowed");
    expect(ev.detail).toBe("npm left-pad@1.3.0");
    expect(installs).toEqual([{ cwd: job.worktree.path, argv: ["bun", "add", "--exact", "left-pad@1.3.0"], timeoutMs: 1234 }]);
    expect(job.checks.some((c: any) => c.check === "package_install" && c.task === 0 && c.exit_status === 0)).toBe(true);
    expect(lastUser(workerRequests()[1])).toContain("left-pad@1.3.0; install exit 0:\ninstalled left-pad@1.3.0");
    expect(before()).toBeGreaterThan(1);
  }, 240000);

  it("AC2: an invalid request is refused as before, with no entry and no wait", async () => {
    installs.length = 0;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "^1.3.0"), addPackage("pypi", "left-pad", "1.3.0"), fix, finish]);
    const { job, seen } = await runToEnd(id);
    expect(job.package_requests).toEqual([]);
    expect(kinds(job)).not.toContain("package_auto_allowed");
    expect([...seen].some((s) => s.endsWith("/package"))).toBe(false);
    expect(lastUser(workerRequests()[1])).toContain("exact version");
    expect(lastUser(workerRequests()[2])).toContain('the registry must be "npm"');
    expect(installs.length).toBe(0);
  }, 240000);

  it("AC2: an auto-allowed install that fails is reported to the model like a failed allowed install", async () => {
    installs.length = 0;
    onInstall = () => ({ exit_status: 1, output: "boom: no such package", timed_out: false });
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "1.3.0"), fix, finish]);
    const { job } = await runToEnd(id);
    expect(job.package_requests[0].decision.kind).toBe("auto_allowed");
    expect(job.package_requests[0].install.exit_status).toBe(1);
    expect(lastUser(workerRequests()[1])).toContain("left-pad@1.3.0; install exit 1:\nboom: no such package");
    const call = job.model_calls.filter((c: any) => c.step === "worker")[1];
    expect(call.outcome).not.toBe("invalid");
    onInstall = fakeBunAdd;
  }, 240000);

  it("AC1 (FR206): an auto-allowed installed package counts as already installed", async () => {
    installs.length = 0;
    onInstall = fakeBunAdd;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "1.3.0"), addPackage("npm", "left-pad", "1.3.0"), fix, finish]);
    const { job } = await runToEnd(id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.package_requests.length).toBe(1);
    expect(lastUser(workerRequests()[2])).toContain("left-pad@1.3.0 is already installed");
    expect(installs.filter((i) => i.argv.includes("left-pad@1.3.0")).length).toBe(1);
  }, 240000);
});

/** FR206 (2): the same fresh-conversation-retry scenario as jobsPackagesRestore.test.ts (b), with no owner answer: the auto-allowed package comes back. */
describe("an auto-allowed package is restored after a reset (FR206 (2), FR255)", () => {
  const restoreInstalls: string[][] = [];
  const restoreRunner = async (cwd: string, argv: string[]) => {
    restoreInstalls.push(argv);
    const spec = argv[argv.length - 1];
    const at = spec.lastIndexOf("@");
    const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
    pkg.dependencies = { ...(pkg.dependencies ?? {}), [spec.slice(0, at)]: spec.slice(at + 1) };
    writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
    return { exit_status: 0, output: `installed ${spec}`, timed_out: false };
  };
  const server2 = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-restore"), worktreesDir: join(base, "wt-restore"), taskLimits: { clock: () => 0, taskTurnCap: 4, taskWallMs: 600_000, redGreen: true, installRunner: restoreRunner } },
  });
  afterAll(() => server2.stop(true));
  const api2 = apiOf(() => server2.port);

  it("after the fresh-conversation retry the auto-allowed package is installed again, with the prompt line", async () => {
    const NEW_TEST = "src/shout.test.ts";
    const failingTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
    const plan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], test_file: NEW_TEST, unit_test_command: `bun test ${NEW_TEST}`, scenarios: ["Shout at Ann"] }] });
    replies.length = 0;
    requests.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await api2.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval", api2.get);
    let packageJsonAtMark = "";
    let markedRequest: any = null;
    replies.push(goodSteps, plan, addPackage("npm", "left-pad", "1.3.0"), finish, finish, finish, finish, () => {
      const dir = join(base, "wt-restore");
      packageJsonAtMark = readFileSync(join(dir, readdirSync(dir)[0], "package.json"), "utf-8");
      markedRequest = requests[requests.length - 1];
      return JSON.stringify({ action: "edit", path: NEW_TEST, content: failingTest });
    });
    requests.length = 0;
    expect((await api2.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const done = await waitUntil(job.id, (j) => markedRequest !== null || j.state === "stuck" || j.state === "ready_for_sign_off", "the marked request", api2.get);
    await api2.post(`/v1/jobs/${job.id}/stop`);
    const stopped = await waitUntil(job.id, (j) => j.state !== "running" && j.state !== "queued", "the job to stop", api2.get);
    expect(markedRequest).not.toBeNull();
    expect(done.package_requests[0].decision.kind).toBe("auto_allowed");
    expect(kinds(stopped)).toContain("task_retry_fresh");
    expect(JSON.parse(packageJsonAtMark).dependencies["left-pad"]).toBe("1.3.0");
    expect(restoreInstalls.filter((a) => a.includes("left-pad@1.3.0")).length).toBe(2);
    expect(stopped.events.filter((e: any) => e.kind === "packages_restored").length).toBe(1);
    expect(markedRequest.messages[1].content).toContain("Already installed for this job: left-pad@1.3.0. Do not ask for them again.");
  }, 240000);
});
