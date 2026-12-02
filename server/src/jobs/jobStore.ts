/**
 * Job records (FR65, component C16): one JSON file per job at <jobsDir>/<id>.json on the Mac.
 * Writes go to a temp file in the same directory and are renamed into place.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import type { Question } from "./jobQuestions";
import type { PackageRegistry } from "./packageInstall";
import type { PlainStep, Proposal, ProposedScenario } from "./scenarios";
import type { FrozenChecks } from "./stepDefinitions";
import type { CheckName, CheckRecord } from "./taskChecks";
import type { PlannedTask } from "./taskPlan";

export const DEFAULT_JOBS_DIR = join(homedir(), ".phone-models", "jobs");
export const DEFAULT_WORKTREES_DIR = join(homedir(), ".phone-models", "worktrees");

/** FR65: the states a job can show, and no others. */
export type JobState =
  | "clarifying"
  | "waiting_for_you"
  | "getting_ready"
  | "queued"
  | "running"
  | "stuck"
  | "ready_for_sign_off"
  | "approved"
  | "stopped"
  | "interrupted"
  | "not_agreed"
  | "thrown_away";

export interface JobAnswer {
  question: number;
  option?: number;
  text?: string;
  at: string;
}

export interface JobModelCall {
  at: string;
  step: string;
  model: string;
  duration_ms: number;
  outcome: "ok" | "invalid" | "error";
  detail?: string;
  /** M51g: the model's reply text, clipped to MODEL_REPLY_CLIP_CHARS (absent on old records). */
  reply?: string;
  /** M51g: full length of the reply text before clipping. */
  reply_chars?: number;
  /** M51g: true when `reply` was cut. */
  reply_clipped?: boolean;
  /** M51g: total length of thinking text received (0 when none). */
  thinking_chars?: number;
  /** M51h: true when the reply stopped at its output cap. */
  cut_off?: boolean;
  /** M51q: FR41's per-call fields, on step-definition review entries (null when Ollama did not return them). */
  think?: boolean;
  attempt?: number;
  load_duration?: number | null;
  prompt_eval_count?: number | null;
  prompt_eval_duration?: number | null;
  eval_count?: number | null;
  eval_duration?: number | null;
  /** M51zm: the whole request this call sent to Ollama, as sent and never clipped (absent on old records, and on a call that sent nothing). */
  request?: JobModelRequest;
}

/** M51zm: what a model call sent to Ollama. */
export interface JobModelRequest {
  model: string;
  messages: Array<{ role: string; content: string; tool_calls?: unknown[]; tool_name?: string }>;
  options?: Record<string, unknown>;
  think?: boolean;
  format?: unknown;
}

/** FR105: how a feature job's request came to be. */
export type RequestRewrite = { outcome: "rewritten" } | { outcome: "fell_back"; reason: string };

/** FR105: the fields a feature job made with the rewrite on carries from its first save. */
export interface FeatureJobRequestRecord {
  planned_request: string;
  request_rewrite: RequestRewrite;
  handoff_note: string;
}

export interface JobEvent {
  at: string;
  kind: string;
  detail?: string;
}

export interface JobProposal {
  n: number;
  at: string;
  proposal: Proposal;
  /** The rendered .feature text. */
  feature: string;
  plain_text: { text: string; steps: PlainStep[] };
  decision: { kind: "approved" | "rejected"; at: string; note?: string } | null;
  /** FR78 (A): the reviewer's objection to this proposal after the 3rd rewrite still failed review; absent when the review passed. */
  review_objection?: { reasons: Array<{ scenario: string; reason: string }> };
  /** FR67 (amended 2026-10-20): on a proposal offered again after the approved checks were sent back for mislabelled scenarios; absent otherwise. */
  sent_back?: MislabelSendBack;
  /**
   * FR67 (amended 2026-10-20): on an approved proposal whose checks were later sent back for mislabelled scenarios. Its decision
   * stays "approved" (a send-back is not an owner rejection, so the MAX_REJECTIONS count is unchanged); the number of proposals
   * carrying this marker is the job's mislabel send-back count, so it is persisted with the proposals.
   */
  checks_sent_back?: MislabelSendBack & { at: string };
  /**
   * FR131: on the approved proposal whose checks were sent back once because all of FR67's step-definition attempts failed. Its decision
   * stays "approved" (not an owner rejection); `reasons` are the per-attempt lines, `feature_checks` the job's feature checks before the
   * rewrite (a feature job only). It does not count toward the mislabel send-back cap.
   */
  untestable_sent_back?: { at: string; reasons: string[]; feature_checks?: ProposedScenario[] };
  /** FR131: on every proposal offered while the untestable send-back is open: a short plain-words note and why. */
  untestable_note?: { note: string; reasons: string[] };
  /** FR139: on every proposal offered after the job had a check removed as impossible to test: a short plain-words note and each removed scenario with the reviewer's reason. */
  removed_checks_note?: { note: string; removed: Array<{ scenario: string; reason: string }> };
}

/** FR67: a mislabel sign the red gate showed on two red-gate runs in a row. */
export type MislabelSign = "new_passed" | "keeps_working_failed";

/** FR67: why approved checks were sent back to the proposer; `output` is the trimmed red-gate output (at most 4000 characters). */
export interface MislabelSendBack {
  reasons: Array<{ scenario: string; sign: MislabelSign; reason: string }>;
  output: string;
}

export interface JobPlan {
  at: string;
  tasks: PlannedTask[];
}

/** A dependency the worker asked for (FR70) and the answer ("auto_allowed", FR255: a valid request the server allowed at once; "no_answer", FR257: the owner carried on without answering); the pending one (test-only pause) is the last with decision null. */
export interface PackageRequest {
  n: number;
  at: string;
  /** Index into plan.tasks of the task that asked. */
  task: number;
  registry: PackageRegistry;
  package: string;
  version: string;
  reason: string;
  /** "unanswered": the server restarted while the job waited for the answer (FR75). */
  decision: { kind: "allow" | "refuse" | "unanswered" | "auto_allowed" | "no_answer"; at: string } | null;
  /** The approved install, once it ran in the worktree. */
  install: { command: string; exit_status: number; output: string; timed_out: boolean } | null;
}

/** FR84: a request to replace a library step's definition while writing step definitions, and the owner's answer ("no_answer", FR257: the owner carried on without answering); the pending one is last with decision null. */
export interface LibraryStepRequest {
  n: number;
  at: string;
  /** The FR67 step-definition attempt during which the model asked. */
  attempt: number;
  step: string;
  pattern: string;
  /** The library file that defines the step. */
  where: string;
  reason: string;
  old_code: string;
  new_code: string;
  /** "refused_by_code": the job had already sent 2 requests to the owner, or the owner allowed it but the old definition could not then be found (both reached or would count as owner requests); "unanswered": the server restarted while waiting (FR75). Requests the server refuses by itself are in library_step_refusals, not here. */
  decision: { kind: "allow" | "refuse" | "refused_by_code" | "unanswered" | "no_answer"; at: string; reason?: string } | null;
}

/** FR84 (amended 2026-10-24): a library-step request the server refused by itself; it uses no FR67 attempt and does not count toward the 2 per job. */
export interface LibraryStepRefusal {
  n: number;
  at: string;
  /** The FR67 step-definition attempt during which the model asked. */
  attempt: number;
  kind: "unused_step" | "no_library_definition";
  step: string;
  /** The reason the model gave. */
  reason: string;
  /** The plain-words reason sent back to the model. */
  refusal: string;
}

/** FR71: the multiple-choice question asked when a task keeps failing; the owner answers with an option index, or carries on without answering ("no_answer", FR257). */
export interface TaskQuestion {
  at: string;
  /** Index into plan.tasks of the task that keeps failing. */
  task: number;
  question: string;
  options: string[];
  /** "unanswered": the server restarted while the job waited for the answer (FR75). */
  decision: { kind: "chosen"; at: string; choice: number; option: string } | { kind: "unanswered"; at: string } | { kind: "no_answer"; at: string } | null;
}

/** FR71: a task the planner split into smaller tasks; `into` replaced `original` at `task` in plan.tasks. */
export interface TaskSplit {
  at: string;
  task: number;
  original: PlannedTask;
  into: PlannedTask[];
}

/** FR71: why a job became stuck through the failing-task ladder, and what was tried. */
export interface StuckView {
  reason: string;
  /** The check whose failure was last seen, or null when the last failure did not come from a check. "red_gate" when the step definitions failed the red gate on every attempt (M51a). "scenario_proposal" when the scenario proposal gave no usable reply in MAX_PROPOSAL_ATTEMPTS attempts (M51d). */
  failing_check: CheckName | "red_gate" | "step_file_checks" | "step_definition_review" | "scenario_proposal" | null;
  /** Its trimmed output (or the failure reason when there was no check output). */
  output: string;
  steps_tried: string[];
}

/**
 * FR67 / FR71 (amended 2026-10-23): a task's retry and fresh retry both failed at the scenario check on the same approved scenario,
 * so the job's step definitions were sent back to be rewritten and the work started over. `reason` names the scenario and why;
 * `output` is the trimmed failure output (FR69); `worker_reason` is the worker's reason from its last finish ("" when it never
 * finished); `replaced_files` are the step-definition files that were replaced; `discarded_commits` are the task commits taken
 * off the job branch when it went back to its starting commit.
 */
export interface LockedCheckSendBack {
  at: string;
  task: number;
  scenario: string;
  reason: string;
  output: string;
  worker_reason: string;
  replaced_files: string[];
  discarded_commits: Array<{ sha: string; subject: string }>;
  /** The frozen-checks commit the replaced files were read from (absent in older records and when the checks had no commit). */
  frozen_commit?: string;
  /**
   * FR67 (amended 2026-10-24): set when the send-back fired during an FR72 fix round (or after an FR71 stuck send-back with a note):
   * the commit at which that round began. The rewrite runs (and its red gate is proven) at the job's starting commit, then the branch
   * goes back to this commit, keeping the work the owner already reviewed, and the rewritten files are committed on top of it.
   * Absent outside a fix round and in older records.
   */
  round_base?: string;
}

/** A job check: one of the task checks, or an approved package install (FR70). */
export type JobCheck = CheckRecord | (Omit<CheckRecord, "check"> & { check: "package_install" | "lockfile_sync" });

/** FR257: every value the route `POST /v1/jobs/{id}/carry-on` must handle. */
export const WAITING_FOR_VALUES = ["answers", "approval", "package", "library_step", "task_question"] as const;
export type WaitingFor = (typeof WAITING_FOR_VALUES)[number];

export interface Job {
  id: string;
  project: string;
  request: string;
  state: JobState;
  waiting_for: WaitingFor | null;
  created_at: string;
  updated_at: string;
  questions: Question[];
  answers: JobAnswer[];
  proposals: JobProposal[];
  approved_scenarios: Omit<JobProposal, "n" | "at" | "decision"> | null;
  worktree: { path: string; branch: string; base_commit: string } | null;
  /** sha256 of the feature and step-definition files once the red gate passed (FR67). */
  frozen_checks: FrozenChecks | null;
  /** Unit tests that failed before the change and may not change afterwards (FR67); filled by M40b-T2. */
  protected_tests: Array<{ path: string; sha256: string }>;
  /** The task plan once accepted (FR68). */
  plan: JobPlan | null;
  /** Plans replaced by a send-back round (FR72), oldest first. */
  earlier_plans: JobPlan[];
  /** When the job last joined the queue (FR65); the queue runs earliest first. Null before approval. */
  queued_at: string | null;
  /** Where a running job is: "checking" (worktree and red gate), "planning", "working", "tasks_checked" or "final_checks"; null before it starts. */
  stage: string | null;
  /** Index into plan.tasks of the task being worked. */
  current_task: number | null;
  /** Every task check that ran, in order (FR69). */
  checks: JobCheck[];
  /** What the job changed, captured when it became ready for sign-off (FR72); null before then. */
  sign_off: {
    at: string;
    base_commit: string;
    head_commit: string;
    branch: string;
    files: Array<{ path: string; added: number; removed: number; sha256: string; diff: string }>;
  } | null;
  /** The owner's sign-off decisions (FR72), oldest first. */
  /** A send-back's `base_commit` (FR67, amended 2026-10-24) is the branch head the round starts from; absent on older records. */
  decisions: Array<{ kind: "approve" | "send_back" | "throw_away" | "resume" | "stop"; at: string; note?: string; base_commit?: string }>;
  /** Dependencies the worker asked for (FR70), oldest first. */
  package_requests: PackageRequest[];
  /** FR84: requests to replace a library step's definition, oldest first. */
  library_step_requests: LibraryStepRequest[];
  /** FR84: requests the server refused by itself, oldest first. */
  library_step_refusals: LibraryStepRefusal[];
  /** FR71: the latest question about a failing task; null when none was asked. */
  task_question: TaskQuestion | null;
  /** FR71: tasks split into smaller tasks, oldest first. */
  task_splits: TaskSplit[];
  /** FR71: set when the job became stuck through the failing-task ladder; null otherwise. */
  stuck: StuckView | null;
  /** FR87: setup work time so far (ms, the jobs service's clock), owner-wait, queued, stopped and interrupted time excluded; written when setup pauses or ends. Absent on older records (0). */
  setup_ms?: number;
  /** FR67 / FR71 (amended 2026-10-23): locked step definitions sent back to be rewritten, oldest first. Absent on older records ([]). */
  locked_check_send_backs?: LockedCheckSendBack[];
  /** FR96: when the job was deleted; absent unless deleted. The record is kept. */
  deleted_at?: string;
  /** FR104: set on a job made by a feature; its worktree starts from the feature branch. */
  feature?: { id: string; index: number; total: number; branch: string };
  /** FR107: on a feature job: the distinct step texts of the feature's checks, offered to its scenario proposal; absent when none. */
  feature_check_steps?: string[];
  /** FR113: on a feature job: its own feature checks, which its scenario proposal must carry word for word as new; absent when none. */
  feature_checks?: ProposedScenario[];
  /**
   * FR130: set when the scenario review failed one of this feature job's put-in feature checks for the provable-check rule (a reason
   * with `untestable: true`) before any proposal was approved. It opens FR131's untestable send-back at once (the feature checks are
   * rewritable) and counts as the job's one send-back. `reasons` are the review's reasons as "<scenario>: <reason>" lines (all reasons of
   * that verdict); `feature_checks` are the job's feature checks at that moment (the version before the rewrite).
   */
  untestable_review_sent_back?: { at: string; reasons: string[]; feature_checks: ProposedScenario[] };
  /**
   * FR139: each job-written scenario code removed from a proposal because the scenario review failed it with `untestable: true`
   * (or because a rewrite brought a removed scenario back): its name, the reviewer's reason and the review number. Per job; the
   * removals stay in force for every later review of the job.
   */
  removed_checks?: Array<{ scenario: string; reason: string; review: number }>;
  /**
   * M63zzi (FR155 part 1): each Given/When step that failed the red gate (given_when_error) with an error that is not a code crash, with the
   * error's first line, in the order seen, without duplicates. A later proposal holding one of these steps as a Given or When is rejected:
   * what the job itself creates cannot be a Given.
   */
  red_gate_given_errors?: Array<{ step: string; error: string }>;
  /** FR105: on a feature job made with the rewrite on: the plan's request (`request` is the rewritten one, or the same on fallback). */
  planned_request?: string;
  /** FR105: whether the feature model rewrote the planned request or the planned request was used. */
  request_rewrite?: RequestRewrite;
  /** FR105: the handoff note the rewrite was given (also given to the job's question and scenario calls). */
  handoff_note?: string;
  /** FR128: on a feature job remade by try again with a note: the owner's note, given to every model call of this job; absent otherwise. */
  try_again_note?: string;
  /**
   * FR132: on a feature job remade by try again when an earlier try of the same planned job had owner-approved checks: that earlier
   * try's most recently approved set, taken by code at the job's scenario-proposal step instead of proposing. Removed once taken.
   */
  carried_checks?: { from_job: string; approved: NonNullable<Job["approved_scenarios"]> };
  /**
   * FR131 / FR132: on a job whose checks were carried from an earlier try (no approved proposal of its own to mark): set when all of
   * FR67's step-definition attempts failed on the carried checks and they went back once to the scenario proposer. Like a proposal's
   * `untestable_sent_back`, it opens the send-back (the feature checks are rewritable) and counts as the job's one send-back.
   */
  carried_checks_sent_back?: { at: string; reasons: string[]; feature_checks?: ProposedScenario[] };
  /**
   * FR132 / FR67: on a job whose checks were carried from an earlier try: the mislabel send-back (a scenario showed the same mislabel
   * sign on two red-gate runs in a row) recorded here because there is no approved proposal of its own to mark. It is what a proposal's
   * `checks_sent_back` is for an approved try: it counts toward MAX_MISLABEL_SEND_BACKS and feeds the next proposal and its review.
   */
  carried_checks_mislabel_sent_back?: MislabelSendBack & { at: string };
  /** FR118: "red_green" on a job made under the red/green rule; absent on jobs made before it (old rule). */
  task_rule?: "red_green";
  /** FR118: each stage's result for red/green tasks, oldest first (`task` is the 0-based plan index, `attempt` the FR71 attempt); absent on older records and on old-rule jobs. */
  task_stages?: Array<{ at: string; task: number; attempt: number; stage: "red" | "green" | "refactor"; result: "passed" | "failed" | "kept" | "thrown_away" | "unchanged"; detail: string }>;
  model_calls: JobModelCall[];
  events: JobEvent[];
}

export class JobStore {
  constructor(private readonly dir: string) {}

  private file(id: string): string {
    return join(this.dir, `${id}.json`);
  }

  save(job: Job): void {
    mkdirSync(this.dir, { recursive: true });
    const tmpPath = `${this.file(job.id)}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(job, null, 2) + "\n");
    renameSync(tmpPath, this.file(job.id));
  }

  /** The record, or null when there is none (or the id could not name a file). */
  load(id: string): Job | null {
    if (!/^[A-Za-z0-9-]+$/.test(id) || !existsSync(this.file(id))) return null;
    try {
      const job = JSON.parse(readFileSync(this.file(id), "utf-8")) as Job;
      job.worktree ??= null;
      job.frozen_checks ??= null;
      job.protected_tests ??= [];
      job.plan ??= null;
      job.earlier_plans ??= [];
      job.stage ??= null;
      job.queued_at ??= null;
      job.current_task ??= null;
      job.checks ??= [];
      job.sign_off ??= null;
      job.decisions ??= [];
      job.package_requests ??= [];
      job.library_step_requests ??= [];
      job.library_step_refusals ??= [];
      job.task_question ??= null;
      job.task_splits ??= [];
      job.stuck ??= null;
      job.locked_check_send_backs ??= [];
      return job;
    } catch {
      return null;
    }
  }

  /** All records, newest first. */
  list(): Job[] {
    if (!existsSync(this.dir)) return [];
    const jobs: Job[] = [];
    for (const name of readdirSync(this.dir)) {
      if (!name.endsWith(".json")) continue;
      const job = this.load(name.slice(0, -".json".length));
      if (job) jobs.push(job);
    }
    return jobs.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  }
}
