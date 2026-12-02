/**
 * Shared API types between server and mobile app
 */

export interface Model {
  name: string;
  size_bytes: number;
  tools: boolean;
  /** FR50: on the server's configured coding-model list; absent means false (e.g. an older server). */
  coding?: boolean;
  /** FR50: the suggested coding model; absent means false (e.g. an older server). */
  coding_suggested?: boolean;
}

export interface ResidentModel {
  name: string;
  loaded_by_server: boolean;
}

export type OperationKind = "idle" | "loading" | "unloading";

export interface Operation {
  kind: OperationKind;
  model?: string;
  error?: string;
  /**
   * Set alongside `error` for a failed LOAD (never set for an unload
   * failure, or by a server that predates this field): the plain-language
   * mapping (FR16, mobile/src/api/errorMessages.ts) uses this instead of
   * parsing `error`'s free text.
   */
  error_code?: "ollama_down" | "unknown_model" | "load_failed";
}

export interface Generation {
  id: string;
  model: string;
}

export interface StateResponse {
  models: Model[];
  resident: ResidentModel | null;
  operation: Operation;
  generation: Generation | null;
  /** FR34: the configured deep-research model name reported by the server. */
  deep_research_model: string;
}

export interface LoadRequest {
  name: string;
  confirm?: boolean;
}

export interface UnloadRequest {
  confirm?: boolean;
}

export interface ChatRequest {
  model: string;
  messages: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
  web?: boolean;
  deep_research?: boolean;
}

export interface OperationResponse {
  operation: Operation;
}

export type SSEEventType = "thinking" | "content" | "done" | "error" | "step" | "sources";

export interface SSEEvent {
  id: string;
  event: SSEEventType;
  data: string;
}

export interface ThinkingEvent {
  text: string;
}

export interface ContentEvent {
  text: string;
}

export interface DoneEvent {
  status: "complete" | "cancelled";
  model: string;
  eval_count: number;
  tokens_per_second: number;
  /** FR61: context window figure for this reply (absent on deep research, and when not known). */
  context?: { used: number; size: number };
  /** FR36: present on a deep research run's done event (status of the research, elapsed vs budget). */
  research?: {
    status: "complete" | "partial" | "failed";
    elapsed_ms: number;
    budget_ms: number;
  };
}

export interface StepEventData {
  step_id: string;
  kind: "search" | "read" | "continue" | "answer_now" | "plan" | "write" | "model";
  status: "started" | "done" | "failed" | "unavailable";
  query?: string;
  url?: string;
  detail?: string;
  /** FR36: on deep research steps, time since the run started and the run's budget. */
  elapsed_ms?: number;
  budget_ms?: number;
}

export interface SourcesEvent {
  items: Array<{ title: string; url: string; n?: number }>;
}

export interface ErrorEvent {
  code: string;
  message: string;
}

export interface ConfirmationRequiredError {
  reasons: Array<"reply_in_progress" | "not_loaded_by_server">;
}

export interface ErrorResponse {
  error: string;
  message?: string;
}

/** FR63: why a listed project cannot be used. */
export type ProjectRefusalReason = "unsupported_language" | "folder_missing" | "not_git_repository";

/** FR63: one entry of GET /v1/projects. */
export type Project =
  | { name: string; folder: string; language: string; state: "ready" }
  | {
      name: string;
      folder: string;
      language: string;
      state: "refused";
      reason: ProjectRefusalReason;
      message: string;
    };

export type ProjectState = Project["state"];

export interface ProjectsResponse {
  projects: Project[];
}

/** FR64: body of POST /v1/projects. */
export interface CreateProjectRequest {
  name: string;
  language: string;
}

/** FR64: 201 answer of POST /v1/projects. */
export interface CreateProjectResponse {
  project: Extract<Project, { state: "ready" }>;
}

/** FR65: the states a job can show. Mirrors server/src/jobs/jobStore.ts. */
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

/** FR94: a job's live AI words, from GET /v1/jobs/{id}/live. `words` is what the current or last model call has written so far. */
export interface JobLiveWords {
  job_id: string;
  in_flight: boolean;
  step: string | null;
  words: string;
}

/**
 * FR117: GET /v1/features/{id}/live, what the feature is doing in words right now. Memory only; never on any record.
 * `call`: a feature-model call is in flight; `step`, `thinking` and `words` are what has arrived so far.
 * `job`: no call, but the feature's current job has a model call in flight; `job_id`, its `step` and `words` (`thinking` is "").
 * `waiting`: neither; `waiting` is a plain sentence of what is happening, `step` is null, and `thinking` and `words` are always "".
 */
export interface FeatureLiveView {
  feature_id: string;
  kind: "call" | "job" | "waiting";
  step: string | null;
  thinking: string;
  words: string;
  job_id?: string;
  waiting?: string;
}

/** FR117: GET /v1/features/{id}/commentary, a plain-words commentary of everything the feature has done, newest first. */
export interface FeatureCommentaryResponse {
  feature_id: string;
  lines: string[];
}

/** FR97: one file a job changed, in GET /v1/jobs/{id}/files. `text` is false for a binary file. */
export interface JobChangedFile {
  path: string;
  added: number;
  removed: number;
  status: "added" | "modified" | "deleted";
  text: boolean;
}

/** FR97: GET /v1/jobs/{id}/files, for a ready_for_sign_off or approved job. */
export interface JobChangedFilesResponse {
  job_id: string;
  state: JobState;
  branch: string;
  base_commit: string;
  head_commit: string;
  files: JobChangedFile[];
}

/** FR97: one line of a changed file, in GET /v1/jobs/{id}/file?path=...; a removed line sits where it was removed. */
export interface JobFileLine {
  kind: "added" | "removed" | "unchanged";
  text: string;
}

/** FR97: GET /v1/jobs/{id}/file?path=..., one changed file whole. */
export interface JobFileView {
  job_id: string;
  path: string;
  status: "added" | "modified" | "deleted";
  lines: JobFileLine[];
}

/** FR62: how queued jobs start. */
export type QueueMode = "start_at_once" | "run_on_my_word";

export interface JobQuestionOption {
  label: string;
  suggested: boolean;
}

export interface JobQuestion {
  text: string;
  options: JobQuestionOption[];
}

/** One answer sent to POST /v1/jobs/{id}/answers. */
export interface JobAnswerInput {
  question: number;
  option?: number;
  text?: string;
}

export interface JobPlainStep {
  keyword: string;
  text: string;
  new: boolean;
}

export interface JobProposalView {
  n: number;
  at: string;
  feature: string;
  plain_text: { text: string; steps: JobPlainStep[] };
  /** FR66: the proposed scenarios; `label` is absent on a record from before labels (read as "new"). */
  proposal?: { scenarios: Array<{ name: string; label?: "new" | "keeps_working"; given: unknown[]; when: unknown[]; then: unknown[] }> };
  decision: { kind: "approved" | "rejected"; at: string; note?: string } | null;
  /** FR78 (A): present when the last rewrite still failed the scenario review; the reviewer's reasons, shown with the proposal. */
  review_objection?: { reasons: Array<{ scenario: string; reason: string }> };
  /** FR67 (amended 2026-10-20): present on a proposal offered again after the approved checks were sent back for mislabelled scenarios; shown with the proposal. */
  sent_back?: { reasons: Array<{ scenario: string; sign: "new_passed" | "keeps_working_failed"; reason: string }>; output: string };
  /** FR131 (M63ze): present on a proposal whose checks were sent back and rewritten because tests could not be written for them; `note` is the plain-words sentence, `reasons` one line per failed attempt. */
  untestable_note?: { note: string; reasons: string[] };
}

export interface JobCheckView {
  at: string;
  /** The task's index; null for the final run after the last task. */
  task: number | null;
  check: string;
  command: string;
  exit_status: number;
  output: string;
}

/** FR70: a dependency the worker asked for, as it appears in JobView.package_requests (oldest first; "auto_allowed" is FR255's valid request allowed at once; "no_answer" is FR257's owner carrying on without answering; the pending one (test-only pause) is last with decision null). */
export interface JobPackageRequest {
  n: number;
  at: string;
  /** Index into plan.tasks of the task that asked. */
  task: number;
  registry: "npm" | "pypi";
  package: string;
  version: string;
  reason: string;
  decision: { kind: "allow" | "refuse" | "unanswered" | "auto_allowed" | "no_answer"; at: string } | null;
  install: { command: string; exit_status: number; output: string; timed_out: boolean } | null;
}

/** FR84: a request to replace a library step's definition, as it appears in JobView.library_step_requests (oldest first; "no_answer" is FR257's owner carrying on without answering; the pending one is last with decision null). */
export interface JobLibraryStepRequest {
  n: number;
  at: string;
  /** The step-definition attempt during which the model asked. */
  attempt: number;
  step: string;
  pattern: string;
  where: string;
  reason: string;
  old_code: string;
  new_code: string;
  decision: { kind: "allow" | "refuse" | "refused_by_code" | "unanswered" | "no_answer"; at: string; reason?: string } | null;
}

/** FR71: why a job became stuck, as JobView.stuck. */
export interface JobStuckView {
  reason: string;
  /** The check whose failure was last seen, or null. */
  failing_check: string | null;
  /** Its trimmed output (or the failure reason). */
  output: string;
  steps_tried: string[];
}

/** FR71: the multiple-choice question about a task that keeps failing, as JobView.task_question ("no_answer" is FR257's owner carrying on without answering). */
export interface JobTaskQuestion {
  at: string;
  task: number;
  question: string;
  options: string[];
  decision: { kind: "chosen"; at: string; choice: number; option: string } | { kind: "unanswered"; at: string } | { kind: "no_answer"; at: string } | null;
}

/** FR72: 200 answer of GET /v1/jobs/{id}/sign-off. */
export interface SignOffView {
  branch: string;
  base_commit: string;
  head_commit: string;
  scenarios: Array<{ name: string; label?: "new" | "keeps_working"; result: "passed" | "failed" }>;
  checks: JobCheckView[];
  files: Array<{ path: string; added: number; removed: number; sha256: string; diff: string }>;
}

/** 200 answer of POST /v1/jobs/{id}/sign-off/approve: the job plus the branch holding the work. */
export type SignOffApproveResponse = JobView & { branch: string | null };

/** FR127: which owner actions the Mac would accept for a job as it stands now (the same rules its refusals use). */
export interface JobActionsView {
  send_back: boolean;
  throw_away: boolean;
  delete: boolean;
  stop: boolean;
  resume: boolean;
}

/** The parts of the server's Job the phone reads (FR65, FR66); extra server fields are ignored. */
export interface JobView {
  id: string;
  project: string;
  request: string;
  state: JobState;
  waiting_for: "answers" | "approval" | "package" | "library_step" | "task_question" | null;
  created_at: string;
  updated_at: string;
  questions: JobQuestion[];
  answers: Array<JobAnswerInput & { at: string }>;
  proposals: JobProposalView[];
  plan: { at: string; tasks: unknown[] } | null;
  queued_at: string | null;
  stage: string | null;
  current_task: number | null;
  checks: JobCheckView[];
  /** FR70: dependencies the worker asked for, oldest first. */
  package_requests?: JobPackageRequest[];
  library_step_requests?: JobLibraryStepRequest[];
  /** FR84: library-step requests the server refused by itself (not owner requests; they do not count toward the 2 per job). */
  library_step_refusals?: Array<{ n: number; at: string; attempt: number; kind: "unused_step" | "no_library_definition"; step: string; reason: string; refusal: string }>;
  /** FR71: the latest question about a failing task; null when none. */
  task_question?: JobTaskQuestion | null;
  /** FR71: set when the job became stuck through the failing-task ladder. */
  stuck?: JobStuckView | null;
  /** FR127: the actions the Mac would accept for this job now; served on every job body, never stored. */
  actions?: JobActionsView;
  /** FR127: true once the job has a work space (worktree); false for a job that got stuck before one was made. */
  work_started?: boolean;
  /** FR228 (1): for a queued job that has not started, what holds the queue (a plain sentence); null otherwise. Computed, never stored. */
  waiting_to_start_because?: string | null;
  /** FR96: when the job was deleted; absent unless deleted. Deleted jobs are left out of GET /v1/jobs. */
  deleted_at?: string;
  /** FR104: set on a job made by a feature; its worktree starts from the feature branch. */
  feature?: { id: string; index: number; total: number; branch: string };
  /** FR105: on a feature job made with the rewrite on: the plan's request (`request` is the rewritten one, or the same on fallback). */
  planned_request?: string;
  /** FR105: whether the feature model rewrote the planned request or the planned request was used. */
  request_rewrite?: { outcome: "rewritten" } | { outcome: "fell_back"; reason: string };
  /** FR105: the handoff note the rewrite was given. */
  handoff_note?: string;
  /** FR118: each stage's result for red/green tasks, oldest first (`task` is the 0-based plan index). */
  task_stages?: Array<{ at: string; task: number; attempt: number; stage: "red" | "green" | "refactor"; result: "passed" | "failed" | "kept" | "thrown_away" | "unchanged"; detail: string }>;
  /** FR93: what happened, oldest first (mirrors the server's JobEvent); the progress pop-up's commentary reads it. */
  events?: Array<{ at: string; kind: string; detail?: string }>;
  /** FR93: tasks split into smaller ones, oldest first; the commentary reads `task` and `into`. */
  task_splits?: Array<{ at: string; task: number; original: unknown; into: unknown[] }>;
  /** FR93: locked step definitions sent back to be rewritten, oldest first; the commentary reads `task` and `reason`; the full shape mirrors the server so it matches mobile's LockedCheckSendBackView. */
  locked_check_send_backs?: Array<{ at: string; task: number; scenario: string; reason: string; output: string; worker_reason: string; replaced_files: string[]; discarded_commits: Array<{ sha: string; subject: string }> }>;
  /** FR93: the owner's sign-off decisions, oldest first; the commentary reads them. */
  decisions?: Array<{ kind: "approve" | "send_back" | "throw_away" | "resume" | "stop"; at: string; note?: string }>;
}

/** 200 answer of GET /v1/jobs. Optional `?project=<name>` keeps only that project's jobs; deleted jobs (FR96) are never listed. */
export interface JobsListResponse {
  jobs: JobView[];
  queue_mode: QueueMode;
}

/** FR100: the states a feature moves through. */
export type FeatureState =
  | "asking"
  | "waiting_for_you"
  | "planning"
  | "waiting_for_plan_approval"
  | "running"
  | "paused"
  | "done"
  | "stopped"
  | "not_agreed";

/** FR101: one question the feature model asked, with the owner's answer once given. */
export interface FeatureQuestionView {
  question: string;
  options: Array<{ label: string; suggested: boolean }>;
  answer?: string;
  /** FR115: the 1-based round it was asked in; absent on older records. */
  round?: number;
}

/** FR103: a plan the feature model made. `checks` is the FR66 scenario object. */
export interface FeaturePlanView {
  too_big: false;
  title: string;
  jobs: Array<{ title: string; request: string; builds_on: number[] }>;
  checks: { feature: string; scenarios: unknown[] };
  checks_feature: string;
  checks_text: string;
  /** FR112: check_jobs[i] is the 1-based number of the job checks.scenarios[i] checks. Absent on plans made before FR112. */
  check_jobs?: number[];
  /** FR116: the 1-based numbers of the jobs that go ahead with no feature check (the owner carried on without the checks fix-up). */
  no_check_jobs?: number[];
}
/** FR103: the "too big" answer with a suggested split. */
export interface FeatureTooBigPlanView {
  too_big: true;
  reason: string;
  suggested_split: string[];
}

/** FR107: how one feature check fared on the feature branch's latest commit: passes, fails, or uses a step with no definition yet. */
export type FeatureCheckResult = "pass" | "fail" | "not_yet_runnable";
/** FR107: one run of a feature's checks against the feature branch's latest commit, after job `after_job`. */
export interface FeatureCheckRun {
  /** ISO time of the run. */
  at: string;
  /** The 1-based number of the job that had just been approved. */
  after_job: number;
  /** The feature branch's commit the checks ran against ("" when it could not be read). */
  commit: string;
  results: Array<{ name: string; result: FeatureCheckResult; detail?: string }>;
  passed: number;
  total: number;
  /** Exactly `${passed} of ${total} feature checks pass`. */
  summary: string;
}

/** FR100: a feature the owner asked for on a project. */
export interface FeatureView {
  id: string;
  project: string;
  language: string;
  description: string;
  title: string;
  state: FeatureState;
  /** FR101: the questions so far; the last one without an answer is the waiting one. Absent on older records. */
  questions?: FeatureQuestionView[];
  /** FR115: each round of questions asked, with its call and when it was answered. */
  question_rounds?: Array<{ round: number; at: string; call: Record<string, unknown> | null; answered_at?: string }>;
  /** FR115: how and when the questions ended. */
  questions_ended?: { at: string; by: "model" | "owner" | "round_limit"; round: number };
  /** FR115: only on GET /v1/features/{id}: the round waiting for answers. */
  waiting_round?: { round: number; questions: FeatureQuestionView[] };
  /** FR101: why the feature is paused, in words. */
  pause_reason?: string;
  /** FR101: true while the feature's model call waits for a running job (the Mac is busy). */
  waiting_for_mac?: boolean;
  /** FR103: the plan waiting for approval. */
  plan?: FeaturePlanView | FeatureTooBigPlanView;
  /** FR103: plans the owner rejected, each with the note. */
  plan_rejections?: Array<{ plan: FeaturePlanView | FeatureTooBigPlanView; note: string; /** FR108: when the owner rejected the plan (ISO time). */ at?: string }>;
  /** FR108: when the owner approved the plan (the `plan` is the approved list) (ISO time). */
  plan_approved_at?: string;
  /** FR104: the git branch made in the project folder when the plan was approved. */
  branch?: string;
  /** FR104: the project's commit the branch was made from. */
  base_commit?: string;
  /** FR104: the jobs made so far, in plan order. */
  jobs?: Array<{ id: string; title: string; /** FR108: how the job ended; approved, already done by earlier work (FR216), stuck, not agreed or thrown away. */ outcome?: "approved" | "already_done" | "stuck" | "not_agreed" | "thrown_away"; /** FR106: the 1-based plan job number; entries without it are at position + 1. */ index?: number; /** FR108: when the job ended (ISO time). */ ended_at?: string; /** FR133: in plain words, why this try stopped; not set on an approved job. */ stopped_reason?: string }>;
  /** FR108: every job made for the feature: the handoff note and the planned and rewritten request, with the time. */
  job_requests?: Array<{ index: number; job_id: string; planned_request: string; request_rewrite: { outcome: "rewritten" } | { outcome: "fell_back"; reason: string }; handoff_note: string; /** FR108: the exact request the job was made with (the planned request when the rewrite fell back). */ rewritten_request?: string; at: string }>;
  /** FR108 / FR112: every checks-call answer, accepted or refused, with the job list it was asked for. */
  checks_proposals?: Array<{ at: string; attempt: number; jobs: Array<{ title: string; request: string; builds_on: number[] }>; answer: unknown; accepted: boolean; detail?: string; /** FR112: set when the call was made for a re-plan: the number of the first re-planned job. */ replan_from?: number }>;
  /** FR108: every feature-model call: its FR41 log line (step, model, attempt, wall_ms, outcome, ...) with the time. */
  model_calls?: Array<{ at: string; line: Record<string, unknown> }>;
  /** FR106: the job that paused the feature (only when a feature job not finishing paused it). */
  paused_job?: { index: number; job_id: string; outcome: "stuck" | "not_agreed" | "thrown_away" };
  /** FR106: what the owner may do about the pause; "skip" only when no later job builds on the paused one. */
  pause_choices?: Array<"try_again" | "skip" | "replan" | "carry_on" | "stop">;
  /** FR116: the step that failed, set with a pause it applies to. */
  pause_step?: "questions" | "plan" | "re_plan" | "fast_forward" | "make_job" | "job" | "checks_fixup";
  /** FR116: the choice the pause suggests. FR254: "replan" for a planning clash. */
  pause_suggested?: "try_again" | "replan";
  /** FR116 / FR108: every choice the owner made about a pause, with the pause reason it answered. */
  pause_decisions?: Array<{ at: string; step: "questions" | "plan" | "re_plan" | "fast_forward" | "make_job" | "job" | "checks_fixup"; choice: "try_again" | "carry_on" | "stop"; reason?: string; note?: string }>;
  /** FR106 / FR108: the 1-based plan job numbers the owner skipped. */
  skipped_jobs?: number[];
  /** FR106: the re-plan being made or waiting for approval; jobs before `from_index` are kept, the rest replaced. */
  replan?: {
    from_index: number;
    reason: string;
    handoff_note: string;
    proposed?: FeaturePlanView["jobs"];
    /** FR112: the checks for the new jobs only, shown with `proposed`; `check_jobs[i]` is the job number of `proposal.scenarios[i]`. */
    proposed_checks?: { proposal: FeaturePlanView["checks"]; check_jobs: number[] };
    rejections: Array<{ proposed: FeaturePlanView["jobs"]; proposed_checks?: { proposal: FeaturePlanView["checks"]; check_jobs: number[] }; note: string; at: string }>;
    started_at: string;
  };
  /** FR106 / FR108: every approved re-plan: the jobs replaced and the jobs that replaced them. */
  replans?: Array<{ from_index: number; replaced: FeaturePlanView["jobs"]; with: FeaturePlanView["jobs"]; /** FR112: the checks the re-plan removed and the ones it added. */ checks_replaced?: unknown[]; checks_with?: unknown[]; approved_at: string }>;
  /** FR104: the 1-based number of the job the feature is on. */
  current_job?: number;
  /** FR104: exactly `job <n> of <m>`. */
  progress?: string;
  /** FR108: when the feature's last job was approved and the feature became done (ISO time). */
  done_at?: string;
  /** FR106 / FR108: when the owner stopped the feature (ISO time). */
  stopped_at?: string;
  /** FR107: every run of the feature's checks, oldest first (one after each approved job). */
  check_runs?: FeatureCheckRun[];
  /** FR220 (2): the planned checks run once on the project's commit when the plan's checks were accepted (after_job 0); kept apart from check_runs. */
  base_check_run?: FeatureCheckRun;
  /** FR107: the latest run's summary, exactly "n of m feature checks pass". */
  checks_progress?: string;
  created_at: string;
  updated_at: string;
}

/** Body of POST /v1/features/{id}/answers: an option label or the owner's own words. */
export interface AnswerFeatureQuestionRequest {
  /** FR115: one answer per question of the waiting round, in order. */
  answers?: string[];
  /** A round of one only (legacy). */
  answer?: string;
}

/** Body of POST /v1/features. */
export interface CreateFeatureRequest {
  project: string;
  description: string;
}

/** 200 answer of GET /v1/features, newest first. Optional `?project=<name>` keeps only that project's features. */
export interface FeaturesListResponse {
  features: FeatureView[];
}

/** 200 answer of POST /v1/jobs/run-queue. */
export interface RunQueueResponse {
  queue_mode: QueueMode;
  started: string | null;
  queued: string[];
}

/** FR96: 200 answer of POST /v1/jobs/delete-dead: how many dead jobs were deleted, and their ids. */
export interface DeleteDeadJobsResponse {
  deleted: number;
  ids: string[];
}
