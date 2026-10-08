/**
 * One worker turn (FR68, component C16): the schema the job model answers in, the check of its
 * reply, and applying an edit inside the task's own files. The full action set, forgiving edits
 * and loop guards are M43.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";

export type WorkerAction =
  | { action: "edit"; path: string; search: string; replace: string }
  | { action: "finish"; summary: string };

export const WORKER_ACTION_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    action: { type: "string", enum: ["edit", "finish"] },
    path: { type: "string" },
    search: { type: "string" },
    replace: { type: "string" },
    summary: { type: "string" },
  },
  required: ["action"],
};

export function parseWorkerAction(content: string): { action: WorkerAction } | { error: string } {
  let v: any;
  try {
    v = JSON.parse(content);
  } catch {
    return { error: "Your reply was not JSON. Reply with one JSON action." };
  }
  if (v?.action === "finish" && typeof v.summary === "string") return { action: { action: "finish", summary: v.summary } };
  if (v?.action === "edit" && typeof v.path === "string" && typeof v.search === "string" && typeof v.replace === "string") {
    return { action: { action: "edit", path: v.path, search: v.search, replace: v.replace } };
  }
  return {
    error:
      'Your reply was not a valid action. Use {"action":"edit","path","search","replace"} or {"action":"finish","summary"}.',
  };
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
