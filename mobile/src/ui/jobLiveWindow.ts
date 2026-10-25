/**
 * M51zzzg-T2 (FR94): the progress pop-up's live window, as pure logic.
 * `nextLiveWindow` folds successive answers of GET /v1/jobs/{id}/live into what the window shows;
 * `liveWindowNote` says in plain words what the job is doing while the AI is not writing.
 */

import type { JobLiveWords, JobView } from "@shared/api";
import { STAGE_LABELS, createJobPoller } from "./jobsScreen";
import type { PollUpdate, JobPollerOptions } from "./jobsScreen";

export interface LiveWindowState {
  words: string;
  writing: boolean;
  step: string | null;
  seenCall: boolean;
}

export const EMPTY_LIVE_WINDOW: LiveWindowState = { words: "", writing: false, step: null, seenCall: false };

/** Pure: the next window state from the previous one and the newest live answer. */
export function nextLiveWindow(prev: LiveWindowState, live: JobLiveWords): LiveWindowState {
  const words = live.in_flight || live.words !== "" ? live.words : prev.words;
  return {
    words,
    writing: live.in_flight,
    step: live.step,
    seenCall: prev.seenCall || live.in_flight || live.words !== "",
  };
}

function doing(job: JobView): string {
  const stage = job.stage === null ? null : (STAGE_LABELS[job.stage] ?? job.stage.replace(/_/g, " "));
  const task =
    job.current_task !== null && job.plan !== null ? `task ${job.current_task + 1} of ${job.plan.tasks.length}` : null;
  if (stage === null) {
    return job.state === "clarifying" ? "getting your questions ready" : "waiting for its next step";
  }
  const base = stage.toLowerCase();
  return task === null ? base : `${base}, ${task}`;
}

/** Null while the AI is writing; otherwise a plain sentence saying it is not, and what the job is doing. */
export function liveWindowNote(state: LiveWindowState, job: JobView): string | null {
  if (state.writing) return null;
  const lead = state.seenCall ? "The AI isn't writing right now." : "The AI hasn't started writing yet.";
  return `${lead} The job is ${doing(job)}.`;
}

export interface LiveWordsPollerOptions {
  load: () => Promise<JobLiveWords>;
  onUpdate: (r: PollUpdate<JobLiveWords>) => void;
  intervalMs?: number;
  timers?: JobPollerOptions<JobLiveWords>["timers"];
}

/** Polls the live route; the screen starts it when the pop-up opens and stops it when it closes. */
export function createLiveWordsPoller(opts: LiveWordsPollerOptions): { start(): void; stop(): void } {
  return createJobPoller<JobLiveWords>({ ...opts, intervalMs: opts.intervalMs ?? 2000 });
}
