/**
 * One worker turn (FR68, component C16): the schema the job model answers in, the check of its
 * reply, and applying an edit inside the task's own files. Read, search and check live in
 * workerActions.ts; forgiving edits and loop guards are later M43 tasks.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";

export const CHECK_NAMES = ["lint", "typecheck", "unit", "scenarios"] as const;
export type WorkerAction =
  | { action: "read"; path: string; start_line: number; end_line: number }
  | { action: "search"; query: string; path?: string }
  | { action: "edit"; path: string; search: string; replace: string }
  | { action: "check"; check: (typeof CHECK_NAMES)[number] }
  | { action: "finish"; summary: string };

export const WORKER_ACTION_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    action: { type: "string", enum: ["read", "search", "edit", "check", "finish"] },
    path: { type: "string" },
    start_line: { type: "integer" },
    end_line: { type: "integer" },
    query: { type: "string" },
    search: { type: "string" },
    replace: { type: "string" },
    check: { type: "string", enum: [...CHECK_NAMES] },
    summary: { type: "string" },
  },
  required: ["action"],
};

const USAGE =
  'Use exactly one of {"action":"read","path","start_line","end_line"}, {"action":"search","query","path"?}, ' +
  '{"action":"edit","path","search","replace"}, {"action":"check","check":"lint"|"typecheck"|"unit"|"scenarios"} or {"action":"finish","summary"}.';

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
      if (str("path") && str("search") && str("replace")) return { action: { action: "edit", path: v.path, search: v.search, replace: v.replace } };
      break;
    case "read":
      if (str("path") && int("start_line") && int("end_line")) return { action: { action: "read", path: v.path, start_line: v.start_line, end_line: v.end_line } };
      break;
    case "search":
      if (str("query") && (v.path === undefined || str("path"))) {
        return { action: v.path === undefined ? { action: "search", query: v.query } : { action: "search", query: v.query, path: v.path } };
      }
      break;
    case "check":
      if ((CHECK_NAMES as readonly string[]).includes(v.check)) return { action: { action: "check", check: v.check } };
      break;
    default:
      return { error: `Your reply used an unknown action ${JSON.stringify(v.action)}. ${USAGE}` };
  }
  return { error: `Your "${v.action}" action was missing a field or had a field of the wrong type. ${USAGE}` };
}

/** Apply an edit to one of the task's files; returns the text sent back to the worker. Nothing is written when rejected. */
export function applyEdit(
  worktree: string,
  taskFiles: string[],
  edit: Extract<WorkerAction, { action: "edit" }>
): { ok: boolean; text: string } {
  if (!taskFiles.includes(edit.path)) {
    return { ok: false, text: `Rejected: "${edit.path}" is not one of this task's files (${taskFiles.join(", ")}).` };
  }
  const full = join(worktree, edit.path);
  let next: string;
  if (edit.search === "") {
    next = edit.replace;
  } else {
    const current = existsSync(full) ? readFileSync(full, "utf-8") : "";
    const count = current.split(edit.search).length - 1;
    if (count !== 1) {
      return {
        ok: false,
        text: `Rejected: the search text was found ${count} times in ${edit.path}; it must be found exactly once. Current content:\n${current}`,
      };
    }
    next = current.replace(edit.search, () => edit.replace);
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, next);
  return { ok: true, text: `Edit applied to ${edit.path}.` };
}
