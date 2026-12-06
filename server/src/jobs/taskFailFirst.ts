/**
 * The fail-first proof for new unit tests (FR67, component C16). When a task adds a new test file,
 * the task's unit tests are run once with the new test present but every other changed file put
 * back to its state at the branch's last commit (removed if it is new). A new test that passes
 * there proves nothing and the task is rejected. The worker's files are always put back exactly.
 * The planner wrote the unit test command, so it must pass the allow-list (FR70) or it is not run.
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import type { AllowListLanguage } from "./allowList";
import type { ProjectCommands } from "./projects";
import { CHECK_TIMEOUT_MS, REFUSED_EXIT_STATUS, run, unitTestArgv } from "./taskChecks";
import { isTestFile, isTracked } from "./taskGuards";
import { failureOutputForModel } from "./trimOutput";
import { checkCommandInWorktree } from "./workerActions";

/** Changed paths that are new (untracked at the last commit) test files still present on disk. */
export async function newTestFiles(worktree: string, changed: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const p of changed) {
    if (isTestFile(p) && existsSync(join(worktree, p)) && !(await isTracked(worktree, p))) found.push(p);
  }
  return found;
}

/** The file's bytes at HEAD, or null when HEAD has no such file. */
async function headContent(worktree: string, path: string): Promise<Buffer | null> {
  const proc = Bun.spawn(["git", "show", `HEAD:${path}`], { cwd: worktree, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [bytes, code] = await Promise.all([new Response(proc.stdout).arrayBuffer(), proc.exited]);
  return code === 0 ? Buffer.from(bytes) : null;
}

/**
 * Runs `body` with every path in `others` put back to HEAD (removed if HEAD lacks it), then always
 * restores the worker's bytes (or absence) for each of them.
 */
export async function withHeadState<T>(worktree: string, others: string[], body: () => Promise<T>): Promise<T> {
  const saved = new Map<string, Buffer | null>();
  for (const p of others) saved.set(p, existsSync(join(worktree, p)) ? readFileSync(join(worktree, p)) : null);
  try {
    for (const p of others) {
      const full = join(worktree, p);
      const head = await headContent(worktree, p);
      if (head === null) rmSync(full, { force: true });
      else {
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, head);
      }
    }
    return await body();
  } finally {
    for (const [p, bytes] of saved) {
      const full = join(worktree, p);
      if (bytes === null) rmSync(full, { force: true });
      else {
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, bytes);
      }
    }
  }
}

export interface FailFirstResult {
  newTests: string[];
  /** Set only when a run happened. */
  command?: string;
  exitStatus?: number;
  /** True when the new test did not fail before the change (the task must be rejected). */
  rejected: boolean;
  output: string;
}

export async function runFailFirst(input: {
  worktree: string;
  changed: string[];
  unitTestCommand: string;
  taskFiles: string[];
  /** The project's FR63 commands and language, for the allow-list check of `unitTestCommand`. */
  commands: ProjectCommands;
  language: AllowListLanguage;
  timeoutMs?: number;
}): Promise<FailFirstResult> {
  const newTests = await newTestFiles(input.worktree, input.changed);
  if (newTests.length === 0) return { newTests, rejected: false, output: "" };
  const argv = unitTestArgv(input.unitTestCommand, input.commands);
  const command = argv.join(" ");
  const allowed = argv.length === 0 ? ({ ok: true } as const) : checkCommandInWorktree(input.worktree, argv, input.commands, input.language);
  if (!allowed.ok) {
    return { newTests, command, exitStatus: REFUSED_EXIT_STATUS, rejected: true, output: `The fail-first run of ${newTests.join(", ")} could not run. ${allowed.reason}` };
  }
  const others = input.changed.filter((p) => !newTests.includes(p));
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  const r = argv.length === 0
    ? { code: 127, output: "The unit test command is empty.", timedOut: false }
    : await withHeadState(input.worktree, others, () => run(argv, input.worktree, timeoutMs));
  const list = newTests.join(", ");
  if (r.timedOut) {
    return { newTests, command, exitStatus: 1, rejected: true, output: `The fail-first run of ${list} did not finish within ${timeoutMs} ms, so it could not be shown to fail before the change.` };
  }
  if (r.code === 0) {
    return {
      newTests,
      command,
      exitStatus: 0,
      rejected: true,
      output: `The new test ${list} passed before the change (${command}, exit 0), so it proves nothing. A new test must fail without the task's change. Make it assert the new behaviour.`,
    };
  }
  return { newTests, command, exitStatus: r.code, rejected: false, output: failureOutputForModel(r.output, input.taskFiles) };
}
