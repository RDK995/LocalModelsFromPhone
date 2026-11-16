/**
 * FR117: the feature's running commentary: plain sentences about everything the feature has done, built by code (no model call)
 * from the feature record, newest first. Entries are ordered by their own ISO time; an entry with no time of its own takes the nearest
 * time the record gives for it. Ties keep record order with later entries first. Records from before any of the fields existed
 * give fewer sentences, never an error.
 */

import type { Feature } from "./featureStore";

interface Entry {
  at: string;
  text: string;
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
/** A free-text reason or note as the end of a sentence: a full stop is added unless it already ends in one. */
const end = (text: string): string => {
  const t = text.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

const CALL_WORDS: Record<string, string> = {
  feature_question: "thought of questions to ask",
  feature_plan: "made a plan",
  feature_checks: "wrote the feature checks",
  feature_rewrite: "rewrote a job's request",
};

const JOB_ENDINGS: Record<string, string> = {
  approved: "was approved",
  stuck: "got stuck",
  not_agreed: "was not agreed",
  thrown_away: "was thrown away",
  already_done: "was already done by earlier work",
};

const CHOICE_WORDS: Record<string, string> = {
  try_again: "You chose to try again.",
  carry_on: "You chose to carry on without it.",
  stop: "You chose to stop the feature.",
};

export function featureCommentary(feature: Feature): string[] {
  const entries: Entry[] = [];
  const created = feature.created_at;
  const add = (at: string | undefined, text: string) => entries.push({ at: at || created, text });

  add(created, `You asked for a feature: "${feature.title}".`);

  const rounds = feature.question_rounds ?? [];
  (feature.questions ?? []).forEach((q, i) => {
    if (q.server_answer === true) return; // FR242 (3): recorded by the server, never asked of the owner
    const round = rounds.find((r) => r.round === (q.round ?? i + 1));
    add(round?.at, `The feature model asked: "${q.question}"`);
    if (q.answer !== undefined) add(round?.answered_at ?? round?.at, `You answered "${q.answer}".`);
  });
  const ended = feature.questions_ended;
  if (ended) {
    const text =
      ended.by === "owner"
        ? "You said that's enough, so the questions ended."
        : ended.by === "round_limit"
          ? `The questions ended after round ${ended.round}, the most allowed.`
          : "The feature model had enough answers, so the questions ended.";
    add(ended.at, text);
  }

  const calls = feature.model_calls ?? [];
  for (const call of calls) {
    const line = call.line ?? {};
    const what = CALL_WORDS[String(line.step)] ?? "worked on the feature";
    const attempt = typeof line.attempt === "number" ? ` (try ${line.attempt})` : "";
    add(call.at, `The feature model ${what}${attempt} and that ${line.outcome === "ok" ? "worked" : "failed"}.`);
  }

  // The current plan has no time of its own: it is placed at the feature model's last plan call.
  if (feature.plan) {
    const planCalls = calls.filter((c) => c.line?.step === "feature_plan");
    const planAt = planCalls.length > 0 ? planCalls[planCalls.length - 1].at : undefined;
    const plan = feature.plan;
    add(
      planAt,
      plan.too_big
        ? `The feature model said the feature is too big: ${end(plan.reason)}`
        : `The feature model proposed the plan "${plan.title}" with ${plural(plan.jobs.length, "job")}.`
    );
  }
  for (const rejection of feature.plan_rejections ?? []) {
    const named = rejection.plan.too_big ? 'the "too big" answer' : `the plan "${rejection.plan.title}"`;
    add(rejection.at, rejection.note ? `You turned down ${named} with this note: "${rejection.note}".` : `You turned down ${named}.`);
  }
  if (feature.plan_approved_at) add(feature.plan_approved_at, "You approved the plan.");

  for (const proposal of feature.checks_proposals ?? []) {
    const name = proposal.fixup ? "The checks fix-up" : "The feature checks";
    if (proposal.accepted) add(proposal.at, `${name} ${proposal.fixup ? "was" : "were"} accepted.`);
    else add(proposal.at, `${name} ${proposal.fixup ? "was" : "were"} refused${proposal.detail ? `: ${end(proposal.detail)}` : "."}`);
  }

  for (const replan of feature.replans ?? []) {
    add(replan.approved_at, `Jobs from job ${replan.from_index} were re-planned: ${plural(replan.replaced?.length ?? 0, "job")} replaced by ${plural(replan.with?.length ?? 0, "job")}.`);
  }

  const jobs = feature.jobs ?? [];
  const requests = feature.job_requests ?? [];
  for (const request of requests) {
    const how =
      request.request_rewrite?.outcome === "rewritten"
        ? "was made, with its request rewritten"
        : request.request_rewrite?.outcome === "fell_back"
          ? "was made with its planned request, because the rewrite fell back"
          : "was made";
    add(request.at, `Job ${request.index} ${how}.`);
  }
  jobs.forEach((job, i) => {
    const index = job.index ?? i + 1;
    if (!requests.some((r) => r.job_id === job.id)) add(job.ended_at, `Job ${index} was made.`);
    const ending = job.outcome ? JOB_ENDINGS[job.outcome] : undefined;
    if (ending) add(job.ended_at ?? feature.updated_at, `Job ${index} ${ending}.`);
  });
  for (const n of feature.skipped_jobs ?? []) add(feature.updated_at, `Job ${n} was skipped.`);

  for (const run of feature.check_runs ?? []) add(run.at, `After job ${run.after_job}, ${run.summary}.`);

  for (const decision of feature.pause_decisions ?? []) {
    if (decision.reason) add(decision.at, `The feature paused: ${end(decision.reason)}`);
    add(decision.at, CHOICE_WORDS[decision.choice] ?? "You made a choice about the pause.");
  }
  if (feature.state === "paused" && feature.pause_reason) add(feature.updated_at, `The feature paused: ${end(feature.pause_reason)}`);

  if (feature.state === "not_agreed") add(feature.updated_at, "The plan was not agreed, so the feature ended.");
  if (feature.done_at) add(feature.done_at, "The feature is done.");
  if (feature.stopped_at) add(feature.stopped_at, "The feature was stopped.");

  // Oldest first by time (stable: record order), then reversed: newest first, later entries first among equal times.
  return entries
    .map((entry, order) => ({ entry, order }))
    .sort((a, b) => (a.entry.at < b.entry.at ? -1 : a.entry.at > b.entry.at ? 1 : a.order - b.order))
    .reverse()
    .map(({ entry }) => entry.text);
}
