/**
 * Pure logic for the "Files changed" view on the phone (FR97): when the
 * button shows, the list rows, the coloured lines of one whole file, and the
 * words for a refusal. No react-native import.
 */

import type { JobChangedFilesResponse, JobFileView, JobState, JobView } from "@shared/api";
import { ServerError, type APIClient } from "@/api/client";
import { describeError } from "@/api/errorMessages";

/** Only a job that is ready for sign-off or approved has a branch to show files from. */
export const FILES_STATES: readonly JobState[] = ["ready_for_sign_off", "approved"];

export function canShowFiles(job: Pick<JobView, "state">): boolean {
  return FILES_STATES.includes(job.state);
}

export interface FileRow {
  path: string;
  status: "added" | "modified" | "deleted";
  /** "+<added> −<removed>", as in the sign-off view. */
  line: string;
  /** A short word for an added or deleted file; empty for a modified one. */
  statusWord: string;
  /** False for a file the Mac reads as not plain text (it will be refused when opened). */
  text: boolean;
}

export function toFileRows(resp: Pick<JobChangedFilesResponse, "files">): FileRow[] {
  return resp.files.map((f) => ({
    path: f.path,
    status: f.status,
    line: `+${f.added} −${f.removed}`,
    statusWord: f.status === "added" ? "new" : f.status === "deleted" ? "deleted" : "",
    text: f.text,
  }));
}

export interface FileViewLine {
  text: string;
  kind: "added" | "removed" | "unchanged";
  colorRole: "success" | "danger" | "text";
}

/** Server order is kept, so a removed line stays where it was removed. A deleted file is all red. */
export function toFileViewLines(view: Pick<JobFileView, "status" | "lines">): FileViewLine[] {
  return view.lines.map((l) => {
    const kind = view.status === "deleted" ? "removed" : l.kind;
    return { text: l.text, kind, colorRole: kind === "added" ? "success" : kind === "removed" ? "danger" : "text" };
  });
}

export const NOT_PLAIN_TEXT_MESSAGE = "This file is not plain text, so it cannot be shown.";
export const TOO_LONG_MESSAGE = "This file is longer than 5 000 lines, so it is not shown.";
export const FILES_FAILED_MESSAGE = "Could not load the changed files. Try again.";

/** The server's own words for a refusal; a plain sentence per code when it gave none. */
export function fileRefusalMessage(err: unknown): string {
  if (err instanceof ServerError) {
    const said = err.message !== "" && err.message !== err.code ? err.message : "";
    if (err.code === "not_plain_text") return said || NOT_PLAIN_TEXT_MESSAGE;
    if (err.code === "too_long") return said || TOO_LONG_MESSAGE;
    if (said) return said;
  }
  if (err instanceof ServerError) return FILES_FAILED_MESSAGE;
  try {
    const message = describeError(err);
    return message !== "" ? message : FILES_FAILED_MESSAGE;
  } catch {
    return FILES_FAILED_MESSAGE;
  }
}

export type FilesResult<T> = ({ ok: true } & T) | { ok: false; message: string };

export async function loadJobFiles(
  client: Pick<APIClient, "getJobFiles">,
  jobId: string
): Promise<FilesResult<{ files: JobChangedFilesResponse }>> {
  try {
    return { ok: true, files: await client.getJobFiles(jobId) };
  } catch (e) {
    return { ok: false, message: fileRefusalMessage(e) };
  }
}

export async function loadJobFile(
  client: Pick<APIClient, "getJobFile">,
  jobId: string,
  path: string
): Promise<FilesResult<{ file: JobFileView }>> {
  try {
    return { ok: true, file: await client.getJobFile(jobId, path) };
  } catch (e) {
    return { ok: false, message: fileRefusalMessage(e) };
  }
}
