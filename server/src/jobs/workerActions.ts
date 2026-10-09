/**
 * The worker's read-only actions and path rules (FR68, component C16): read a range, search, and run
 * one of the task's checks. Every path is relative to the job worktree; nothing here writes.
 */

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "fs";
import { isAbsolute, join, relative, resolve, sep } from "path";
import type { ProjectCommands } from "./projects";
import type { PlannedTask } from "./taskPlan";
import { CHECK_TIMEOUT_MS, planChecks, run } from "./taskChecks";
import { trimFailureOutput } from "./trimOutput";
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
  if (outside(full)) return { error: `Rejected: "${path}" is outside the project folder.` };
  if (existsSync(full)) {
    const real = realpathSync(full);
    const realRoot = realpathSync(root);
    if (real !== realRoot && !real.startsWith(realRoot + sep)) return { error: `Rejected: "${path}" is outside the project folder.` };
  }
  return { full };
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
  let note = "";
  if (end - start + 1 > MAX_READ_LINES) {
    end = start + MAX_READ_LINES - 1;
    note = `\n(Stopped at ${MAX_READ_LINES} lines; ask for the next range to read more.)`;
  }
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

/** Run exactly one of the task's four checks in the worktree; information only, nothing is recorded or committed. */
export async function runCheckAction(
  worktree: string,
  commands: ProjectCommands,
  task: PlannedTask,
  name: string,
  timeoutMs: number = CHECK_TIMEOUT_MS
): Promise<{ ok: boolean; text: string }> {
  const planned = planChecks(commands, task).find((c) => c.check === name);
  if (!planned) return { ok: false, text: `Rejected: this task has no "${name}" check.` };
  const command = planned.argv.join(" ");
  if (planned.argv.length === 0) return { ok: false, text: `Rejected: the ${name} command is empty.` };
  const r = await run(planned.argv, worktree, timeoutMs);
  if (r.timedOut) return { ok: true, text: `The ${name} check (${command}) did not finish within ${timeoutMs} ms and was stopped.` };
  const output = r.code === 0 ? "" : trimFailureOutput(r.output, task.files);
  return { ok: true, text: `The ${name} check (${command}) exited ${r.code}.${output ? `\n${output}` : ""}` };
}

/** The lint and typecheck commands for one edited file: the project's own, else the language default (FR68). */
export type FileCommands = { lint_file: string; typecheck_file: string };

/**
 * Lint then typecheck one edited file in the worktree. A check fails when it exits non-zero and either
 * its command named the file (`{file}`) or some output line mentions the file's path, so a project-wide
 * typecheck only fails the edit for diagnostics in this file. Returns the text appended to the edit's feedback.
 */
export async function runFileChecks(worktree: string, commands: FileCommands, path: string, timeoutMs: number = CHECK_TIMEOUT_MS): Promise<string> {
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
      lines.push(`The ${name} check of ${path} failed (${command}, exit ${r.code}). The edit stays applied; fix it.\n${trimFailureOutput(r.output, [path])}`);
    } else {
      lines.push(`The ${name} check of ${path} passed.`);
    }
  }
  return lines.join("\n");
}
