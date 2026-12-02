/**
 * The job queue (FR65, FR62(a), component C16): approved jobs wait in approval order and exactly one
 * job is running at a time. The scheduler is the single owner of "start the next job"; JobService
 * calls `add` when a job is approved or sent back and `kick` whenever a job may have left "running".
 */

import type { Job, JobStore } from "./jobStore";

/** FR62(a): start at once = the next job starts when none is running; run on my word = only after "Run queue". */
export type QueueMode = "start_at_once" | "run_on_my_word";

/** The owner's decision recorded in M35 (requirements Decisions): start at once. */
export const DEFAULT_QUEUE_MODE: QueueMode = "start_at_once";

/** The queue mode named by `value` (e.g. env PHONE_MODELS_JOB_QUEUE_MODE); anything else is the default. */
export function parseQueueMode(value: string | undefined): QueueMode {
  return value === "start_at_once" || value === "run_on_my_word" ? value : DEFAULT_QUEUE_MODE;
}

/**
 * FR263 (4): a job that never started: its record shows nothing but being made and being stopped (no question, approval, queueing or
 * step event), no start ever set its stage (every start into "running" sets one, and a stop keeps it), and it has no worktree. A job
 * stopped while getting_ready is one; a job stopped while running never is.
 */
export const neverStarted = (j: Job): boolean =>
  j.stage === null && j.worktree === null && j.events.every((e) => e.kind === "created" || e.kind === "stopped");

/**
 * A running, interrupted or stopped job, or one waiting for a package answer (FR70), a library-step replacement answer (FR84)
 * or a task-question answer, holds the queue. FR263 (4): a stopped job that never started (stopped while getting_ready) does not.
 */
const holdsQueue = (j: Job): boolean =>
  j.state === "running" ||
  j.state === "interrupted" ||
  (j.state === "stopped" && !neverStarted(j)) ||
  (j.state === "waiting_for_you" && (j.waiting_for === "package" || j.waiting_for === "library_step" || j.waiting_for === "task_question"));

/** The plain phrase for the state of a job that holds the queue (FR228 (1)). */
function holdPhrase(j: Job): string {
  if (j.state === "waiting_for_you") {
    return j.waiting_for === "package" ? "waiting for a package answer" : j.waiting_for === "library_step" ? "waiting for a library step answer" : "waiting for a task question answer";
  }
  return j.state;
}

/** FR228 (1): what holds the queue: `text` is the plain reason, `running` is true when the holder is a job that is simply running. */
export interface QueueHold {
  text: string;
  running: boolean;
}

/** FR228 (1): what a start in flight (the start check, or a feature model call) is: its reason and the job being checked, if any. */
export interface StartHold {
  text: string;
  /** The queued job whose start check is in flight (it is not itself "waiting behind" anything); null for a feature call. */
  gatedJob: string | null;
}

export class JobScheduler {
  /**
   * Run on my word: set by "Run queue", cleared when the queue is empty. Held in memory only, so it starts
   * false after a server restart: a restarted run-on-my-word server waits for "Run queue" again (FR75).
   */
  private runRequested = false;
  private lastQueuedMs = 0;

  constructor(
    private readonly store: JobStore,
    readonly mode: QueueMode,
    /**
     * Starts the job: moves it to "running" (and saves it), at once or after FR77's Ollama version verdict, then runs it
     * in the background. Until it has started or been refused, `starting` is true.
     */
    private readonly start: (job: Job) => void,
    /** FR77: true while a job handed to `start` waits for its verdict; it holds the queue like a running job. */
    private readonly starting: () => boolean = () => false,
    /** FR228 (1): why `starting()` is true (the start check for a job, or a feature model call); null when it is not. */
    private readonly startHold: () => StartHold | null = () => null
  ) {}

  /**
   * FR228 (1): what holds the queue now, or null. When several hold, a start in flight (the start check, then a feature call) is named
   * first, as kick() looks at it first; otherwise the first holding job in the store's list.
   */
  private hold(jobs: Job[]): QueueHold | null {
    if (this.starting()) {
      const start = this.startHold();
      return { text: start?.text ?? "a job is being started", running: false };
    }
    const holder = jobs.find(holdsQueue);
    return holder ? { text: `job ${holder.id} (${holder.project}) is ${holdPhrase(holder)}`, running: holder.state === "running" } : null;
  }

  /** The queued job that waits behind a holder: the earliest queued one, not counting the job whose own start check is in flight. */
  private waiter(jobs: Job[]): Job | null {
    const gated = this.starting() ? this.startHold()?.gatedJob ?? null : null;
    return this.queued(jobs).find((j) => j.id !== gated) ?? null;
  }

  /**
   * FR228 (1): why queued job `id` has not started, or null (it is not queued, is not the earliest waiter, or nothing holds the
   * queue). Computed when asked, never stored.
   */
  waitingBecause(id: string): string | null {
    const jobs = this.store.list();
    const hold = this.hold(jobs);
    return hold && this.waiter(jobs)?.id === id ? hold.text : null;
  }

  /**
   * FR228 (1): kick() found the queue held: records a `waiting_to_start` event with the reason on the earliest waiting job when the
   * reason differs from that job's last such event. A holder that is a plainly running job records nothing (the reply field shows it).
   */
  private noteWaiting(jobs: Job[]): void {
    const hold = this.hold(jobs);
    const waiter = this.waiter(jobs);
    if (!hold || hold.running || !waiter) return;
    const last = [...waiter.events].reverse().find((e) => e.kind === "waiting_to_start");
    if (last?.detail === hold.text) return;
    const at = new Date().toISOString();
    waiter.events.push({ at, kind: "waiting_to_start", detail: hold.text });
    // FR228 (1) note: a diagnostic note, not a change of the job's state, so updated_at stays as it was; FR75: a restart keeps every job's record.
    this.store.save(waiter);
  }

  /**
   * Puts the job at the back of the queue (state "queued", strictly increasing `queued_at`). The caller
   * records the event that queued it ("approved" or "sent_back") and saves the job.
   */
  add(job: Job): void {
    const ms = Math.max(Date.now(), this.lastQueuedMs + 1);
    this.lastQueuedMs = ms;
    job.state = "queued";
    job.stage = null;
    job.current_task = null;
    job.waiting_for = null;
    job.queued_at = new Date(ms).toISOString();
  }

  /** Queued jobs, earliest approved first. */
  queued(jobs: Job[] = this.store.list()): Job[] {
    return jobs
      .filter((j) => j.state === "queued")
      .sort((x, y) => ((x.queued_at ?? "") < (y.queued_at ?? "") ? -1 : (x.queued_at ?? "") > (y.queued_at ?? "") ? 1 : 0));
  }

  /**
   * FR6: whether a job added now (approved) would start at once: nothing holds the queue, none is queued, and the mode
   * allows. Jobs in `released` (a throw-away past its last check, about to release the queue) are taken as not holding.
   */
  wouldStartAdded(released: ReadonlySet<string> = new Set()): boolean {
    const jobs = this.store.list();
    return !this.starting() && !jobs.some((j) => !released.has(j.id) && holdsQueue(j)) && this.queued(jobs).length === 0 && (this.mode === "start_at_once" || this.runRequested);
  }

  /** FR6: whether "Run queue" now would start a job: nothing holds the queue (jobs in `released` aside) and one is queued. */
  wouldStartOnRun(released: ReadonlySet<string> = new Set()): boolean {
    const jobs = this.store.list();
    return !this.starting() && !jobs.some((j) => !released.has(j.id) && holdsQueue(j)) && this.queued(jobs).length > 0;
  }

  /**
   * FR6: whether throwing away the holding job `id` would let kick() start a queued job at once: no other job holds
   * the queue, one is queued, and the mode allows.
   */
  wouldStartAfterRelease(id: string): boolean {
    const jobs = this.store.list();
    return !this.starting() && !jobs.some((j) => j.id !== id && holdsQueue(j)) && this.queued(jobs).length > 0 && (this.mode === "start_at_once" || this.runRequested);
  }

  /** "Run queue": in run-on-my-word mode the queue now runs to its end. Returns the id of the job this started, if any. */
  runQueue(): string | null {
    this.runRequested = true;
    return this.kick();
  }

  /**
   * Starts the earliest queued job when none is running, interrupted or stopped and the mode allows. Returns its
   * id, or null. An interrupted (FR75) or stopped (FR73) job holds the queue until it is resumed or thrown away; a job
   * waiting for the owner's answer to a package request (FR70), a library-step replacement request (FR84) or a task question
   * (FR71) holds it until it is answered.
   * A job waiting for FR77's verdict holds it until it has started or been refused.
   */
  kick(): string | null {
    const jobs = this.store.list();
    if (this.starting() || jobs.some(holdsQueue)) {
      this.noteWaiting(jobs);
      return null;
    }
    const [next] = this.queued(jobs);
    if (!next) {
      this.runRequested = false;
      return null;
    }
    if (this.mode === "run_on_my_word" && !this.runRequested) return null;
    this.start(next);
    return next.id;
  }
}
