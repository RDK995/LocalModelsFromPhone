import { describe, it, expect } from "bun:test";
import { featureCommentary } from "./featureCommentary";
import type { Feature } from "./featureStore";

/** M63r T3 / FR117: the feature's running commentary, built by code from its record, newest first. */

const at = (hhmmss: string) => `2026-10-20T${hhmmss}.000Z`;
const planJobs = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do ${i + 1}`, builds_on: [] as number[] }));
const plan = (title: string, jobs: number) =>
  ({ too_big: false, title, jobs: planJobs(jobs), checks: { feature_title: title, scenarios: [] }, checks_feature: "", checks_text: "" }) as unknown as NonNullable<Feature["plan"]>;
const base = (): Feature => ({
  id: "f1",
  project: "demo",
  language: "typescript",
  description: "Add a shout option",
  title: "Add a shout option",
  state: "asking",
  created_at: at("10:00:00"),
  updated_at: at("10:00:00"),
});

const rich: Feature = {
  ...base(),
  state: "done",
  updated_at: at("10:19:00"),
  questions: [{ question: "Loud or quiet?", options: [{ label: "Loud", suggested: true }, { label: "Quiet", suggested: false }], answer: "Loud", round: 1 }],
  question_rounds: [{ round: 1, at: at("10:02:00"), call: null, answered_at: at("10:03:00") }],
  questions_ended: { at: at("10:04:00"), by: "owner", round: 1 },
  model_calls: [
    { at: at("10:00:30"), line: { step: "feature_question", attempt: 1, outcome: "invalid" } },
    { at: at("10:01:00"), line: { step: "feature_question", attempt: 2, outcome: "ok" } },
    { at: at("10:05:00"), line: { step: "feature_plan", attempt: 1, outcome: "error" } },
    { at: at("10:06:00"), line: { step: "feature_plan", attempt: 2, outcome: "ok" } },
    { at: at("10:08:00"), line: { step: "feature_plan", attempt: 1, outcome: "ok" } },
    { at: at("10:08:10"), line: { step: "feature_checks", attempt: 1, outcome: "invalid" } },
    { at: at("10:08:20"), line: { step: "feature_checks", attempt: 2, outcome: "ok" } },
    { at: at("10:09:50"), line: { step: "feature_rewrite", attempt: 1, outcome: "ok" } },
    { at: at("10:12:50"), line: { step: "feature_rewrite", attempt: 1, outcome: "error" } },
  ],
  plan_rejections: [
    { plan: { too_big: true, reason: "Too much", suggested_split: [] }, note: "", at: at("10:06:30") },
    { plan: plan("Big one", 2), note: "Make it smaller", at: at("10:07:00") },
  ],
  plan: plan("Shout plan", 3),
  checks_proposals: [
    { at: at("10:08:30"), attempt: 1, jobs: [], answer: {}, accepted: false, detail: "Job 2 has no check" },
    { at: at("10:08:40"), attempt: 2, jobs: [], answer: {}, accepted: true },
    { at: at("10:08:45"), attempt: 1, jobs: [], answer: {}, accepted: false, fixup: true },
    { at: at("10:08:50"), attempt: 2, jobs: [], answer: {}, accepted: true, fixup: true },
  ],
  plan_approved_at: at("10:09:00"),
  job_requests: [
    { index: 1, job_id: "j1", planned_request: "a", request_rewrite: { outcome: "rewritten" }, handoff_note: "", at: at("10:10:00") },
    { index: 2, job_id: "j2", planned_request: "b", request_rewrite: { outcome: "fell_back", reason: "x" }, handoff_note: "", at: at("10:13:00") },
  ],
  jobs: [
    { id: "j1", title: "Job 1", outcome: "approved", index: 1, ended_at: at("10:11:00") },
    { id: "j2", title: "Job 2", outcome: "stuck", index: 2, ended_at: at("10:14:00") },
    { id: "j3", title: "Job 3", outcome: "not_agreed", index: 3, ended_at: at("10:16:30") },
    { id: "j4", title: "Job 4", outcome: "thrown_away", index: 4, ended_at: at("10:17:30") },
  ],
  check_runs: [{ at: at("10:12:00"), after_job: 1, commit: "abc", results: [], passed: 1, total: 2, summary: "1 of 2 feature checks pass" }],
  pause_decisions: [{ at: at("10:16:00"), step: "job", choice: "try_again", reason: "Job 2 got stuck" }],
  replans: [{ from_index: 2, replaced: planJobs(1), with: planJobs(2), approved_at: at("10:18:00") }],
  skipped_jobs: [5],
  done_at: at("10:20:00"),
};

describe("featureCommentary (M63r T3)", () => {
  it("AC1: a rich record gives the exact sentences, newest first", () => {
    expect(featureCommentary(rich)).toEqual([
      "The feature is done.",
      "Job 5 was skipped.",
      "Jobs from job 2 were re-planned: 1 job replaced by 2 jobs.",
      "Job 4 was thrown away.",
      "Job 4 was made.",
      "Job 3 was not agreed.",
      "Job 3 was made.",
      "You chose to try again.",
      "The feature paused: Job 2 got stuck.",
      "Job 2 got stuck.",
      "Job 2 was made with its planned request, because the rewrite fell back.",
      "The feature model rewrote a job's request (try 1) and that failed.",
      "After job 1, 1 of 2 feature checks pass.",
      "Job 1 was approved.",
      "Job 1 was made, with its request rewritten.",
      "The feature model rewrote a job's request (try 1) and that worked.",
      "You approved the plan.",
      "The checks fix-up was accepted.",
      "The checks fix-up was refused.",
      "The feature checks were accepted.",
      "The feature checks were refused: Job 2 has no check.",
      "The feature model wrote the feature checks (try 2) and that worked.",
      "The feature model wrote the feature checks (try 1) and that failed.",
      'The feature model proposed the plan "Shout plan" with 3 jobs.',
      "The feature model made a plan (try 1) and that worked.",
      'You turned down the plan "Big one" with this note: "Make it smaller".',
      'You turned down the "too big" answer.',
      "The feature model made a plan (try 2) and that worked.",
      "The feature model made a plan (try 1) and that failed.",
      "You said that's enough, so the questions ended.",
      'You answered "Loud".',
      'The feature model asked: "Loud or quiet?"',
      "The feature model thought of questions to ask (try 2) and that worked.",
      "The feature model thought of questions to ask (try 1) and that failed.",
      'You asked for a feature: "Add a shout option".',
    ]);
  });

  it("covers the other endings: model enough, round limit, too-big plan, current pause, carry on, stop, stopped, not agreed", () => {
    const f: Feature = {
      ...base(),
      state: "paused",
      updated_at: at("11:09:00"),
      questions_ended: { at: at("11:01:00"), by: "model", round: 2 },
      model_calls: [{ at: at("11:02:00"), line: { step: "feature_plan", attempt: 1, outcome: "ok" } }],
      plan: { too_big: true, reason: "It touches everything", suggested_split: [] },
      pause_reason: "Job 1 did not finish",
      pause_decisions: [
        { at: at("11:05:00"), step: "make_job", choice: "carry_on" },
        { at: at("11:06:00"), step: "job", choice: "stop", reason: "Job 1 did not finish" },
      ],
    };
    expect(featureCommentary(f)).toEqual([
      "The feature paused: Job 1 did not finish.",
      "You chose to stop the feature.",
      "The feature paused: Job 1 did not finish.",
      "You chose to carry on without it.",
      "The feature model said the feature is too big: It touches everything.",
      "The feature model made a plan (try 1) and that worked.",
      "The feature model had enough answers, so the questions ended.",
      'You asked for a feature: "Add a shout option".',
    ]);
    expect(featureCommentary({ ...base(), questions_ended: { at: at("10:01:00"), by: "round_limit", round: 3 } })).toEqual([
      "The questions ended after round 3, the most allowed.",
      'You asked for a feature: "Add a shout option".',
    ]);
    expect(featureCommentary({ ...base(), state: "stopped", stopped_at: at("10:30:00") })).toEqual([
      "The feature was stopped.",
      'You asked for a feature: "Add a shout option".',
    ]);
    expect(featureCommentary({ ...base(), state: "not_agreed", updated_at: at("10:30:00") })).toEqual([
      "The plan was not agreed, so the feature ended.",
      'You asked for a feature: "Add a shout option".',
    ]);
  });

  it("a job that was already done by earlier work is described that way", () => {
    const f: Feature = {
      ...base(),
      jobs: [{ id: "j1", title: "Job 1", outcome: "already_done", index: 1, ended_at: at("10:11:00") }],
    } as unknown as Feature;
    expect(featureCommentary(f)).toContain("Job 1 was already done by earlier work.");
  });

  it("AC3: an old record with only its opening fields gives just the opening sentence, and nothing throws on odd shapes", () => {
    expect(featureCommentary(base())).toEqual(['You asked for a feature: "Add a shout option".']);
    const odd = { ...base(), questions: [{ question: "Old?", options: [] }], model_calls: [{ at: at("10:01:00"), line: {} }], jobs: [{ id: "j", title: "t" }] } as unknown as Feature;
    expect(() => featureCommentary(odd)).not.toThrow();
    expect(featureCommentary(odd)).toContain('The feature model asked: "Old?"');
  });
});
