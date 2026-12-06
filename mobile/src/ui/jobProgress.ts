/**
 * M51zzzg-T1 (FR93): the Job screen's progress pop-up, as pure logic.
 * `progressButtonShown` says whether the state line is a button; `jobCommentary` builds the read-only running commentary
 * (plain sentences, newest first) from the job record the phone already holds. It is built by code: no model call, no network.
 */

import type { JobState, JobView } from "@shared/api";
import { STAGE_LABELS } from "./jobsScreen";

/** FR93: the state line is a progress button only while the job is clarifying or running. */
export function progressButtonShown(state: JobState): boolean {
  return state === "clarifying" || state === "running";
}

export interface CommentaryLine {
  at: string;
  text: string;
}

const CHECK_WORDS: Record<string, string> = {
  lint: "the lint check",
  typecheck: "the type check",
  unit_tests: "the unit tests",
  scenarios: "the scenarios",
  package_install: "the package install",
};

/** A plain sentence: first letter capital, one full stop at the end, no line breaks. */
function sentence(raw: string): string {
  let t = raw.replace(/\s+/g, " ").trim().replace(/[.!?:;,\s]+$/, "");
  if (t === "") t = "Something happened";
  return t.charAt(0).toUpperCase() + t.slice(1) + ".";
}

/** The first line of a detail, trimmed; "" when there is none. */
function firstLine(detail: string | undefined): string {
  return (detail ?? "").split("\n")[0].trim();
}

/** Words of an unknown kind: underscores turned into spaces. */
function words(kind: string): string {
  return kind.replace(/_/g, " ").trim();
}

function withDetail(base: string, detail: string | undefined): string {
  const d = firstLine(detail);
  return d === "" ? base : `${base}: ${d}`;
}

type TaskStage = NonNullable<JobView["task_stages"]>[number];

/**
 * FR118: the sentence for one red/green/refactor stage result, naming the task by its number (plan index + 1).
 * A failed red or green stage carries its first detail line; with no detail the sentence ends at "sent back".
 * Returns null for a stage and result pair that has no sentence.
 */
function stageText(s: TaskStage): string | null {
  const who = `Task ${s.task + 1}`;
  const d = firstLine(s.detail);
  const sentBack = (stage: string) => (d === "" ? `${who}: ${stage}, sent back` : `${who}: ${stage}, sent back - ${d}`);
  switch (`${s.stage}:${s.result}`) {
    case "red:passed": return `${who}: red, the new test fails as expected`;
    case "red:failed": return sentBack("red");
    case "green:passed": return `${who}: green, the checks pass and the task is committed`;
    case "green:failed": return sentBack("green");
    case "refactor:kept": return `${who}: refactor, the tidy-up passed every check and was kept`;
    case "refactor:thrown_away": return `${who}: refactor, the tidy-up failed a check and was thrown away; the green commit stands`;
    case "refactor:unchanged": return `${who}: refactor, nothing to tidy`;
    default: return null;
  }
}

function eventText(kind: string, detail: string | undefined): string {
  const d = firstLine(detail);
  const n = /(\d+)/.exec(d)?.[1];
  const taskNo = /^task (\d+)/.exec(d)?.[1];
  switch (kind) {
    case "created": return "The job was created";
    case "questions_asked": return n ? `The AI asked you ${n} question${n === "1" ? "" : "s"}` : "The AI asked you questions";
    case "no_questions": return "The AI had no questions for you";
    case "answered": return "Your answers were sent";
    case "proposed": return "The AI proposed the checks";
    case "proposal_rejected": return "The AI's proposal could not be used, so it is trying again";
    case "rejected": return withDetail("You rejected the proposed checks", detail);
    case "not_agreed": return "The checks were not agreed, so the job stopped";
    case "scenario_review": return "The proposed scenarios were reviewed";
    case "worktree_created": return "A separate working copy of the project was made";
    case "feature_written": return "The checks were written to a file";
    case "red_gate": return /passed/.test(d) ? "The new checks failed first, as they should" : "The new checks were tried before any work and did not behave as expected";
    case "checks_frozen": return "The checks were locked";
    case "checks_sent_back": return "The checks were sent back to be proposed again";
    case "step_definition_review": return "The check code was reviewed";
    case "step_definitions_rejected": return "The check code was not good enough, so the AI is trying again";
    case "step_definitions_sent_back": return "The locked check code was sent back to be rewritten";
    case "step_definitions_redefinitions_removed": return "Duplicate step definitions were removed";
    case "step_definitions_unused_imports_removed": return "Unused imports were removed from the check code";
    case "step_file_checks": return /passed/.test(d) ? "The check code passed its tidy-up checks" : "The check code failed its tidy-up checks";
    case "step_files_frozen_change": return "The AI tried to change locked check files, so that attempt failed";
    case "step_match_check": return "The check code did not match the written steps, so that attempt failed";
    case "step_parameter_check": return "The check code had a step with the wrong inputs, so that attempt failed";
    case "step_trap_check": return "The check code had a known problem, so that attempt failed";
    case "plan_accepted": return n ? `The plan was accepted with ${n} task${n === "1" ? "" : "s"}` : "The plan was accepted";
    case "plan_rejected": return "The plan could not be used, so the AI is trying again";
    case "tasks_checked": return "All the tasks were checked";
    case "task_committed": return taskNo ? `Task ${taskNo} was finished and saved` : "A task was finished and saved";
    case "task_checked": return taskNo ? `Task ${taskNo} was checked` : "A task was checked";
    case "check_failed": return withDetail("A check failed", detail);
    case "task_retry": return withDetail("Trying the task again", detail);
    case "task_retry_fresh": return withDetail("Trying the task again from a fresh start", detail);
    case "task_split": return withDetail("The task was split into smaller tasks", detail);
    case "task_split_skipped": return withDetail("The task was not split", detail);
    case "task_question": return withDetail("The AI has a question about a task that keeps failing", detail);
    case "task_question_answered": return withDetail("Your answer about the failing task was sent", detail);
    case "worker_reply_cut_off": return "The AI's reply was cut off, so it is trying again";
    case "loop_guard": return "The AI was going round in circles, so it was stopped for this task";
    case "carried_on_without_answer": return withDetail("You carried on without an answer", detail);
    case "package_requested": return withDetail("The AI asked to add a package", detail);
    case "package_allowed": return withDetail("You allowed the package", detail);
    case "package_auto_allowed": return withDetail("The package was added automatically", detail);
    case "package_refused": return withDetail("You refused the package", detail);
    case "library_step_requested": return withDetail("The AI asked to replace a shared step", detail);
    case "library_step_allowed": return withDetail("You allowed the shared step to be replaced", detail);
    case "library_step_refused": return withDetail("You refused to replace the shared step", detail);
    case "library_step_refused_by_code": return withDetail("The request to replace a shared step was refused", detail);
    case "library_step_replaced": return withDetail("A shared step was replaced", detail);
    case "library_step_reapplied": return withDetail("A shared step replacement was applied again", detail);
    case "library_step_reapply_failed": return withDetail("A shared step replacement could not be applied again", detail);
    case "fix_round_restored": return "The work went back to where the fix round began";
    case "fix_round_restore_failed": return "The work could not go back to where the fix round began";
    case "ready_for_sign_off": return "The job is ready for your sign-off";
    case "sent_back": return withDetail("You sent the job back for changes", detail);
    case "approved": return "You approved the job";
    case "thrown_away": return "The job was thrown away";
    case "stopped": return "You stopped the job";
    case "resumed": return "The job was started again";
    case "cancelled": return "The job was cancelled";
    case "interrupted": return withDetail("The job was interrupted", detail);
    case "stuck": return withDetail("The job is stuck", detail);
    case "start_refused": return withDetail("The job could not start", detail);
    default: return withDetail(words(kind).charAt(0).toUpperCase() + words(kind).slice(1), detail).replace(/_/g, " ");
  }
}

/**
 * The running commentary, newest first. Ties keep the order things were recorded, latest first. Read-only: the job is not changed.
 * Each fact has one source: a section of the record is told only when no event of the matching kind already tells it.
 */
export function jobCommentary(job: JobView): CommentaryLine[] {
  const out: Array<CommentaryLine> = [];
  const add = (at: string, text: string) => out.push({ at, text: sentence(text) });
  const events = job.events ?? [];
  const has = (...kinds: string[]) => events.some((e) => kinds.includes(e.kind));
  const created = job.created_at;

  if (!has("questions_asked") && (job.questions ?? []).length > 0) {
    const n = job.questions.length;
    add(created, `The AI asked you ${n} question${n === 1 ? "" : "s"}`);
  }
  for (const p of job.proposals ?? []) {
    if (!has("proposed")) add(p.at, `The AI proposed the checks (proposal ${p.n})`);
    if (p.decision?.kind === "approved") add(p.decision.at, `You approved proposal ${p.n}`);
    else if (p.decision?.kind === "rejected" && !has("rejected")) add(p.decision.at, withDetail(`You rejected proposal ${p.n}`, p.decision.note));
  }
  if (!has("package_requested", "package_allowed", "package_refused", "package_auto_allowed")) {
    for (const r of job.package_requests ?? []) {
      add(r.at, `The AI asked to add the ${r.registry} package ${r.package} ${r.version}: ${r.reason}`);
      if (r.decision) add(r.decision.at, `The package ${r.package} was ${r.decision.kind === "allow" ? "allowed" : r.decision.kind === "auto_allowed" ? "added automatically" : r.decision.kind === "refuse" ? "refused" : "left unanswered"}`);
    }
  }
  if (!has("library_step_requested", "library_step_allowed", "library_step_refused")) {
    for (const r of job.library_step_requests ?? []) {
      add(r.at, `The AI asked to replace a shared step: ${r.reason}`);
      if (r.decision) add(r.decision.at, `The request to replace the shared step was ${r.decision.kind === "allow" ? "allowed" : r.decision.kind === "unanswered" ? "left unanswered" : "refused"}`);
    }
  }
  if (!has("library_step_refused_by_code")) {
    for (const r of job.library_step_refusals ?? []) add(r.at, `A request to replace a shared step was refused: ${r.reason}`);
  }
  const tq = job.task_question;
  if (tq && !has("task_question", "task_question_answered")) {
    add(tq.at, `The AI asked you about task ${tq.task + 1}: ${tq.question}`);
    if (tq.decision?.kind === "chosen") add(tq.decision.at, `You chose: ${tq.decision.option}`);
  }
  if (!has("task_split")) {
    for (const s of job.task_splits ?? []) add(s.at, `Task ${s.task + 1} was split into ${s.into.length} smaller task${s.into.length === 1 ? "" : "s"}`);
  }
  if (!has("step_definitions_sent_back")) {
    for (const s of job.locked_check_send_backs ?? []) add(s.at, `The locked check code for task ${s.task + 1} was sent back to be rewritten: ${s.reason}`);
  }
  const decisionEvent: Record<string, string> = { approve: "approved", send_back: "sent_back", throw_away: "thrown_away", resume: "resumed", stop: "stopped" };
  const decisionText: Record<string, string> = {
    approve: "You approved the job",
    send_back: "You sent the job back for changes",
    throw_away: "You threw the job away",
    resume: "You started the job again",
    stop: "You stopped the job",
  };
  for (const d of job.decisions ?? []) {
    if (!has(decisionEvent[d.kind])) add(d.at, d.kind === "send_back" ? withDetail(decisionText[d.kind], d.note) : decisionText[d.kind]);
  }

  for (const e of events) add(e.at, eventText(e.kind, e.detail));

  for (const c of job.checks ?? []) {
    const who = c.task === null ? "Final checks" : `Task ${c.task + 1}`;
    const what = CHECK_WORDS[c.check] ?? words(c.check);
    add(c.at, `${who}: ran ${what} (${c.command}) — ${c.exit_status === 0 ? "passed" : `failed (exit ${c.exit_status})`}`);
  }
  for (const s of job.task_stages ?? []) {
    const text = stageText(s);
    if (text !== null) add(s.at, text);
  }

  if (job.stage !== null && job.stage !== undefined) {
    const stage = STAGE_LABELS[job.stage] ?? words(job.stage);
    const total = job.plan?.tasks.length;
    const task = job.current_task !== null && job.current_task !== undefined ? ` on task ${job.current_task + 1}${total !== undefined ? ` of ${total}` : ""}` : "";
    add(job.updated_at, `Now: ${stage.charAt(0).toLowerCase() + stage.slice(1)}${task}`);
  }

  return out
    .map((line, i) => ({ line, i }))
    .sort((a, b) => (a.line.at < b.line.at ? 1 : a.line.at > b.line.at ? -1 : b.i - a.i))
    .map((x) => x.line);
}
