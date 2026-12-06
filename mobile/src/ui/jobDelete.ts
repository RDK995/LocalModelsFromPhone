/**
 * Pure logic for deleting jobs from the phone (FR96): which jobs can be
 * deleted, the confirm-then-request flows (with the FR6 "reply being written"
 * re-ask), and what the screens show once a job is gone. No react-native
 * import; the confirmation dialog is passed in as an `Ask` function.
 */

import type { JobState, JobView } from "@shared/api";
import { ServerError, type APIClient } from "@/api/client";
import { describeError } from "@/api/errorMessages";

/** Not-started and dead jobs; running, ready, approved and interrupted jobs cannot be deleted. */
export const DELETABLE_STATES: readonly JobState[] = [
  "clarifying", "waiting_for_you", "queued", "stuck", "stopped", "thrown_away", "not_agreed",
];

/** Follows the Mac's served `actions.delete` when present (FR127); otherwise the state-only rule. */
export function canDelete(job: Pick<JobView, "state" | "actions">): boolean {
  if (job.actions !== undefined) return job.actions.delete;
  return DELETABLE_STATES.includes(job.state);
}

export const DELETE_JOB_PROMPT = "Delete this job? It will disappear from the phone. The Mac keeps its record.";
export const JOB_DELETED_MESSAGE = "This job was deleted.";
export const JOB_GONE_MESSAGE = "This job was deleted, so it is gone.";

/** The confirmation dialog: resolves true on yes, false on no. */
export type Ask = (prompt: string) => Promise<boolean>;

export type DeleteJobOutcome =
  | { kind: "declined" }
  | { kind: "deleted"; job: JobView }
  | { kind: "failed"; message: string };

export type DeleteDeadOutcome =
  | { kind: "declined" }
  | { kind: "done"; count: number; ids: string[]; message: string }
  | { kind: "failed"; message: string };

/** The server's own reason for a refusal when it gave one; otherwise the plain mapped sentence. */
function failureMessage(e: unknown): string {
  if (e instanceof ServerError && e.code === "wrong_state" && e.message !== e.code && e.message !== "") return e.message;
  return describeError(e);
}

/**
 * Ask once, send the request, and on an FR6 `confirmation_required` warning
 * ask again and retry with the reply confirmed.
 */
async function confirmThen<T>(
  ask: Ask,
  prompt: string,
  send: (confirmReply?: boolean) => Promise<T>,
): Promise<{ kind: "declined" } | { kind: "ok"; value: T } | { kind: "failed"; message: string }> {
  if (!(await ask(prompt))) return { kind: "declined" };
  try {
    return { kind: "ok", value: await send() };
  } catch (e) {
    if (!(e instanceof ServerError && e.code === "confirmation_required")) return { kind: "failed", message: failureMessage(e) };
    if (!(await ask(describeError(e)))) return { kind: "declined" };
    try {
      return { kind: "ok", value: await send(true) };
    } catch (e2) {
      return { kind: "failed", message: failureMessage(e2) };
    }
  }
}

export async function confirmDeleteJob(
  ask: Ask,
  client: Pick<APIClient, "deleteJob">,
  jobId: string,
): Promise<DeleteJobOutcome> {
  const r = await confirmThen(ask, DELETE_JOB_PROMPT, (confirmReply) =>
    confirmReply ? client.deleteJob(jobId, true) : client.deleteJob(jobId));
  return r.kind === "ok" ? { kind: "deleted", job: r.value } : r;
}

/** M63g (FR111): always names the one project the screen shows. */
export function deleteDeadPrompt(project: string): string {
  return `Delete all dead jobs in ${project}? They will disappear from the phone. The Mac keeps their records.`;
}

export function deleteDeadMessage(count: number): string {
  if (count === 0) return "There are no dead jobs to delete.";
  return count === 1 ? "Deleted 1 dead job." : `Deleted ${count} dead jobs.`;
}

export async function confirmDeleteDead(
  ask: Ask,
  client: Pick<APIClient, "deleteDeadJobs">,
  project: string,
): Promise<DeleteDeadOutcome> {
  const r = await confirmThen(ask, deleteDeadPrompt(project), (confirmReply) =>
    confirmReply ? client.deleteDeadJobs(project, true) : client.deleteDeadJobs(project));
  if (r.kind !== "ok") return r;
  const count = r.value.deleted;
  return { kind: "done", count, ids: r.value.ids, message: deleteDeadMessage(count) };
}

/** The list without the given ids (order kept), and without any job carrying `deleted_at`. */
export function withoutJobs(jobs: JobView[], ids: string[]): JobView[] {
  return jobs.filter((j) => !ids.includes(j.id) && j.deleted_at === undefined);
}

export type JobLoad = { kind: "job"; job: JobView } | { kind: "deleted" };

/** Open a job; a deleted one (410 or marked) is reported as deleted. Any other error is re-thrown. */
export async function loadJob(client: Pick<APIClient, "getJob">, id: string): Promise<JobLoad> {
  try {
    const job = await client.getJob(id);
    return job.deleted_at !== undefined ? { kind: "deleted" } : { kind: "job", job };
  } catch (e) {
    if (e instanceof ServerError && e.code === "job_deleted") return { kind: "deleted" };
    throw e;
  }
}

/** A deleted job always closes the progress pop-up; the message says the job is gone when it was open. */
export function jobDeletedView(progressWasOpen: boolean): { progressOpen: false; message: string } {
  return { progressOpen: false, message: progressWasOpen ? JOB_GONE_MESSAGE : JOB_DELETED_MESSAGE };
}
