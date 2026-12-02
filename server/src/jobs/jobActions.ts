import type { Job } from "./jobStore";
import { neverStarted } from "./jobQueue";

/**
 * FR127: which owner actions a job would accept as it stands now. One set of rules, used by the service's refusals
 * and by the `actions` the job routes serve, so the two cannot disagree. Timing refusals (FR6 reply in progress,
 * feature_call_running), the note and the confirmations are not about the job and are not judged here.
 */

/** Rounds of "send back with a note" a job may have at sign-off (FR72). */
export const MAX_SEND_BACKS = 2;

/** FR87: the start of the stuck reason of a job stopped by the setup limit. */
export const SETUP_LIMIT_REASON_PREFIX = "Setup took longer than ";

export type JobAction = "send_back" | "throw_away" | "delete" | "stop" | "resume";
export interface JobActionRefusal {
  code: "wrong_state" | "send_back_limit";
  reason: string;
}
export interface JobActionsView {
  send_back: boolean;
  throw_away: boolean;
  delete: boolean;
  stop: boolean;
  resume: boolean;
}

const STUCK_BEFORE_WORK_SPACE = "This job got stuck before its work space was made, so there is no work to";
const TRY_AGAIN = "Delete it instead, or if it belongs to a feature, try again from the feature.";
const onlyAfterWork = (done: string) => `only a job that is ready for sign-off, or stuck after its work started, can be ${done}.`;

/** FR77: a job refused at its start (it never ran, so it may have no worktree). */
const startRefused = (job: Job): boolean => job.state === "stuck" && job.events.some((e) => e.kind === "start_refused");
/** FR87: a job stopped by the setup limit. */
const setupLimited = (job: Job): boolean => job.state === "stuck" && job.stuck?.reason.startsWith(SETUP_LIMIT_REASON_PREFIX) === true;
/** FR127: stuck before its work space exists, and not one of the stuck jobs that can still be thrown away without one. */
const stuckBeforeWorkSpace = (job: Job): boolean => job.state === "stuck" && !job.worktree && !startRefused(job) && !setupLimited(job);

/** The state part of send back (FR72): checked before the note. */
export function sendBackStateRefusal(job: Job): JobActionRefusal | null {
  if (stuckBeforeWorkSpace(job)) return { code: "wrong_state", reason: `${STUCK_BEFORE_WORK_SPACE} send back; ${onlyAfterWork("sent back")} ${TRY_AGAIN}` };
  if ((job.state !== "ready_for_sign_off" && job.state !== "stuck") || !job.worktree) {
    return { code: "wrong_state", reason: `The job is ${job.state}; it can be sent back only when it is ready for sign-off or stuck.` };
  }
  if (job.state === "stuck" && !job.frozen_checks) {
    return { code: "wrong_state", reason: "The job got stuck before its checks were frozen; it can only be thrown away." };
  }
  return null;
}

/** The limit part of send back: checked after the note. */
export function sendBackLimitRefusal(job: Job): JobActionRefusal | null {
  if (job.decisions.filter((d) => d.kind === "send_back").length >= MAX_SEND_BACKS) {
    return { code: "send_back_limit", reason: `This job has already been sent back ${MAX_SEND_BACKS} times.` };
  }
  return null;
}

/** null when the job would accept the action now, otherwise the code and the exact reason the service refuses with. */
export function jobActionRefusal(job: Job, action: JobAction): JobActionRefusal | null {
  switch (action) {
    case "send_back":
      return sendBackStateRefusal(job) ?? sendBackLimitRefusal(job);
    case "throw_away": {
      // FR75 / FR73: an interrupted or stopped job holds the queue, and may not have a worktree yet.
      const holding = job.state === "interrupted" || job.state === "stopped";
      if (stuckBeforeWorkSpace(job)) return { code: "wrong_state", reason: `${STUCK_BEFORE_WORK_SPACE} throw away; ${onlyAfterWork("thrown away")} ${TRY_AGAIN}` };
      // FR77 / FR87: a refused start and a setup-limited job can be thrown away with or without a worktree.
      if (!holding && !startRefused(job) && !setupLimited(job) && ((job.state !== "ready_for_sign_off" && job.state !== "stuck") || !job.worktree)) {
        return { code: "wrong_state", reason: `The job is ${job.state}; it cannot be thrown away.` };
      }
      return null;
    }
    case "delete": {
      if (job.deleted_at) return { code: "wrong_state", reason: "The job was already deleted." };
      const deletable = ["clarifying", "waiting_for_you", "queued", "stuck", "stopped", "thrown_away", "not_agreed"];
      if (!deletable.includes(job.state)) {
        return { code: "wrong_state", reason: `The job is ${job.state}; only a job that has not started or has ended can be deleted.` };
      }
      if ((job.state === "clarifying" || job.state === "waiting_for_you" || job.state === "queued") && job.worktree) {
        return { code: "wrong_state", reason: "This job has already started work, so it cannot be deleted now. Answer what it is waiting for, or stop or throw it away once it ends." };
      }
      return null;
    }
    case "stop":
      return job.state === "running" ? null : { code: "wrong_state", reason: `The job is ${job.state}; only a running job can be stopped.` };
    case "resume":
      // FR263 (4): a job stopped while getting ready never started (never clarified or approved); it is not resumed.
      if (job.state === "stopped" && neverStarted(job)) return { code: "wrong_state", reason: "This job was stopped before it started, so it cannot be resumed." };
      return job.state === "interrupted" || job.state === "stopped"
        ? null
        : { code: "wrong_state", reason: `The job is ${job.state}; only an interrupted or stopped job can be resumed.` };
  }
}

/** The five flags the job routes serve as `actions`. */
export function jobActionsView(job: Job): JobActionsView {
  const ok = (action: JobAction) => jobActionRefusal(job, action) === null;
  return { send_back: ok("send_back"), throw_away: ok("throw_away"), delete: ok("delete"), stop: ok("stop"), resume: ok("resume") };
}
