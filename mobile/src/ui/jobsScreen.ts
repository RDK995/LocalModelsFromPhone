/**
 * Pure logic of the Ken Code job screens (FR65, FR66, FR74): job rows, the new
 * job, the job view, questions, scenario approval, cancel, Run queue and the
 * live-update poller. No native-UI import and nothing from the store: every
 * value comes from the Mac, which is the source of truth.
 */

import type {
  JobAnswerInput,
  JobState,
  JobView,
  Project,
  QueueMode,
  RunQueueResponse,
} from "@shared/api";
import type { APIClient } from "@/api/client";
import { describeError } from "@/api/errorMessages";

export const JOB_STATE_LABELS: Record<JobState, string> = {
  clarifying: "Clarifying",
  waiting_for_you: "Waiting for you",
  queued: "Queued",
  running: "Running",
  stuck: "Stuck",
  ready_for_sign_off: "Ready for sign-off",
  approved: "Approved",
  stopped: "Stopped",
  interrupted: "Interrupted",
  not_agreed: "Not agreed",
  thrown_away: "Thrown away",
};

export const STAGE_LABELS: Record<string, string> = {
  checking: "Checking the project",
  planning: "Planning",
  working: "Working",
  tasks_checked: "Tasks checked",
  final_checks: "Final checks",
};

const CHECK_LABELS: Record<string, string> = {
  lint: "lint",
  typecheck: "typecheck",
  unit_tests: "unit tests",
  scenarios: "scenarios",
  package_install: "package install",
};

export type Result<T> = ({ ok: true } & T) | { ok: false; message: string };

async function attempt<T, R>(call: () => Promise<T>, wrap: (v: T) => R): Promise<R | { ok: false; message: string }> {
  try {
    return wrap(await call());
  } catch (e) {
    return { ok: false, message: describeError(e) };
  }
}

// ---- list ----

export interface JobRow {
  id: string;
  project: string;
  request: string;
  stateLabel: string;
}

export function toJobRows(jobs: JobView[]): JobRow[] {
  return jobs.map((j) => ({
    id: j.id,
    project: j.project,
    request: j.request,
    stateLabel: JOB_STATE_LABELS[j.state],
  }));
}

// ---- new job ----

export function readyProjectChoices(projects: Project[]): string[] {
  return projects.filter((p) => p.state === "ready").map((p) => p.name);
}

export const NEW_JOB_NO_PROJECT_MESSAGE = "Pick a project first.";
export const NEW_JOB_NO_REQUEST_MESSAGE = "Write what you want done, then try again.";
export const ANSWERS_INCOMPLETE_MESSAGE = "Answer every question first.";
export const REJECT_NO_NOTE_MESSAGE = "Say what to change before sending it back.";

export async function submitNewJob(
  client: Pick<APIClient, "createJob">,
  project: string | null,
  request: string
): Promise<Result<{ job: JobView }>> {
  if (project === null) return { ok: false, message: NEW_JOB_NO_PROJECT_MESSAGE };
  const text = request.trim();
  if (text === "") return { ok: false, message: NEW_JOB_NO_REQUEST_MESSAGE };
  return attempt(() => client.createJob(project, text), (job) => ({ ok: true as const, job }));
}

// ---- job view ----

export interface JobViewModel {
  stateLabel: string;
  stageLabel: string | null;
  taskLine: string | null;
  lastCheck: { name: string; passed: boolean; line: string } | null;
  elapsed: string;
}

const GOING: JobState[] = ["clarifying", "waiting_for_you", "queued", "running"];

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `${h}h ${two(m)}m`;
  if (m > 0) return `${m}m ${two(s)}s`;
  return `${s}s`;
}

export function toJobView(job: JobView, now: Date): JobViewModel {
  const last = job.checks.length > 0 ? job.checks[job.checks.length - 1] : null;
  const name = last ? (CHECK_LABELS[last.check] ?? last.check) : "";
  const end = GOING.includes(job.state) ? now.getTime() : Date.parse(job.updated_at);
  return {
    stateLabel: JOB_STATE_LABELS[job.state],
    stageLabel: job.stage === null ? null : (STAGE_LABELS[job.stage] ?? job.stage),
    taskLine:
      job.current_task !== null && job.plan !== null
        ? `task ${job.current_task + 1} of ${job.plan.tasks.length}`
        : null,
    lastCheck: last
      ? { name, passed: last.exit_status === 0, line: `${name} ${last.exit_status === 0 ? "passed" : "failed"}` }
      : null,
    elapsed: formatElapsed(end - Date.parse(job.created_at)),
  };
}

// ---- questions ----

export interface PendingQuestion {
  index: number;
  text: string;
  options: Array<{ index: number; label: string; suggested: boolean }>;
}

export function pendingQuestions(job: JobView): PendingQuestion[] {
  if (job.waiting_for !== "answers") return [];
  const answered = new Set(job.answers.map((a) => a.question));
  return job.questions
    .map((q, index) => ({
      index,
      text: q.text,
      options: q.options.map((o, i) => ({ index: i, label: o.label, suggested: o.suggested })),
    }))
    .filter((q) => !answered.has(q.index));
}

export function answerFromTap(questionIndex: number, optionIndex: number): JobAnswerInput {
  return { question: questionIndex, option: optionIndex };
}

export function answerFromText(questionIndex: number, text: string): JobAnswerInput | null {
  const t = text.trim();
  return t === "" ? null : { question: questionIndex, text: t };
}

/**
 * The server takes all of a job's questions in one call (one answer each), so
 * nothing is sent until every index in `pendingIndexes` has an answer.
 */
export async function submitAnswers(
  client: Pick<APIClient, "answerJob">,
  jobId: string,
  answers: JobAnswerInput[],
  pendingIndexes: number[]
): Promise<Result<{ job: JobView }>> {
  const given = new Set(answers.map((a) => a.question));
  if (!pendingIndexes.every((i) => given.has(i))) {
    return { ok: false, message: ANSWERS_INCOMPLETE_MESSAGE };
  }
  return attempt(() => client.answerJob(jobId, answers), (job) => ({ ok: true as const, job }));
}

// ---- scenario approval ----

export interface PendingProposal {
  n: number;
  lines: Array<{ text: string; isNew: boolean; label: string }>;
}

export function pendingProposal(job: JobView): PendingProposal | null {
  if (job.waiting_for !== "approval") return null;
  const open = job.proposals.filter((p) => p.decision === null);
  const p = open[open.length - 1];
  if (!p) return null;
  return {
    n: p.n,
    lines: p.plain_text.steps.map((s) => ({
      text: `${s.keyword} ${s.text}`,
      isNew: s.new,
      label: s.new ? "new" : "",
    })),
  };
}

export function approve(client: Pick<APIClient, "approveJob">, jobId: string): Promise<Result<{ job: JobView }>> {
  return attempt(() => client.approveJob(jobId), (job) => ({ ok: true as const, job }));
}

/** The server refuses an empty note (invalid_note), so it is refused here first. */
export async function reject(
  client: Pick<APIClient, "rejectJob">,
  jobId: string,
  note: string
): Promise<Result<{ job: JobView }>> {
  const n = note.trim();
  if (n === "") return { ok: false, message: REJECT_NO_NOTE_MESSAGE };
  return attempt(() => client.rejectJob(jobId, n), (job) => ({ ok: true as const, job }));
}

// ---- cancel and run queue ----

export function canCancel(job: JobView): boolean {
  return job.state === "queued" || job.state === "clarifying" || job.state === "waiting_for_you";
}

export function cancel(client: Pick<APIClient, "cancelJob">, jobId: string): Promise<Result<{ job: JobView }>> {
  return attempt(() => client.cancelJob(jobId), (job) => ({ ok: true as const, job }));
}

export function showRunQueue(queueMode: QueueMode): boolean {
  return queueMode === "run_on_my_word";
}

export function runQueue(
  client: Pick<APIClient, "runQueue">
): Promise<Result<{ response: RunQueueResponse }>> {
  return attempt(() => client.runQueue(), (response) => ({ ok: true as const, response }));
}

// ---- live updates ----

export type PollUpdate<T> = { ok: true; value: T } | { ok: false; message: string };

export interface JobPollerOptions<T> {
  load: () => Promise<T>;
  onUpdate: (r: PollUpdate<T>) => void;
  intervalMs?: number;
  timers?: { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout };
}

export function createJobPoller<T>(opts: JobPollerOptions<T>): { start(): void; stop(): void } {
  const intervalMs = opts.intervalMs ?? 2000;
  const timers = opts.timers ?? { setTimeout, clearTimeout };
  let running = false;
  let generation = 0;
  let handle: ReturnType<typeof setTimeout> | null = null;

  async function tick(gen: number): Promise<void> {
    let result: PollUpdate<T>;
    try {
      result = { ok: true, value: await opts.load() };
    } catch (e) {
      result = { ok: false, message: describeError(e) };
    }
    if (!running || gen !== generation) return;
    opts.onUpdate(result);
    handle = timers.setTimeout(() => {
      handle = null;
      void tick(gen);
    }, intervalMs);
  }

  return {
    start() {
      if (running) return;
      running = true;
      generation++;
      void tick(generation);
    },
    stop() {
      running = false;
      generation++;
      if (handle !== null) {
        timers.clearTimeout(handle);
        handle = null;
      }
    },
  };
}
