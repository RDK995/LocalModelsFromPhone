import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzw-T1 (FR193 (1), AC192 (a)): a worker edit that changes the package list re-installs at once, before the unit check.
 * Setup copied from jobsLockfileSync.test.ts (fake model, fake install runner).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-dependency-edit-sync-"));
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
const installs: Array<{ cwd: string; argv: string[]; timeoutMs: number }> = [];
let onInstall: (cwd: string, argv: string[]) => InstallResult = () => ({ exit_status: 0, output: "installed", timed_out: false });
const installRunner = async (cwd: string, argv: string[], timeoutMs: number) => {
  installs.push({ cwd, argv, timeoutMs });
  return onInstall(cwd, argv);
};
const isLockfileCall = (argv: string[]) => argv.join(" ") === "bun install --frozen-lockfile" || argv.join(" ") === "bun install" || argv[0] === "uv";
const lockfileCalls = () => installs.filter((i) => isLockfileCall(i.argv));

let clockMs = 0;
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 1000, clock: () => clockMs, installRunner, installTimeoutMs: 1234 } },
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.model_calls.slice(-3), job.checks.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const endState = (id: string) => waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");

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
const tsPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts", "package.json"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const addPackage = (registry: string, pkg: string, version: string, reason = "it pads strings") =>
  JSON.stringify({ action: "add_package", registry, package: pkg, version, reason });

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
const pySteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]

from kit.greet import greet


@then('the greeting shouts "{expected}"')
def step_check(context: Any, expected: str) -> None:
    shout: Any = greet  # greet takes no loud flag until the task adds it
    try:
        result = shout(context.name, True)
    except TypeError:
        result = None
    assert result == expected
`,
    },
  ],
});
const pyPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/kit/greet.py", "pyproject.toml"], unit_test_command: "uv run --frozen pytest", scenarios: ["A scenario"] }] });
const GREET_PY = 'def greet(name: str, loud: bool = False) -> str:\n    if loud:\n        return f"HELLO, {name.upper()}!"\n    return f"Hello, {name}!"\n';
const fixPy = JSON.stringify({ action: "edit", path: "src/kit/greet.py", content: GREET_PY });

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
const taskCommitFiles = (cwd: string) => {
  const sha = gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
  return sha ? gitOut(cwd, "show", "--name-only", "--format=", sha).trim().split("\n").sort() : [];
};

/** A reply that edits a file in the job's worktree (read when the worker's turn comes). */
const editWorktreeFile = (wt: () => string, path: string, change: (text: string) => string) => () =>
  JSON.stringify({ action: "edit", path, content: change(readFileSync(join(wt(), path), "utf-8")) });
const addDependency = (text: string) => {
  const pkg = JSON.parse(text);
  pkg.dependencies = { ...(pkg.dependencies ?? {}), "left-pad": "1.3.0" };
  return `${JSON.stringify(pkg, null, 2)}\n`;
};
const addScript = (text: string) => {
  const pkg = JSON.parse(text);
  pkg.scripts = { ...(pkg.scripts ?? {}), hello: "echo hello" };
  return `${JSON.stringify(pkg, null, 2)}\n`;
};
const FROZEN = ["bun", "install", "--frozen-lockfile"];

const setupConfig = () => {
  writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
};
const unitPos = (job: any) => job.checks.findIndex((c: any) => c.check === "unit");
const syncPositions = (job: any) => job.checks.map((c: any, i: number) => (c.check === "lockfile_sync" ? i : -1)).filter((i: number) => i >= 0);
const bumpDependency = (text: string) => {
  const pkg = JSON.parse(text);
  pkg.dependencies = { ...(pkg.dependencies ?? {}), "react-dom": "19.0.0" };
  return `${JSON.stringify(pkg, null, 2)}\n`;
};
/** Replies with a unit check after the edit, so the position of the unit check in job.checks is known. */
const unitCheck = JSON.stringify({ action: "check", check: "unit" });

describe("re-install right after a dependency edit (FR193 (1), M63zzzw-T1)", () => {
  it("setup: a ready TypeScript project and a ready Python project", async () => {
    setupConfig();
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 240000);

  it("(a) a dependency edit records the lockfile_sync checks before the next unit check", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return { exit_status: 1, output: "lockfile had changes", timed_out: false };
      if (argv.join(" ") === "bun install") {
        writeFileSync(join(cwd, "bun.lock"), `${readFileSync(join(cwd, "bun.lock"), "utf-8")}\n`);
        return { exit_status: 0, output: "synced", timed_out: false };
      }
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", bumpDependency), unitCheck, finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    const syncs = syncPositions(job);
    expect(syncs.length).toBeGreaterThanOrEqual(2);
    expect(job.checks.filter((c: any) => c.check === "lockfile_sync").slice(0, 2).map((c: any) => c.command)).toEqual([FROZEN.join(" "), "bun install"]);
    const unit = unitPos(job);
    expect(unit).toBeGreaterThan(-1);
    expect(syncs[0]).toBeLessThan(unit);
    expect(syncs[1]).toBeLessThan(unit);
    // the worker is told the packages were re-installed
    expect(workerRequests().map(lastUser).some((t) => t.includes("package install"))).toBe(true);
    expect(taskCommitFiles(job.worktree.path)).toEqual(["bun.lock", "package.json", "src/greet.ts"]);
  }, 240000);

  it("(b) a failed sync reaches the worker as the result of that turn, marked as an error", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (_cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return { exit_status: 1, output: "lockfile is frozen", timed_out: false };
      if (argv.join(" ") === "bun install") return { exit_status: 1, output: "error: registry unreachable (edit-sync-broke)", timed_out: false };
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", bumpDependency), unitCheck, finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    const shown = workerRequests().map(lastUser).find((text) => text.includes("edit-sync-broke"));
    expect(shown).toContain("The package list changed without its lockfile");
    expect(shown).toContain("bun install");
    const unit = unitPos(job);
    expect(unit).toBeGreaterThan(-1);
    expect(syncPositions(job)[0]).toBeLessThan(unit);
    const edits = job.model_calls.filter((m: any) => m.step === "worker");
    expect(edits.length).toBeGreaterThan(2);
  }, 240000);

  it("(c) a scripts-only edit runs no lockfile command before the next unit check", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = () => ({ exit_status: 0, output: "ok", timed_out: false });
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", addScript), unitCheck, finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    const unit = unitPos(job);
    expect(unit).toBeGreaterThan(-1);
    expect(syncPositions(job).filter((p: number) => p < unit)).toEqual([]);
    expect(lockfileCalls()).toEqual([]);
  }, 240000);

  it("(e) a failed edit-time sync then finish: the two failing commands are not repeated at commit and nothing is committed", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (_cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return { exit_status: 1, output: "lockfile is frozen", timed_out: false };
      if (argv.join(" ") === "bun install") return { exit_status: 1, output: "error: registry unreachable (edit-then-finish)", timed_out: false };
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", bumpDependency), finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    const recorded = job.checks.filter((c: any) => c.check === "lockfile_sync");
    expect(recorded.map((c: any) => [c.command, c.exit_status])).toEqual([[FROZEN.join(" "), 1], ["bun install", 1]]);
    expect(lockfileCalls().map((i) => i.argv)).toEqual([FROZEN, ["bun", "install"]]);
    expect(kinds(job)).not.toContain("task_committed");
    expect(taskCommitFiles(job.worktree.path)).toEqual([]);
    const failed = job.events.filter((e: any) => e.kind === "check_failed");
    expect(failed.some((e: any) => e.detail.includes("The package list changed without its lockfile"))).toBe(true);
  }, 240000);

  it("(g) the failed edit-time sync is reused by one finish only: a later finish runs the sync again", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (_cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return { exit_status: 1, output: "lockfile is frozen", timed_out: false };
      if (argv.join(" ") === "bun install") return { exit_status: 1, output: "error: registry unreachable (reuse-once)", timed_out: false };
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", bumpDependency), finish, fix, finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    const recorded = job.checks.filter((c: any) => c.check === "lockfile_sync" && c.task === 0);
    // edit-time sync (2 commands); first finish reuses it (nothing new); second finish runs the sync again (2 more)
    expect(recorded.map((c: any) => c.command)).toEqual([FROZEN.join(" "), "bun install", FROZEN.join(" "), "bun install"]);
    expect(lockfileCalls().map((i) => i.argv)).toEqual([FROZEN, ["bun", "install"], FROZEN, ["bun", "install"]]);
  }, 240000);

  it("(f) a dependency edit whose lockfile is already in step says so instead of saying it re-installed", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = () => ({ exit_status: 0, output: "ok", timed_out: false });
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", bumpDependency), unitCheck, finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    // the task's own sync ran only the frozen check (the branch's pre-sign-off check, task null, is FR176 (2) and not counted)
    expect(job.checks.filter((c: any) => c.check === "lockfile_sync" && c.task === 0).map((c: any) => c.command)).toEqual([FROZEN.join(" ")]);
    const told = workerRequests().map(lastUser);
    expect(told.some((t) => t.includes("already in step"))).toBe(true);
    expect(told.some((t) => t.includes("ran the package install"))).toBe(false);
  }, 240000);

  it("(d) Python: a pyproject.toml dependency edit runs uv lock --check, uv lock, uv sync before the next unit check", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (cwd, argv) => {
      if (argv.join(" ") === "uv lock --check") return { exit_status: 1, output: "the lockfile needs to be updated", timed_out: false };
      if (argv.join(" ") === "uv lock") {
        writeFileSync(join(cwd, "uv.lock"), `${readFileSync(join(cwd, "uv.lock"), "utf-8")}\n`);
        return { exit_status: 0, output: "locked", timed_out: false };
      }
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const addPyDependency = (text: string) => text.replace("dependencies = []", 'dependencies = ["pytest==9.1.1"]');
    const id = await approved("pydemo", pyProposal, pySteps, [pyPlan, fixPy, editWorktreeFile(() => wt, "pyproject.toml", addPyDependency), unitCheck, finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    const syncs = job.checks.filter((c: any) => c.check === "lockfile_sync").map((c: any) => c.command);
    expect(syncs.slice(0, 3)).toEqual(["uv lock --check", "uv lock", "uv sync"]);
    const unit = unitPos(job);
    expect(unit).toBeGreaterThan(-1);
    expect(syncPositions(job)[2]).toBeLessThan(unit);
  }, 240000);
});
