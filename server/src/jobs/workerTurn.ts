/**
 * One worker turn (FR68, component C16): the schema the job model answers in, the check of its
 * reply, and applying an edit inside the task's own files: search/replace blocks go through M34's
 * forgiving applier; a new or short file, or one whose edits failed to apply twice, is rewritten whole.
 * Read, search, check and the per-file checks live in workerActions.ts.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname } from "path";
import { applySearchReplace } from "../edits/forgivingApplier";
import { SHORT_FILE_LINES } from "./jobModel";
import { pathKey, samePath } from "./projectPath";
import { MAX_READ_LINES, resolveInside } from "./workerActions";

export const CHECK_NAMES = ["lint", "typecheck", "unit", "scenarios"] as const;
export type WorkerAction =
  | { action: "read"; path: string; start_line: number; end_line: number }
  | { action: "search"; query: string; path?: string }
  | { action: "edit"; path: string; search: string; replace: string }
  | { action: "edit"; path: string; content: string }
  | { action: "check"; check: (typeof CHECK_NAMES)[number] }
  /** Run one command by its text; it runs only when it is on the allow-list (FR70). Still the "run an allowed check" action. */
  | { action: "check"; command: string }
  | { action: "finish"; summary: string }
  /** Ask the owner to add a dependency (FR70); the fields are checked by validatePackageRequest before the job pauses. */
  | { action: "add_package"; registry: string; package: string; version: string; reason: string };

export const WORKER_ACTION_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    action: { type: "string", enum: ["read", "search", "edit", "check", "finish", "add_package"] },
    path: { type: "string" },
    start_line: { type: "integer" },
    end_line: { type: "integer" },
    query: { type: "string" },
    search: { type: "string" },
    replace: { type: "string" },
    content: { type: "string" },
    check: { type: "string", enum: [...CHECK_NAMES] },
    command: { type: "string" },
    summary: { type: "string" },
    registry: { type: "string", enum: ["npm", "pypi"] },
    package: { type: "string" },
    version: { type: "string" },
    reason: { type: "string" },
  },
  required: ["action"],
};

const USAGE =
  'Use exactly one of {"action":"read","path","start_line","end_line"}, {"action":"search","query","path"?}, ' +
  '{"action":"edit","path","search","replace"}, {"action":"edit","path","content"}, {"action":"check","check":"lint"|"typecheck"|"unit"|"scenarios"}, ' +
  '{"action":"check","command"} (an allowed test, typecheck, lint or format command), ' +
  '{"action":"add_package","registry":"npm"|"pypi","package","version","reason"} or {"action":"finish","summary"}.';

export function parseWorkerAction(content: string): { action: WorkerAction } | { error: string } {
  let v: any;
  try {
    v = JSON.parse(content);
  } catch {
    return { error: "Your reply was not JSON. Reply with one JSON action." };
  }
  const str = (k: string) => typeof v?.[k] === "string";
  const int = (k: string) => Number.isInteger(v?.[k]);
  if (v === null || typeof v !== "object" || Array.isArray(v)) return { error: `Your reply was not a JSON object. ${USAGE}` };
  switch (v.action) {
    case "finish":
      if (str("summary")) return { action: { action: "finish", summary: v.summary } };
      break;
    case "edit":
      if (str("path") && str("content") && v.search === undefined && v.replace === undefined) return { action: { action: "edit", path: v.path, content: v.content } };
      if (str("path") && str("search") && str("replace") && v.content === undefined) return { action: { action: "edit", path: v.path, search: v.search, replace: v.replace } };
      break;
    case "read":
      // FR175: an absent line number defaults (start 1; end start + MAX_READ_LINES - 1); a present one must be an integer.
      if (str("path") && (v.start_line === undefined || int("start_line")) && (v.end_line === undefined || int("end_line"))) {
        const start_line: number = v.start_line ?? 1;
        return { action: { action: "read", path: v.path, start_line, end_line: v.end_line ?? start_line + MAX_READ_LINES - 1 } };
      }
      break;
    case "search":
      if (str("query") && (v.path === undefined || str("path"))) {
        return { action: v.path === undefined ? { action: "search", query: v.query } : { action: "search", query: v.query, path: v.path } };
      }
      break;
    case "check":
      if ((CHECK_NAMES as readonly string[]).includes(v.check) && v.command === undefined) return { action: { action: "check", check: v.check } };
      if (str("command") && v.check === undefined) return { action: { action: "check", command: v.command } };
      break;
    case "add_package":
      if (str("registry") && str("package") && str("version") && str("reason")) {
        return { action: { action: "add_package", registry: v.registry, package: v.package, version: v.version, reason: v.reason } };
      }
      break;
    default:
      return { error: `Your reply used an unknown action ${JSON.stringify(v.action)}. ${USAGE}` };
  }
  return { error: `Your "${v.action}" action was missing a field or had a field of the wrong type. ${USAGE}` };
}

/** How many applied edits to one file may fail before its next edit must be a whole-file rewrite. */
export const FAILED_APPLIES_BEFORE_REWRITE = 2;
const MAX_REJECTION_CONTENT_CHARS = 12000;

export const lineCount = (text: string): number => (text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0));

/** True when the next edit to this file must be the whole new file text (FR68). */
export function isWholeFileMode(worktree: string, path: string, failedApplies: number): boolean {
  const r = resolveInside(worktree, path);
  if ("error" in r || !existsSync(r.full)) return true;
  return failedApplies >= FAILED_APPLIES_BEFORE_REWRITE || lineCount(readFileSync(r.full, "utf-8")) <= SHORT_FILE_LINES;
}

/** The sentence per file in the task's first message saying which edit form to use. */
export function editFormNote(worktree: string, path: string, failedApplies: number): string {
  return isWholeFileMode(worktree, path, failedApplies)
    ? `${path}: send the whole file as {"action":"edit","path","content"}`
    : `${path}: send search/replace blocks {"action":"edit","path","search","replace"}`;
}

/**
 * Apply an edit to one of the task's files; returns the text sent back to the worker. Nothing is
 * written when rejected. `failedApplies` counts failed search/replace applies per file for this task attempt.
 */
export function applyEdit(
  worktree: string,
  taskFiles: string[],
  edit: Extract<WorkerAction, { action: "edit" }>,
  failedApplies: Map<string, number>
): { ok: boolean; text: string } {
  const resolved = resolveInside(worktree, edit.path);
  if ("error" in resolved) return { ok: false, text: resolved.error };
  if (!taskFiles.some((f) => samePath(f, edit.path))) {
    return { ok: false, text: `Rejected: "${edit.path}" is not one of this task's files (${taskFiles.join(", ")}).` };
  }
  const full = resolved.full;
  const key = pathKey(edit.path);
  const failed = failedApplies.get(key) ?? 0;
  const whole = isWholeFileMode(worktree, key, failed);
  let next: string;
  let how = "";
  if ("content" in edit) {
    if (!whole) {
      return { ok: false, text: `Rejected: ${edit.path} is long enough to edit in parts. Send {"action":"edit","path","search","replace"} with the lines to change, not the whole file as content.` };
    }
    next = edit.content;
    how = " (whole file)";
  } else {
    if (whole) {
      return {
        ok: false,
        text: `Rejected: ${edit.path} must be rewritten whole (it is new, short, or earlier edits to it failed twice). Send {"action":"edit","path","content"} with the whole new file text.`,
      };
    }
    const current = readFileSync(full, "utf-8");
    const applied = applySearchReplace(current, edit.search, edit.replace);
    if (!applied.ok) {
      const count = failed + 1;
      failedApplies.set(key, count);
      const shown = current.length > MAX_REJECTION_CONTENT_CHARS ? `${current.slice(0, MAX_REJECTION_CONTENT_CHARS)}\n(truncated)` : current;
      const rewrite =
        count >= FAILED_APPLIES_BEFORE_REWRITE
          ? `\n${edit.path} has now failed to apply ${count} times, so your next edit to it must be a whole-file rewrite: {"action":"edit","path","content"}.`
          : "";
      return { ok: false, text: `Rejected: the edit did not apply (${applied.reason}): ${applied.detail}${rewrite}\nCurrent content of ${edit.path}:\n${shown}` };
    }
    next = applied.content;
    how = ` (${applied.match} match)`;
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, next);
  return { ok: true, text: `Edit applied to ${edit.path}${how}.` };
}
