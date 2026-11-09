import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzf-AC2 (FR176 (1), AC175 (a)-(c), (e)): when a task changes the package list without its lockfile, the
 * job runs the frozen check and, if it fails, the sync commands in the job worktree, and commits the lockfile
 * with the task. A failed sync commits nothing. A scripts-only change and an owner-allowed install run no
 * lockfile command. Built on the fake model and fake install runner of jobsPackages.test.ts.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-lockfile-sync-"));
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

describe("commit-time lockfile sync (FR176 (1), M63zzzf-AC2)", () => {
  it("M63zzzf-AC2 setup: a ready TypeScript project and a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
    // The task's own checks run `uv run`, which would re-lock by itself and so hide the missing lockfile this file is about.
    const config = JSON.parse(readFileSync(configFile, "utf-8"));
    for (const project of config.projects) {
      if (project.name !== "pydemo") continue;
      project.commands = { ...project.commands, lint_file: "uv run --frozen ruff check {file}", typecheck_file: "uv run --frozen pyright {file}" };
      for (const key of Object.keys(project.commands)) project.commands[key] = String(project.commands[key]).replace(/^uv run (?!--frozen)/, "uv run --frozen ");
    }
    writeFileSync(configFile, JSON.stringify(config));
  }, 240000);

  it("M63zzzf-AC2 (a) a dependency added without bun.lock: the frozen check fails, bun install syncs, and bun.lock is committed with package.json", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return { exit_status: 1, output: "lockfile had changes, but lockfile is frozen", timed_out: false };
      if (argv.join(" ") === "bun install") {
        writeFileSync(join(cwd, "bun.lock"), `${readFileSync(join(cwd, "bun.lock"), "utf-8")}\n`);
        return { exit_status: 0, output: "synced", timed_out: false };
      }
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", addDependency), finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(taskCommitFiles(job.worktree.path)).toEqual(["bun.lock", "package.json", "src/greet.ts"]);
    expect(lockfileCalls().map((i) => i.argv)).toEqual([FROZEN, ["bun", "install"]]);
    expect(lockfileCalls().every((i) => i.cwd === job.worktree.path)).toBe(true);
    const recorded = job.checks.filter((c: any) => c.check === "lockfile_sync");
    expect(recorded.map((c: any) => [c.command, c.exit_status])).toEqual([[FROZEN.join(" "), 1], ["bun install", 0]]);
    expect(kinds(job)).toContain("task_committed");
  }, 240000);

  it("M63zzzf-AC2 (b) the sync fails: nothing is committed, a check_failed event is recorded and the worker sees the install output", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = (_cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return { exit_status: 1, output: "lockfile is frozen", timed_out: false };
      if (argv.join(" ") === "bun install") return { exit_status: 1, output: "error: registry unreachable (sync-broke)", timed_out: false };
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", addDependency), finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    expect(kinds(job)).not.toContain("task_committed");
    expect(taskCommitFiles(job.worktree.path)).toEqual([]);
    const failed = job.events.filter((e: any) => e.kind === "check_failed");
    expect(failed.some((e: any) => e.detail.includes("The package list changed without its lockfile"))).toBe(true);
    expect(job.checks.filter((c: any) => c.check === "lockfile_sync").map((c: any) => c.exit_status)).toEqual([1, 1]);
    // the worker's next turn in the same attempt shows the failed command and its output
    const shown = workerRequests().map(lastUser).find((text) => text.includes("sync-broke"));
    expect(shown).toContain("The package list changed without its lockfile");
    expect(shown).toContain("bun install");
    // the check_failed event carries the install output too
    expect(failed.some((e: any) => e.detail.includes("sync-broke") && !e.detail.includes("\n"))).toBe(true);
  }, 240000);

  it("M63zzzf-AC2 (c) a scripts-only package.json change and an owner-allowed install run no lockfile command", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = () => ({ exit_status: 0, output: "ok", timed_out: false });
    const scripts = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", addScript), finish]);
    wt = join(worktreesDir, scripts);
    const scriptsJob = await endState(scripts);
    expect(scriptsJob.state).toBe("ready_for_sign_off");
    expect(taskCommitFiles(scriptsJob.worktree.path)).toEqual(["package.json", "src/greet.ts"]);
    expect(lockfileCalls()).toEqual([]);
    expect(scriptsJob.checks.filter((c: any) => c.check === "lockfile_sync")).toEqual([]);

    installs.length = 0;
    onInstall = (cwd) => {
      writeFileSync(join(cwd, "package.json"), addDependency(readFileSync(join(cwd, "package.json"), "utf-8")));
      writeFileSync(join(cwd, "bun.lock"), `${readFileSync(join(cwd, "bun.lock"), "utf-8")}\n`);
      return { exit_status: 0, output: "installed left-pad@1.3.0", timed_out: false };
    };
    const allowedId = await approved("demo", shout, goodSteps, [tsPlan, addPackage("npm", "left-pad", "1.3.0"), fix, finish]);
    await waitUntil(allowedId, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");
    expect((await post(`/v1/jobs/${allowedId}/package/allow`)).status).toBe(200);
    const allowedJob = await endState(allowedId);
    expect(allowedJob.state).toBe("ready_for_sign_off");
    expect(installs.map((i) => i.argv)).toEqual([["bun", "add", "--exact", "left-pad@1.3.0"]]);
    expect(allowedJob.checks.filter((c: any) => c.check === "lockfile_sync")).toEqual([]);
    expect(taskCommitFiles(allowedJob.worktree.path)).toEqual(["bun.lock", "package.json", "src/greet.ts"]);
  }, 240000);

  it("M63zzzf-AC2 (d) Python: a dependency added without uv.lock runs uv lock --check, uv lock, uv sync and commits uv.lock", async () => {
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
    const id = await approved("pydemo", pyProposal, pySteps, [pyPlan, fixPy, editWorktreeFile(() => wt, "pyproject.toml", addPyDependency), finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    expect(JSON.stringify([job.state, job.events.slice(-3), job.checks.slice(-3)])).toContain("ready_for_sign_off");
    expect(lockfileCalls().map((i) => i.argv)).toEqual([["uv", "lock", "--check"], ["uv", "lock"], ["uv", "sync"]]);
    expect(taskCommitFiles(job.worktree.path)).toEqual(["pyproject.toml", "src/kit/greet.py", "uv.lock"]);
  }, 240000);
});

describe("end-of-job lockfile backstop (FR176 (2), M63zzzf-AC3)", () => {
  // The frozen check passes during the task (so package.json is committed without bun.lock), then the end-of-job run answers `atEnd`.
  const staleBranch = async (atEnd: InstallResult) => {
    installs.length = 0;
    let wt = "";
    let frozenCalls = 0;
    onInstall = (_cwd, argv) => {
      if (argv.join(" ") === FROZEN.join(" ")) return ++frozenCalls === 1 ? { exit_status: 0, output: "ok", timed_out: false } : atEnd;
      return { exit_status: 0, output: "ok", timed_out: false };
    };
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", addDependency), finish]);
    wt = join(worktreesDir, id);
    return endState(id);
  };

  it("M63zzzf-AC3 (1) a stale lockfile at the end makes the job stuck with the install output", async () => {
    const job = await staleBranch({ exit_status: 1, output: "lockfile is frozen (end-broke)", timed_out: false });
    expect(job.state).toBe("stuck");
    expect(kinds(job)).not.toContain("ready_for_sign_off");
    expect(JSON.stringify(job.events)).toContain("end-broke");
    expect(JSON.stringify(job.events)).toContain("package.json");
    const recorded = job.checks.filter((c: any) => c.check === "lockfile_sync");
    expect(recorded.length).toBe(2);
    expect(recorded[1].task).toBeNull();
    expect(recorded[1].exit_status).toBe(1);
    expect(recorded[1].output).toContain("end-broke");
  }, 240000);

  it("M63zzzf-AC3 (2) the end-of-job frozen check passing lets the job reach ready_for_sign_off", async () => {
    const job = await staleBranch({ exit_status: 0, output: "ok", timed_out: false });
    expect(job.state).toBe("ready_for_sign_off");
    const recorded = job.checks.filter((c: any) => c.check === "lockfile_sync");
    expect(recorded.map((c: any) => [c.task, c.exit_status])).toEqual([[0, 0], [null, 0]]);
  }, 240000);

  it("M63zzzf-AC3 (3) a scripts-only change runs no lockfile command at the end", async () => {
    installs.length = 0;
    let wt = "";
    onInstall = () => ({ exit_status: 0, output: "ok", timed_out: false });
    const id = await approved("demo", shout, goodSteps, [tsPlan, fix, editWorktreeFile(() => wt, "package.json", addScript), finish]);
    wt = join(worktreesDir, id);
    const job = await endState(id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(lockfileCalls()).toEqual([]);
  }, 240000);
});
