/**
 * The worker's read-only actions and path rules (FR68, component C16): read a range, search, and run
 * one of the task's checks or an allow-listed command (FR70). Every path is relative to the job worktree; nothing here writes.
 */

import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from "fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "path";
import { type AllowListLanguage, checkCommand, commandArguments, pathCandidates } from "./allowList";
import type { ProjectCommands } from "./projects";
import type { PlannedTask } from "./taskPlan";
import { CHECK_TIMEOUT_MS, planChecks, run } from "./taskChecks";
import { filterRedTypecheck, type RedEditHandled } from "./redEditCheck";
import { failureOutputForModel } from "./trimOutput";
import type { WorkerAction } from "./workerTurn";

export const MAX_READ_LINES = 400;
export const MAX_SEARCH_MATCHES = 100;
const MAX_SEARCH_FILE_BYTES = 1_000_000;
const SKIPPED_DIRS = new Set([".git", "node_modules"]);

/** Resolve a worker-named path inside the worktree; `error` is the reason sent back when it is not allowed. */
export function resolveInside(worktree: string, path: string): { full: string } | { error: string } {
  if (path === "" || isAbsolute(path)) return { error: `Rejected: "${path}" must be a path relative to the project folder.` };
  const root = resolve(worktree);
  const full = resolve(root, path);
  const outside = (p: string) => p !== root && !p.startsWith(root + sep);
  const refused = { error: `Rejected: "${path}" is outside the project folder.` };
  if (outside(full)) return refused;
  // Follow every symlink on the way, including a dangling one and the existing ancestor of a new file,
  // so neither a read nor a write can land outside through a link (M44a).
  const realRoot = realpathSync(root);
  const real = realTarget(full);
  if (real === null || (real !== realRoot && !real.startsWith(realRoot + sep))) return refused;
  return { full };
}

const MAX_LINK_HOPS = 40;

/**
 * Where `p` really is once every symlink is followed: the realpath of its nearest existing ancestor
 * with the rest appended, following dangling links by their text. `null` when links loop.
 */
function realTarget(p: string, hops = 0): string | null {
  if (hops > MAX_LINK_HOPS) return null;
  let st;
  try {
    st = lstatSync(p);
  } catch {
    const parent = dirname(p);
    if (parent === p) return p;
    const realParent = realTarget(parent, hops);
    return realParent === null ? null : join(realParent, basename(p));
  }
  if (!st.isSymbolicLink()) return realpathSync(p);
  try {
    return realpathSync(p);
  } catch {
    // Dangling (or looping) link: resolve its text against the real parent, not the lexical one,
    // which may itself pass through a directory symlink (M44a review cycle 1, Finding 1).
    const realParent = realTarget(dirname(p), hops);
    if (realParent === null) return null;
    return realTarget(resolve(realParent, readlinkSync(p)), hops + 1);
  }
}

/**
 * The allow-list check for a command taken from model text (the worker's free-form run and the planner's
 * `unit_test_command`): `checkCommand`, then every path candidate of every argument word after the
 * matched command must resolve inside the worktree, following symlinks (FR63, M44a review cycle 2,
 * Finding 1). Non-path words such as `-t name` resolve inside and pass.
 */
export function checkCommandInWorktree(worktree: string, argv: string[], commands: ProjectCommands, language: AllowListLanguage): { ok: true } | { ok: false; reason: string } {
  const allowed = checkCommand(argv, commands, language);
  if (!allowed.ok) return allowed;
  const outside = (commandArguments(argv, commands, language) ?? []).find((word) => pathCandidates(word).some((c) => "error" in resolveInside(worktree, c)));
  if (outside === undefined) return allowed;
  return {
    ok: false,
    reason: `Refused: "${argv.join(" ")}" was not run. The argument "${outside}" reaches outside the worktree through a symlink; use a path whose real location is inside the worktree instead.`,
  };
}

/** Like `resolveInside`, but the path must already exist. */
export function resolveExisting(worktree: string, path: string): { full: string } | { error: string } {
  const r = resolveInside(worktree, path);
  if ("error" in r) return r;
  if (!existsSync(r.full)) return { error: `Rejected: "${path}" does not exist.` };
  return r;
}

export function readRange(worktree: string, action: Extract<WorkerAction, { action: "read" }>): { ok: boolean; text: string } {
  const r = resolveExisting(worktree, action.path);
  if ("error" in r) return { ok: false, text: r.error };
  if (!statSync(r.full).isFile()) return { ok: false, text: `Rejected: "${action.path}" is not a file.` };
  const lines = readFileSync(r.full, "utf-8").split("\n");
  const total = lines.length;
  const start = Math.max(1, Math.min(action.start_line, total));
  let end = Math.max(start, Math.min(action.end_line, total));
  if (end - start + 1 > MAX_READ_LINES) end = start + MAX_READ_LINES - 1;
  // FR175: any read that stops before the file end says where it stopped (explicit or defaulted).
  const note = end < total ? `\n(Stopped at line ${end} of ${total}; ask for the next range to read more.)` : "";
  const body = lines.slice(start - 1, end).map((l, i) => `${start + i}: ${l}`).join("\n");
  return { ok: true, text: `${action.path} lines ${start}-${end} of ${total}:\n${body}${note}` };
}

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIPPED_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

export function searchFiles(worktree: string, action: Extract<WorkerAction, { action: "search" }>): { ok: boolean; text: string } {
  if (action.query === "") return { ok: false, text: "Rejected: the search query is empty." };
  let start = resolve(worktree);
  if (action.path !== undefined) {
    const r = resolveExisting(worktree, action.path);
    if ("error" in r) return { ok: false, text: r.error };
    start = r.full;
  }
  const files = statSync(start).isFile() ? [start] : walk(start);
  const out: string[] = [];
  let capped = false;
  scan: for (const file of files) {
    if (statSync(file).size > MAX_SEARCH_FILE_BYTES) continue;
    const lines = readFileSync(file, "utf-8").split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].includes(action.query)) continue;
      if (out.length >= MAX_SEARCH_MATCHES) {
        capped = true;
        break scan;
      }
      out.push(`${relative(resolve(worktree), file)}:${i + 1}: ${lines[i].slice(0, 300)}`);
    }
  }
  if (out.length === 0) return { ok: true, text: `No matches for "${action.query}".` };
  return { ok: true, text: out.join("\n") + (capped ? `\n(Stopped at ${MAX_SEARCH_MATCHES} matches; narrow the search to see more.)` : "") };
}

/** A worker-requested command that ran (FR69): what the job record keeps as a "worker_command" check. */
export interface WorkerCommandRun {
  command: string;
  exit_status: number;
  /** Trimmed output; says so when the command was stopped at its time limit. */
  output: string;
}

/** What a check action sends back: `failed` when it ran and exited non-zero or was stopped; `ran` when it ran at all. */
export type CheckActionResult = { ok: boolean; text: string; failed: boolean; ran?: WorkerCommandRun };

/** Run an allow-listed argv in the worktree with its time limit; `label` names it in the text sent back. */
async function runAllowed(worktree: string, argv: string[], label: string, taskFiles: string[], timeoutMs: number, showPassOutput: boolean): Promise<CheckActionResult> {
  const command = argv.join(" ");
  const r = await run(argv, worktree, timeoutMs);
  if (r.timedOut) {
    const stopped = `did not finish within ${timeoutMs} ms and was stopped.`;
    const partial = r.output.trim() === "" ? "" : failureOutputForModel(r.output, taskFiles);
    return { ok: true, failed: true, text: `${label} (${command}) ${stopped}`, ran: { command, exit_status: r.code, output: partial ? `${stopped}\n${partial}` : stopped } };
  }
  const output = r.output.trim() === "" ? "" : failureOutputForModel(r.output, taskFiles);
  const shown = r.code !== 0 || showPassOutput ? output : "";
  return { ok: true, failed: r.code !== 0, text: `${label} (${command}) exited ${r.code}.${shown ? `\n${shown}` : ""}`, ran: { command, exit_status: r.code, output } };
}

/**
 * Run exactly one of the task's four checks in the worktree. Only the unit command, written by the
 * planner, must pass the allow-list (FR70), as in `runTaskChecks`; the lint, typecheck and scenarios
 * commands are the owner's FR63 commands from the project config and run as configured, even when
 * the first word is a script path. Nothing is committed; the caller records `ran`.
 */
export async function runCheckAction(
  worktree: string,
  commands: ProjectCommands,
  language: AllowListLanguage,
  task: PlannedTask,
  name: string,
  timeoutMs: number = CHECK_TIMEOUT_MS
): Promise<CheckActionResult> {
  const planned = planChecks(commands, task).find((c) => c.check === name);
  if (!planned) return { ok: false, failed: false, text: `Rejected: this task has no "${name}" check.` };
  if (planned.argv.length === 0) return { ok: false, failed: false, text: `Rejected: the ${name} command is empty.` };
  const allowed = planned.check === "unit" ? checkCommandInWorktree(worktree, planned.argv, commands, language) : ({ ok: true } as const);
  if (!allowed.ok) return { ok: false, failed: false, text: `Rejected: the ${name} check was not run. ${allowed.reason}` };
  return runAllowed(worktree, planned.argv, `The ${name} check`, task.files, timeoutMs, false);
}

/**
 * Run one command the worker named by its text (FR68 "run an allowed check"). It is split on spaces and
 * run without a shell, in the worktree, with a time limit, only when it is on the allow-list (FR70);
 * otherwise nothing is spawned and the reason is sent back.
 */
export async function runCommandAction(
  worktree: string,
  commands: ProjectCommands,
  language: AllowListLanguage,
  task: PlannedTask,
  text: string,
  timeoutMs: number = CHECK_TIMEOUT_MS
): Promise<CheckActionResult> {
  const argv = text.trim().split(/\s+/).filter((w) => w !== "");
  const allowed = checkCommandInWorktree(worktree, argv, commands, language);
  if (!allowed.ok) return { ok: false, failed: false, text: allowed.reason };
  return runAllowed(worktree, argv, "The command", task.files, timeoutMs, true);
}

/** The lint and typecheck commands for one edited file: the project's own, else the language default (FR68). */
export type FileCommands = { lint_file: string; typecheck_file: string };

/**
 * Lint then typecheck one edited file in the worktree. A check fails when it exits non-zero and either
 * its command named the file (`{file}`) or some output line mentions the file's path, so a project-wide
 * typecheck only fails the edit for diagnostics in this file. Returns the text appended to the edit's feedback.
 * FR213 (2): with `red` (the red stage's edit of the test file), typecheck lines the red check handles itself do not fail the edit.
 */
export async function runFileChecks(worktree: string, commands: FileCommands, path: string, timeoutMs: number = CHECK_TIMEOUT_MS, red?: RedEditHandled): Promise<string> {
  const lines: string[] = [];
  for (const [name, template] of [["lint", commands.lint_file], ["typecheck", commands.typecheck_file]] as const) {
    const named = template.includes("{file}");
    const argv = template.trim().split(/\s+/).filter((w) => w !== "").map((w) => w.split("{file}").join(path));
    if (argv.length === 0) continue;
    const command = argv.join(" ");
    const r = await run(argv, worktree, timeoutMs);
    if (r.timedOut) {
      lines.push(`The ${name} check of ${path} (${command}) did not finish within ${timeoutMs} ms and was stopped.`);
    } else if (r.code !== 0 && (named || r.output.split("\n").some((l) => l.includes(path)))) {
      const handled = name === "typecheck" && red !== undefined && red.testFile === path ? filterRedTypecheck(r.output, red) : null;
      if (handled !== null && handled.handledLine !== null) {
        if (handled.remaining.length === 0) {
          lines.push(handled.handledLine);
        } else {
          lines.push(`The ${name} check of ${path} failed (${command}, exit ${r.code}). The edit stays applied; fix it.\n${failureOutputForModel(handled.remaining.join("\n"), [path])}\n${handled.handledLine}`);
        }
        continue;
      }
      lines.push(`The ${name} check of ${path} failed (${command}, exit ${r.code}). The edit stays applied; fix it.\n${failureOutputForModel(r.output, [path])}`);
    } else {
      lines.push(`The ${name} check of ${path} passed.`);
    }
  }
  return lines.join("\n");
}
