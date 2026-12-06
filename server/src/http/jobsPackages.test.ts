import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR70 / AC47 / M44b-AC1: a worker may ask to add a dependency. The job waits for the owner; allow runs
 * the install (a fake runner here, so nothing touches the network) in the worktree and the same task
 * carries on with the result; refuse tells the model, which carries on without it. A job waiting for a
 * package holds the queue, and a restart turns it into "interrupted" with the request unanswered (FR75).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-packages-"));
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
  jobs: { scenarioReview: false, stepDefinitionReview: false, pausePackageRequestsForTests: true, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 1000, clock: () => clockMs, installRunner, installTimeoutMs: 1234 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const apiOf = (port: () => number | undefined) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${port()}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: (path: string) => fetch(`http://127.0.0.1:${port()}${path}`, { headers: auth }),
});
const { post, get } = apiOf(() => server.port);

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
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

describe("package requests (FR70, M44b-AC1)", () => {
  it("setup: a ready TypeScript project and a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 240000);

  it("add_package makes the job wait for you with the request shown; the queue holds; allow installs, resumes and commits the manifest", async () => {
    installs.length = 0;
    onInstall = fakeBunAdd;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "1.3.0"), fix, finish]);
    const waiting = await waitingForPackage(id);
    const pending = waiting.package_requests.at(-1);
    expect(pending).toMatchObject({ n: 1, task: 0, registry: "npm", package: "left-pad", version: "1.3.0", reason: "it pads strings", decision: null, install: null });
    expect(kinds(waiting)).toContain("package_requested");
    expect(installs.length).toBe(0);

    // A second approved job stays queued while the first waits for a package answer.
    // the paused job makes no model calls, so the second job's replies go first
    replies.unshift(JSON.stringify({ questions: [] }), shout);
    const second = (await (await post("/v1/jobs", { project: "demo", request: "another" })).json()) as any;
    await waitUntil(second.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    expect((await post(`/v1/jobs/${second.id}/approve`)).status).toBe(200);
    await Bun.sleep(200);
    expect(((await (await get(`/v1/jobs/${second.id}`)).json()) as any).state).toBe("queued");
    expect((await post(`/v1/jobs/${second.id}/cancel`)).status).toBe(200);

    const before = workerRequests().length;
    const allowed = await post(`/v1/jobs/${id}/package/allow`);
    expect(allowed.status).toBe(200);
    const answered = (await allowed.json()) as any;
    expect(answered.state).toBe("running");
    expect(answered.waiting_for).toBeNull();
    expect(answered.package_requests.at(-1).decision.kind).toBe("allow");

    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs).toEqual([{ cwd: job.worktree.path, argv: ["bun", "add", "--exact", "left-pad@1.3.0"], timeoutMs: 1234 }]);
    const request = job.package_requests[0];
    expect(request.install).toEqual({ command: "bun add --exact left-pad@1.3.0", exit_status: 0, output: "installed left-pad@1.3.0", timed_out: false });
    expect(kinds(job)).toContain("package_allowed");
    expect(job.checks.some((c: any) => c.check === "package_install" && c.task === 0 && c.exit_status === 0)).toBe(true);
    expect(lastUser(workerRequests()[before])).toContain("The owner allowed left-pad@1.3.0; install exit 0:\ninstalled left-pad@1.3.0");
    expect(taskCommitFiles(job.worktree.path)).toEqual(["bun.lock", "package.json", "src/greet.ts"]);
    // the decision is on the request; sign-off decisions are untouched
    expect(job.decisions).toEqual([]);
  }, 240000);

  it("a Python project's pypi request, allowed, runs uv add with an exact version", async () => {
    installs.length = 0;
    onInstall = () => ({ exit_status: 1, output: "no network", timed_out: false });
    const id = await approved("pydemo", pyProposal, pySteps, [pyPlan, addPackage("pypi", "requests", "2.32.3")]);
    await waitingForPackage(id);
    const before = workerRequests().length;
    expect((await post(`/v1/jobs/${id}/package/allow`)).status).toBe(200);
    // unscripted turns are "{}" (no action), so the task ends stuck by the loop guard
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(installs.map((i) => i.argv)).toEqual([["uv", "add", "requests==2.32.3"]]);
    expect(installs[0].cwd).toBe(job.worktree.path);
    expect(job.package_requests[0].install.exit_status).toBe(1);
    expect(lastUser(workerRequests()[before])).toContain("The owner allowed requests@2.32.3; install exit 1:\nno network");
  }, 240000);

  it("refuse tells the model, no install runs, and the task finishes without manifest changes; a restart meanwhile interrupts a copy of the job", async () => {
    installs.length = 0;
    onInstall = fakeBunAdd;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "1.3.0"), fix, finish]);
    await waitingForPackage(id);

    // FR75: a copy of this record under a new server: waiting for a package → interrupted, request unanswered; waiting for answers → unchanged.
    const restartDir = join(base, "jobs-restart");
    mkdirSync(restartDir, { recursive: true });
    const record = JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));
    writeFileSync(join(restartDir, `${id}.json`), JSON.stringify(record));
    const answersId = "00000000-0000-0000-0000-00000000a115";
    writeFileSync(join(restartDir, `${answersId}.json`), JSON.stringify({ ...record, id: answersId, waiting_for: "answers", package_requests: [], worktree: null }));
    const restarted = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, pausePackageRequestsForTests: true, jobsDir: restartDir, worktreesDir: join(base, "wt-restart") } });
    try {
      const r = apiOf(() => restarted.port);
      const interrupted = (await (await r.get(`/v1/jobs/${id}`)).json()) as any;
      expect(interrupted.state).toBe("interrupted");
      expect(interrupted.waiting_for).toBeNull();
      expect(interrupted.package_requests.at(-1).decision.kind).toBe("unanswered");
      expect(interrupted.events.at(-1).kind).toBe("interrupted");
      expect(interrupted.events.at(-1).detail).toContain("package");
      const untouched = (await (await r.get(`/v1/jobs/${answersId}`)).json()) as any;
      expect(untouched.state).toBe("waiting_for_you");
      expect(untouched.waiting_for).toBe("answers");
      expect((await r.post(`/v1/jobs/${id}/package/allow`)).status).toBe(409);
    } finally {
      restarted.stop(true);
    }

    // the owner answers a minute later; time spent waiting does not count against the task's 1 s wall-clock limit
    clockMs += 60_000;
    const before = workerRequests().length;
    const refused = await post(`/v1/jobs/${id}/package/refuse`);
    expect(refused.status).toBe(200);
    expect(((await refused.json()) as any).state).toBe("running");
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs.length).toBe(0);
    expect(job.package_requests[0].decision.kind).toBe("refuse");
    expect(job.package_requests[0].install).toBeNull();
    expect(kinds(job)).toContain("package_refused");
    expect(lastUser(workerRequests()[before])).toBe("The owner refused npm package left-pad@1.3.0. Continue the task without it.");
    expect(taskCommitFiles(job.worktree.path)).toEqual(["src/greet.ts"]);
  }, 240000);

  it("after a refusal the task can still fail: the job ends stuck with its branch and commits kept", async () => {
    installs.length = 0;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "1.3.0"), ...[2, 3, 4, 5, 6, 7, 8].map(read)]);
    await waitingForPackage(id);
    expect((await post(`/v1/jobs/${id}/package/refuse`)).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(job.events.at(-1).detail).toContain("within 8 turns");
    expect(workerRequests().length).toBe(8);
    expect(installs.length).toBe(0);
    expect(existsSync(job.worktree.path)).toBe(true);
    expect(gitOut(job.worktree.path, "branch", "--list", job.worktree.branch)).toContain(job.worktree.branch);
    expect(gitOut(job.worktree.path, "log", "--format=%s")).toContain("ken-code: checks frozen");
  }, 240000);

  it("an invalid request (a range version, the wrong registry) does not pause; the model is told why", async () => {
    installs.length = 0;
    const id = await approved("demo", shout, goodSteps, [goodPlan, addPackage("npm", "left-pad", "^1.3.0"), addPackage("pypi", "left-pad", "1.3.0"), addPackage("npm", "left-pad", "1.3.0", " "), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck" || j.state === "waiting_for_you", "an end state");
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.package_requests).toEqual([]);
    expect(kinds(job)).not.toContain("package_requested");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain("exact version");
    expect(lastUser(w[2])).toContain('the registry must be "npm"');
    expect(lastUser(w[3])).toContain("reason");
    const calls = job.model_calls.filter((c: any) => c.step === "worker");
    expect(calls.slice(0, 3).map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid"]);
  }, 240000);

  it("a manifest change in a task without an allowed install is still rejected by the file guard", async () => {
    let wt = "";
    const sneak = () => {
      const pkg = JSON.parse(readFileSync(join(wt, "package.json"), "utf-8"));
      pkg.dependencies = { "left-pad": "1.3.0" };
      writeFileSync(join(wt, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
      return finish;
    };
    const id = await approved("demo", shout, goodSteps, [goodPlan, fix, sneak, finish]);
    wt = join(worktreesDir, id);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(job.state).toBe("ready_for_sign_off");
    const guards = job.checks.filter((c: any) => c.check === "guard");
    expect(guards[0].exit_status).toBe(1);
    expect(guards[0].output).toContain("package.json was changed but is not one of this task's files");
    expect(taskCommitFiles(job.worktree.path)).toEqual(["src/greet.ts"]);
    expect(JSON.parse(readFileSync(join(wt, "package.json"), "utf-8")).dependencies).toBeUndefined();
  }, 240000);

  it("allow/refuse on a job not waiting for a package is 409 wrong_state; an unknown id is 404", async () => {
    const jobs = ((await (await get("/v1/jobs")).json()) as any).jobs;
    const done = jobs.find((j: any) => j.state === "ready_for_sign_off");
    for (const verb of ["allow", "refuse"]) {
      const r = await post(`/v1/jobs/${done.id}/package/${verb}`);
      expect(r.status).toBe(409);
      expect(((await r.json()) as any).error).toBe("wrong_state");
      expect((await post(`/v1/jobs/no-such-job/package/${verb}`)).status).toBe(404);
    }
  }, 240000);
});
