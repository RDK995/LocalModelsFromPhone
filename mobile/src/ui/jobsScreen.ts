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
  SignOffApproveResponse,
  SignOffView,
} from "@shared/api";
import type { APIClient } from "@/api/client";
import { ServerError } from "@/api/client";
import { describeError } from "@/api/errorMessages";
import { loadJob } from "./jobDelete";

export const JOB_STATE_LABELS: Record<JobState, string> = {
  clarifying: "Clarifying",
  waiting_for_you: "Waiting for you",
  getting_ready: "Getting ready",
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

/** FR256: a job waiting for the owner's answer to a task question says so in its own words. */
function stateLabelFor(job: JobView): string {
  if (job.state === "waiting_for_you" && job.waiting_for === "task_question") return "Waiting for you: a question";
  return JOB_STATE_LABELS[job.state];
}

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

export async function attempt<T, R>(call: () => Promise<T>, wrap: (v: T) => R): Promise<R | { ok: false; message: string }> {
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
    stateLabel: stateLabelFor(j),
  }));
}

// ---- new job ----

export function readyProjectChoices(projects: Project[]): string[] {
  return projects.filter((p) => p.state === "ready").map((p) => p.name);
}

/**
 * FR89, FR90: the project list is asked for only after the phone's token is
 * set on the client (the Mac answers 401 without it).
 */
export async function loadProjectsWithToken(
  client: Pick<APIClient, "setToken" | "listProjects">,
  getToken: () => Promise<string | null>
): Promise<Result<{ projects: Project[] }>> {
  try {
    const token = await getToken();
    if (token) client.setToken(token);
    const projects = await client.listProjects();
    return { ok: true, projects };
  } catch (e) {
    return { ok: false, message: describeError(e) };
  }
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
    stateLabel: stateLabelFor(job),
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

/** FR66: the owner sees "new" / "keeps working", never the raw wire value; a missing label (older server) is "new". */
export function scenarioLabelText(label: "new" | "keeps_working" | undefined): string {
  return label === "keeps_working" ? "keeps working" : "new";
}

/** The latest proposal still waiting for the owner, if the job is at approval. */
function openProposal(job: JobView): JobView["proposals"][number] | null {
  if (job.waiting_for !== "approval") return null;
  const open = job.proposals.filter((p) => p.decision === null);
  return open[open.length - 1] ?? null;
}

export function pendingProposal(job: JobView): PendingProposal | null {
  const p = openProposal(job);
  if (!p) return null;
  const steps = p.plain_text.steps.map((s) => ({
    text: `${s.keyword} ${s.text}`,
    isNew: s.new,
    label: s.new ? "new" : "",
  }));
  const scenarios = p.proposal?.scenarios ?? [];
  const heading = (sc: (typeof scenarios)[number]) => ({
    text: `Scenario: ${sc.name} \u2014 ${scenarioLabelText(sc.label)}`,
    isNew: false,
    label: "",
  });
  const counts = scenarios.map((sc) => (sc.given?.length ?? 0) + (sc.when?.length ?? 0) + (sc.then?.length ?? 0));
  if (scenarios.length > 0 && counts.reduce((a, b) => a + b, 0) === steps.length) {
    const lines: PendingProposal["lines"] = [];
    let at = 0;
    scenarios.forEach((sc, i) => {
      lines.push(heading(sc), ...steps.slice(at, at + counts[i]!));
      at += counts[i]!;
    });
    return { n: p.n, lines };
  }
  // unexpected shape: the scenario headings, then today's flat step list
  return { n: p.n, lines: [...scenarios.map(heading), ...steps] };
}

export interface ProposalLineBox {
  kind: "scenario" | "step";
  first: boolean;
  last: boolean;
}

const SCENARIO_HEADING = "Scenario: ";

/** FR129: where each proposal line sits in its scenario's box (a box starts at the first line and at every scenario heading). */
export function proposalLineBoxes(lines: PendingProposal["lines"]): ProposalLineBox[] {
  const isHeading = (i: number) => lines[i]!.text.startsWith(SCENARIO_HEADING);
  return lines.map((_, i) => ({
    kind: isHeading(i) ? ("scenario" as const) : ("step" as const),
    first: i === 0 || isHeading(i),
    last: i === lines.length - 1 || isHeading(i + 1),
  }));
}

export interface ReviewObjectionModel {
  heading: string;
  lines: string[];
}

/** FR78 (A): the reviewer's objection to the latest proposal, shown above approve/reject; null when there is none. */
export function reviewObjection(job: JobView): ReviewObjectionModel | null {
  const reasons = openProposal(job)?.review_objection?.reasons;
  if (!reasons) return null;
  return {
    heading: "The reviewer still objects:",
    lines: reasons.map((r) => `${r.scenario}: ${r.reason}`),
  };
}

export interface SentBackNoteModel {
  heading: string;
  lines: string[];
}

/** FR67 (amended 2026-10-20): the checks sent back for mislabelled scenarios, shown with the re-offered proposal; null when there is none. */
export function sentBackNote(job: JobView): SentBackNoteModel | null {
  const reasons = openProposal(job)?.sent_back?.reasons;
  if (!reasons || reasons.length === 0) return null;
  return {
    heading: "The checks were sent back and proposed again:",
    lines: reasons.map((r) => `${r.scenario}: ${r.reason}`),
  };
}

/** FR131 (M63ze): the checks sent back because tests could not be written for them, shown above the rewritten checks; null when there is none. */
export function untestableNote(job: JobView): SentBackNoteModel | null {
  const untestable = openProposal(job)?.untestable_note;
  if (!untestable) return null;
  return { heading: untestable.note, lines: untestable.reasons };
}

/** FR67 (amended 2026-10-23): one locked check sent back for rewriting, as it appears in JobView.locked_check_send_backs (oldest first). */
export interface LockedCheckSendBackView {
  at: string;
  task: number;
  scenario: string;
  reason: string;
  output: string;
  worker_reason: string;
  replaced_files: string[];
  discarded_commits: Array<{ sha: string; subject: string }>;
}

/** The job view with the FR67 locked-check send-backs (the shared JobView type does not carry them yet). */
export type LockedCheckJobView = JobView & { locked_check_send_backs?: LockedCheckSendBackView[] };

/** FR67 (amended 2026-10-23): the checks sent back for rewriting, shown on the job screen with no owner action; null when there are none. */
export function lockedCheckSentBackNote(job: LockedCheckJobView): SentBackNoteModel | null {
  const sendBacks = job.locked_check_send_backs;
  if (!sendBacks || sendBacks.length === 0) return null;
  return {
    heading: "The checks were sent back to be rewritten:",
    lines: sendBacks.map((s) => s.reason),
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

// ---- package requests, stop, resume, throw away, send back (FR70-FR75) ----

export const SEND_BACK_NO_NOTE_MESSAGE = "Say what to change before sending it back.";
export const THROW_AWAY_PROMPT =
  "Throw this job away? The work and its branch will be deleted, and this can't be undone.";

export type ActionResult = Result<{ job: JobView }> | { ok: false; needsConfirm: true; message: string };

/** An FR6 "reply being written" warning arrives as a ServerError with this code; the screen asks again with confirm. */
async function act(call: () => Promise<JobView>): Promise<ActionResult> {
  try {
    return { ok: true, job: await call() };
  } catch (e) {
    if (e instanceof ServerError && e.code === "confirmation_required") {
      return { ok: false, needsConfirm: true, message: describeError(e) };
    }
    return { ok: false, message: describeError(e) };
  }
}

export interface PendingPackage {
  package: string;
  version: string;
  registry: "npm" | "PyPI";
  reason: string;
}

export function pendingPackage(job: JobView): PendingPackage | null {
  if (job.waiting_for !== "package") return null;
  const reqs = job.package_requests ?? [];
  const p = reqs[reqs.length - 1];
  if (!p || p.decision !== null) return null;
  return { package: p.package, version: p.version, registry: p.registry === "pypi" ? "PyPI" : "npm", reason: p.reason };
}

/** FR255: the packages added at once without asking, as one line in request order, or null when there are none. */
export function autoAddedPackages(job: JobView): string | null {
  const added = (job.package_requests ?? []).filter((p) => p.decision?.kind === "auto_allowed").map((p) => `${p.package} ${p.version}`);
  return added.length > 0 ? `Added automatically: ${added.join(", ")}` : null;
}

export function allowPackage(
  client: Pick<APIClient, "allowPackage">,
  jobId: string,
  confirm?: boolean
): Promise<ActionResult> {
  return act(() => client.allowPackage(jobId, confirm));
}

export function carryOn(
  client: Pick<APIClient, "carryOnJob">,
  jobId: string,
  confirm?: boolean
): Promise<ActionResult> {
  return act(() => client.carryOnJob(jobId, confirm));
}

export function refusePackage(
  client: Pick<APIClient, "refusePackage">,
  jobId: string,
  confirm?: boolean
): Promise<ActionResult> {
  return act(() => client.refusePackage(jobId, confirm));
}

/** FR256: the task question the worker asked, still waiting for the owner's choice. */
export interface PendingTaskQuestion {
  taskNumber: number;
  question: string;
  askedAt: string;
  options: string[];
}

export function pendingTaskQuestion(job: JobView): PendingTaskQuestion | null {
  if (job.state !== "waiting_for_you" || job.waiting_for !== "task_question") return null;
  const q = job.task_question;
  if (!q || q.decision !== null) return null;
  return { taskNumber: q.task + 1, question: q.question, askedAt: q.at, options: q.options };
}

/** FR256: send the owner's chosen option (its index) for the task question. */
export function answerTaskQuestion(
  client: Pick<APIClient, "answerTaskQuestion">,
  jobId: string,
  choice: number,
  confirm?: boolean
): Promise<ActionResult> {
  return act(() => client.answerTaskQuestion(jobId, choice, confirm));
}

/** FR256: a send that failed for a reason other than "reply being written"; `job` is the reloaded job when the reload worked. */
export type TaskAnswerResult = ActionResult | { ok: false; message: string; job?: JobView };

/** Sends the choice; on a plain failure re-loads the job so the card matches the server, keeping the send's own message. */
export async function sendTaskAnswer(
  client: Pick<APIClient, "answerTaskQuestion" | "getJob">,
  jobId: string,
  choice: number,
  confirm?: boolean
): Promise<TaskAnswerResult> {
  const result = await answerTaskQuestion(client, jobId, choice, confirm);
  if (result.ok || "needsConfirm" in result) return result;
  try {
    const loaded = await loadJob(client, jobId);
    if (loaded.kind === "job") return { ok: false, message: result.message, job: loaded.job };
  } catch {
    // the reload failing must not hide the send's message
  }
  return { ok: false, message: result.message };
}

/** FR84: a pending request to replace a library step's code. */
export interface PendingLibraryStep {
  step: string;
  where: string;
  reason: string;
  oldCode: string;
  newCode: string;
}

export function pendingLibraryStep(job: JobView): PendingLibraryStep | null {
  if (job.waiting_for !== "library_step") return null;
  const reqs = job.library_step_requests ?? [];
  const r = reqs[reqs.length - 1];
  if (!r || r.decision !== null) return null;
  return { step: r.step, where: r.where, reason: r.reason, oldCode: r.old_code, newCode: r.new_code };
}

/** FR84: the old and new code are folded (hidden) until the owner unfolds them. */
export function libraryStepCode(
  req: PendingLibraryStep,
  unfolded: boolean
): { oldCode: string; newCode: string } | null {
  return unfolded ? { oldCode: req.oldCode, newCode: req.newCode } : null;
}

export function allowLibraryStep(
  client: Pick<APIClient, "allowLibraryStep">,
  jobId: string,
  confirm?: boolean
): Promise<ActionResult> {
  return act(() => client.allowLibraryStep(jobId, confirm));
}

export function refuseLibraryStep(
  client: Pick<APIClient, "refuseLibraryStep">,
  jobId: string,
  confirm?: boolean
): Promise<ActionResult> {
  return act(() => client.refuseLibraryStep(jobId, confirm));
}

export interface JobActions {
  stop: boolean;
  resume: boolean;
  throwAway: boolean;
  sendBack: boolean;
}

/**
 * Follows the Mac: each action is offered only when the Mac served `actions` saying it would accept it
 * (FR127). An older Mac serves none, so the state-only rule applies: stop only a running job; resume only
 * stopped or interrupted; send back stuck or ready; throw away those and holding jobs.
 */
export function jobActions(job: JobView): JobActions {
  if (job.actions !== undefined) {
    const a = job.actions;
    return { stop: a.stop, resume: a.resume, throwAway: a.throw_away, sendBack: a.send_back };
  }
  const s = job.state;
  const holding = s === "stopped" || s === "interrupted";
  const review = s === "stuck" || s === "ready_for_sign_off";
  return { stop: s === "running", resume: holding, throwAway: holding || review, sendBack: review };
}

export const CANT_SHOW_WAIT_TEXT =
  "This job is waiting for an answer, but this version of the app doesn't know how to show it.";

/** FR257: the safety-net card for a job waiting on something no other card shows. */
export interface CantShowWait {
  text: string;
  waitingSince: string;
  waitingFor: string;
  canCarryOn: boolean;
  canStop: boolean;
}

export function cantShowWait(job: JobView): CantShowWait | null {
  if (job.state !== "waiting_for_you") return null;
  if (
    pendingQuestions(job).length > 0 ||
    pendingProposal(job) !== null ||
    pendingPackage(job) !== null ||
    pendingLibraryStep(job) !== null ||
    pendingTaskQuestion(job) !== null
  ) {
    return null;
  }
  const waitingFor = String(job.waiting_for ?? "");
  return {
    text: CANT_SHOW_WAIT_TEXT,
    waitingSince: job.updated_at,
    waitingFor,
    canCarryOn: waitingFor !== "answers" && waitingFor !== "approval",
    canStop: jobActions(job).stop,
  };
}

export const STUCK_FEATURE_LINE =
  "This job belongs to its feature and got stuck before its work started. Open the feature to try again.";

/** FR127: a feature job stuck before it had a work space is retried from its feature; null for every other job. */
export function stuckFeatureJobLink(
  job: Pick<JobView, "feature" | "state" | "work_started">
): { line: string; featureId: string } | null {
  if (job.feature === undefined || job.state !== "stuck" || job.work_started !== false) return null;
  return { line: STUCK_FEATURE_LINE, featureId: job.feature.id };
}

export interface StuckModel {
  failingCheck: string;
  output: string;
  tried: string[];
}

export function stuckView(job: JobView): StuckModel | null {
  if (job.state !== "stuck" || !job.stuck) return null;
  const c = job.stuck.failing_check;
  return {
    failingCheck: c === null ? "" : (CHECK_LABELS[c] ?? c),
    output: job.stuck.output.trim(),
    tried: job.stuck.steps_tried,
  };
}

export function stop(client: Pick<APIClient, "stopJob">, jobId: string): Promise<Result<{ job: JobView }>> {
  return attempt(() => client.stopJob(jobId), (job) => ({ ok: true as const, job }));
}

export function resume(client: Pick<APIClient, "resumeJob">, jobId: string, confirm?: boolean): Promise<ActionResult> {
  return act(() => client.resumeJob(jobId, confirm));
}

/** The server refuses an empty note (invalid_note), so it is refused here first. */
export async function sendBack(
  client: Pick<APIClient, "sendBackJob">,
  jobId: string,
  note: string,
  confirm?: boolean
): Promise<ActionResult> {
  const n = note.trim();
  if (n === "") return { ok: false, message: SEND_BACK_NO_NOTE_MESSAGE };
  return act(() => client.sendBackJob(jobId, n, confirm));
}

export function throwAwayPrompt(_job: JobView): string {
  return THROW_AWAY_PROMPT;
}

/** The only path to throwAwayJob; the screen calls it after the owner agrees to the prompt. */
export function confirmThrowAway(
  client: Pick<APIClient, "throwAwayJob">,
  jobId: string,
  confirmReply?: boolean
): Promise<ActionResult> {
  return act(() => client.throwAwayJob(jobId, confirmReply ? { confirm: true, confirmReply: true } : { confirm: true }));
}

// ---- sign-off ----

export interface SignOffModel {
  scenarios: Array<{ name: string; passed: boolean; line: string }>;
  checks: Array<{ command: string; exitStatus: number; line: string }>;
  files: Array<{
    path: string;
    added: number;
    removed: number;
    line: string;
    diffLines: Array<{ text: string; kind: "add" | "remove" | "context" | "header" }>;
  }>;
}

export function signOffLabels(model: SignOffModel): { scenarios: string; checks: string } {
  const count = (n: number, passed: number, name: string): string =>
    passed === n ? `${name} \u00b7 ${n} PASSED` : `${name} \u00b7 ${passed} OF ${n} PASSED`;
  return {
    scenarios: count(
      model.scenarios.length,
      model.scenarios.filter((s) => s.passed).length,
      "SCENARIOS",
    ),
    checks: count(
      model.checks.length,
      model.checks.filter((c) => c.exitStatus === 0).length,
      "PROJECT CHECKS",
    ),
  };
}

export function resultMark(passed: boolean): string {
  return passed ? "\u2713" : "\u2715";
}

function classifyDiffLine(text: string): "add" | "remove" | "context" | "header" {
  if (text.startsWith("+++") || text.startsWith("---") || text.startsWith("@@") || text.startsWith("diff ")) return "header";
  if (text.startsWith("+")) return "add";
  if (text.startsWith("-")) return "remove";
  return "context";
}

export function toSignOffView(view: SignOffView): SignOffModel {
  return {
    scenarios: view.scenarios.map((s) => ({
      name: s.name,
      passed: s.result === "passed",
      line: `${s.name} (${scenarioLabelText(s.label)}) \u2014 ${s.result}`,
    })),
    checks: view.checks.map((c) => ({
      command: c.command,
      exitStatus: c.exit_status,
      line: `${c.command}: ${c.exit_status === 0 ? "passed" : `failed (exit ${c.exit_status})`}`,
    })),
    files: view.files.map((f) => ({
      path: f.path,
      added: f.added,
      removed: f.removed,
      line: `+${f.added} \u2212${f.removed}`,
      diffLines: f.diff.split("\n").map((text) => ({ text, kind: classifyDiffLine(text) })),
    })),
  };
}

export function loadSignOff(
  client: Pick<APIClient, "getSignOff">,
  jobId: string
): Promise<Result<{ signOff: SignOffView }>> {
  return attempt(() => client.getSignOff(jobId), (signOff) => ({ ok: true as const, signOff }));
}

export function approveSignOff(
  client: Pick<APIClient, "approveSignOff">,
  jobId: string
): Promise<Result<{ job: SignOffApproveResponse; branch: string | null }>> {
  return attempt(() => client.approveSignOff(jobId), (job) => ({ ok: true as const, job, branch: job.branch }));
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
