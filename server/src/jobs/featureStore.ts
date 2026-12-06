/**
 * FR100 feature store: one <id>.json record per feature on the Mac, beside the job store. Written like JobStore.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import type { FeatureCheckRun, FeatureState } from "@shared/api";
import type { RequestRewrite } from "./jobStore";
import type { Proposal } from "./scenarios";

export const DEFAULT_FEATURES_DIR = join(homedir(), ".phone-models", "features");

/** FR100: the states a feature that is over can be in. */
export const FEATURE_ENDING_STATES: readonly FeatureState[] = ["done", "stopped", "not_agreed"];
export const isFeatureEnded = (state: FeatureState): boolean => FEATURE_ENDING_STATES.includes(state);

/** FR101: one question the feature model asked, with the owner's answer once given. */
export interface FeatureQuestion {
  question: string;
  options: { label: string; suggested: boolean }[];
  answer?: string;
  /** FR115: the 1-based round it was asked in; absent on records from before FR115 (each such question counts as its own round). */
  round?: number;
  /** FR242 (3): set on the entry the server recorded already answered (the screen kit framework); never a question for the owner, skipped when rounds are grouped. */
  server_answer?: true;
}

/** FR103: a plan the feature model made: jobs in order, and the feature checks (FR66 form) with their rendered text. */
export interface FeaturePlan {
  too_big: false;
  title: string;
  jobs: { title: string; request: string; builds_on: number[] }[];
  checks: Proposal;
  /** The checks rendered into well-formed .feature text. */
  checks_feature: string;
  checks_text: string;
  /** FR112: check_jobs[i] is the 1-based number of the job checks.scenarios[i] checks. Absent on plans made before FR112. */
  check_jobs?: number[];
  /** FR116: the 1-based numbers of the jobs that go ahead with no feature check, because the owner carried on without the checks fix-up. */
  no_check_jobs?: number[];
}
/** FR103: the answer "too big", with a suggested split into smaller features. */
export interface FeatureTooBigPlan {
  too_big: true;
  reason: string;
  suggested_split: string[];
}

/** FR103: one job of a plan. */
export type FeaturePlanJob = FeaturePlan["jobs"][number];

/** FR106: a re-plan under way: a new list for the jobs from `from_index` on, asked of the feature model after a pause. */
export interface FeatureReplan {
  /** The 1-based number of the paused job; jobs before it are kept, jobs from it on are replaced. */
  from_index: number;
  /** Why the feature paused (the pause reason when the re-plan was asked for). */
  reason: string;
  /** FR105's handoff note as it stood when the re-plan was asked for. */
  handoff_note: string;
  /** The new list waiting for approval. */
  proposed?: FeaturePlanJob[];
  /** FR119: the new jobs, saved as soon as the re-plan call's list is accepted and before their checks are written; a restart or try again carries on from them. */
  new_jobs?: FeaturePlanJob[];
  /** FR112: the checks for the new jobs only, waiting for approval with `proposed`; `check_jobs[i]` is the absolute job number of `proposal.scenarios[i]`. */
  proposed_checks?: { proposal: Proposal; check_jobs: number[] };
  /** New lists the owner rejected, each with their note (FR112: and the checks that came with it). */
  rejections: { proposed: FeaturePlanJob[]; proposed_checks?: { proposal: Proposal; check_jobs: number[] }; note: string; at: string }[];
  started_at: string;
}

/** FR116: the step whose failure paused the feature. */
export type FeaturePauseStep = "questions" | "plan" | "re_plan" | "fast_forward" | "make_job" | "job" | "checks_fixup";

export interface Feature {
  id: string;
  project: string;
  language: string;
  /** The owner's words, trimmed. */
  description: string;
  /** Stand-in title (FR103 gives the real one later). */
  title: string;
  state: FeatureState;
  /** FR101: the questions so far, in order; the last one without an answer is the waiting one. Absent on records from before FR101. */
  questions?: FeatureQuestion[];
  /** FR115: each round of questions asked: its number, when, the model call that made it (its FR41 line), and when it was answered. */
  question_rounds?: { round: number; at: string; call: Record<string, unknown> | null; answered_at?: string }[];
  /** FR115: how and when the questions ended, and after which round. */
  questions_ended?: { at: string; by: "model" | "owner" | "round_limit"; round: number };
  /** FR101: why the feature is paused, in words. */
  pause_reason?: string;
  /** FR101: true while the feature's model call waits for a running job (the Mac is busy). */
  waiting_for_mac?: boolean;
  /** FR103: the plan waiting for approval. Absent before planning. */
  plan?: FeaturePlan | FeatureTooBigPlan;
  /** FR103: plans the owner rejected, each with their note (written by plan rejection). */
  plan_rejections?: { plan: FeaturePlan | FeatureTooBigPlan; note: string; /** FR108: when the owner rejected it. */ at?: string }[];
  /** FR108 / FR112: every checks-call answer, accepted or refused (the parsed JSON, or the raw text if it did not parse), with the job list it was asked for. Never removed. */
  checks_proposals?: { at: string; attempt: number; jobs: FeaturePlanJob[]; answer: unknown; accepted: boolean; detail?: string; /** FR112: set when the call was made for a re-plan: the 1-based number of the first re-planned job. */ replan_from?: number; /** FR116: set when the call was the checks fix-up, with the job numbers it asked checks for. */ fixup?: boolean; fixup_jobs?: number[]; /** FR119: set on a checks or re-plan checks call's attempt after the first: the job numbers it asked checks for. */ asked_jobs?: number[] }[];
  /**
   * FR116: the checks fix-up under way or paused: the first-plan checks call failed 3 times, so the valid checks of the jobs that had
   * 1-2 are kept and one more call asks for the jobs in `missing`. Cleared when the fix-up succeeds. `feature_title` is the checks
   * answer's own title, when it had one.
   */
  checks_fixup?: { title: string; jobs: FeaturePlanJob[]; kept: { scenario: Proposal["scenarios"][number]; job: number }[]; missing: number[]; feature_title?: string };
  /**
   * FR119: the job list saved as soon as a plan (or re-plan) call's list is accepted, before any checks call. For a re-plan, `jobs`
   * is the whole list (kept + new) and `replan_from` the 1-based number of the first new job.
   */
  job_list?: {
    at: string;
    title: string;
    jobs: FeaturePlanJob[];
    replan_from?: number;
    /** FR119: the valid checks saved after every checks attempt, in job order; never removed by a later attempt. */
    checks?: Array<{ scenario: Proposal["scenarios"][number]; job: number }>;
    /** FR119: the `feature` title of the first answer that gave saved checks. */
    feature_title?: string;
  };
  /** FR108: when the owner approved the plan (so `plan` is the approved list). */
  plan_approved_at?: string;
  /** FR104: the git branch made in the project folder when the plan was approved. */
  branch?: string;
  /** FR104: the project's commit the branch was made from. */
  base_commit?: string;
  /** FR104: the jobs made so far, in plan order. */
  jobs?: {
    id: string;
    title: string;
    /** FR108 / FR106: how the job ended: approved, already done by earlier work (FR216), or one of the outcomes that pause the feature. */
    outcome?: "approved" | "already_done" | "stuck" | "not_agreed" | "thrown_away";
    /** FR106: the 1-based plan job number; entries without it are at position + 1. */
    index?: number;
    ended_at?: string;
    /** FR133: in plain words, why this try stopped (stuck, not agreed or thrown away); not set on an approved job. */
    stopped_reason?: string;
  }[];
  /**
   * FR108: every job made with the feature model's rewrite: planned and rewritten request and handoff note, with the time.
   * `rewritten_request` is the exact request the job was made with (the planned request when the rewrite fell back).
   */
  job_requests?: { index: number; job_id: string; planned_request: string; request_rewrite: RequestRewrite; handoff_note: string; rewritten_request?: string; at: string }[];
  /** FR108: every feature-model call's FR41 log line, with the time. */
  model_calls?: { at: string; line: Record<string, unknown> }[];
  /**
   * FR120: every feature-model answer that was turned down (questions, plan, re-plan, checks, re-plan checks, fix-up): the full answer
   * text as the model returned it, the model's thinking for that call and the reason it was turned down. Only appended to, never removed.
   */
  turned_down?: TurnedDownAnswer[];
  /** FR106: the job that paused the feature (only when a feature job not finishing paused it). */
  paused_job?: { index: number; job_id: string; outcome: "stuck" | "not_agreed" | "thrown_away" };
  /** FR106: what the owner may do about the pause; "skip" only when no later job builds on the paused one. */
  pause_choices?: Array<"try_again" | "skip" | "replan" | "carry_on" | "stop">;
  /** FR116: the step that failed, set with a pause it applies to (M63o adds more steps). */
  pause_step?: FeaturePauseStep;
  /** FR116: the choice the pause suggests. FR254: "replan" for a planning clash. */
  pause_suggested?: "try_again" | "replan";
  /** FR116 / FR108: every choice the owner made about a pause, with the pause reason it answered. Never removed. */
  pause_decisions?: { at: string; step: FeaturePauseStep; choice: "try_again" | "carry_on" | "stop"; reason?: string; note?: string }[];
  /** FR106 / FR108: the 1-based plan job numbers the owner skipped. */
  skipped_jobs?: number[];
  /** FR106: the re-plan being made or waiting for approval (cleared when it is approved, or rejected a third time). */
  replan?: FeatureReplan;
  /** FR106 / FR108: every approved re-plan: the jobs replaced and the jobs that replaced them. */
  replans?: Array<{
    from_index: number;
    replaced: FeaturePlanJob[];
    with: FeaturePlanJob[];
    /** FR112: the feature checks the re-plan removed (those of the replaced jobs) and the ones it added (those of the new jobs). */
    checks_replaced?: Proposal["scenarios"];
    checks_with?: Proposal["scenarios"];
    approved_at: string;
    /** FR132: how many entries `jobs` held when the re-plan was approved; entries at or after this position are of the new plan round. */
    jobs_before?: number;
  }>;
  /** FR104: the 1-based number of the job the feature is on. */
  current_job?: number;
  /** FR104: exactly `job <n> of <m>`. */
  progress?: string;
  /** FR108: when the feature's last job was approved and the feature became done (ISO time). */
  done_at?: string;
  /** FR106 / FR108: when the owner stopped the feature (ISO time). */
  stopped_at?: string;
  /** FR242 (2): in plain words, why the server stopped the feature itself (for example the screen kit could not be set up). */
  stopped_reason?: string;
  /** FR242 (2): what the server did on its own for the feature, oldest first (the screen kit lay-on), in plain words. */
  events?: { at: string; kind: "screen_kit_set" | "screen_kit_present" | "screen_kit_file_kept" | "screen_kit_failed"; detail: string; commit?: string; files?: string[] }[];
  /** FR107: every run of the feature's checks, oldest first (one after each approved job). */
  check_runs?: FeatureCheckRun[];
  /** FR220 (2): the planned checks run once on the project's commit when the plan's checks were accepted (after_job 0); kept apart from check_runs. */
  base_check_run?: FeatureCheckRun;
  /** FR107: the latest run's summary, exactly "n of m feature checks pass". */
  checks_progress?: string;
  created_at: string;
  updated_at: string;
}

const TITLE_MAX = 60;

/** First non-empty line of the description, whitespace collapsed, cut to at most 60 characters ("…" appended when shortened). */
export function standInFeatureTitle(description: string): string {
  const line = description.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).find((l) => l !== "") ?? "";
  if (line.length <= TITLE_MAX) return line;
  const room = TITLE_MAX - 1; // leave one character for "…"
  let cut = line.slice(0, room);
  if (line[room] !== " ") {
    const space = cut.lastIndexOf(" ");
    if (space > 0) cut = cut.slice(0, space);
  }
  return cut.trimEnd() + "…";
}

export class FeatureStore {
  constructor(private readonly dir: string) {}

  private file(id: string): string {
    return join(this.dir, `${id}.json`);
  }

  private save(feature: Feature): void {
    mkdirSync(this.dir, { recursive: true });
    const tmpPath = `${this.file(feature.id)}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(feature, null, 2) + "\n");
    renameSync(tmpPath, this.file(feature.id));
  }

  create(project: { name: string; language: string }, description: string): Feature {
    const now = new Date().toISOString();
    const trimmed = description.trim();
    const feature: Feature = {
      id: crypto.randomUUID(),
      project: project.name,
      language: project.language,
      description: trimmed,
      title: standInFeatureTitle(trimmed),
      state: "asking",
      created_at: now,
      updated_at: now,
    };
    this.save(feature);
    return feature;
  }

  /** The record, or null when there is none (or the id could not name a file). */
  get(id: string): Feature | null {
    if (!/^[A-Za-z0-9-]+$/.test(id) || !existsSync(this.file(id))) return null;
    try {
      return JSON.parse(readFileSync(this.file(id), "utf-8")) as Feature;
    } catch {
      return null;
    }
  }

  /** All records, newest first. */
  list(): Feature[] {
    if (!existsSync(this.dir)) return [];
    const features: Feature[] = [];
    for (const name of readdirSync(this.dir)) {
      if (!name.endsWith(".json")) continue;
      const feature = this.get(name.slice(0, -".json".length));
      if (feature) features.push(feature);
    }
    return features.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  }

  /** Apply a patch (id and created_at cannot change), stamp updated_at, save; null when there is no such feature. */
  update(id: string, patch: Partial<Omit<Feature, "id" | "created_at">>): Feature | null {
    const current = this.get(id);
    if (!current) return null;
    const next: Feature = { ...current, ...patch, id: current.id, created_at: current.created_at, updated_at: new Date().toISOString() };
    this.save(next);
    return next;
  }
}

/** FR100: the feature that holds this project (any state except done, stopped, not_agreed), or null. Newest first. */
export function featureHoldingProject(store: FeatureStore, projectName: string): Feature | null {
  return store.list().find((f) => f.project === projectName && !isFeatureEnded(f.state)) ?? null;
}

/** FR100: the exact words a held project is refused with. */
export const projectHeldReason = (feature: Feature): string => `This project has a feature underway: ${feature.title}`;

/** FR120: one turned-down feature-model answer (see `Feature.turned_down`). */
export interface TurnedDownAnswer {
  at: string;
  step: "questions" | "plan" | "re_plan" | "checks" | "re_plan_checks" | "fixup";
  attempt: number;
  answer: string;
  thinking: string;
  reason: string;
}

/** FR120: appends a turned-down answer to the feature's record (fresh read; nothing when the feature is gone). */
export function recordTurnedDown(store: FeatureStore, id: string, entry: Omit<TurnedDownAnswer, "at">): void {
  const fresh = store.get(id);
  if (fresh) store.update(id, { turned_down: [...(fresh.turned_down ?? []), { at: new Date().toISOString(), ...entry }] });
}

/** FR120: a chat call's `onThinking` that keeps the call's thinking for the answer that follows; read it with `.text` after the call. */
export function thinkingCatcher(): { onThinking: (thinking: string) => void; text: () => string } {
  let kept = "";
  return { onThinking: (t) => (kept = t), text: () => kept };
}

/** FR108: the `onLog` a feature's model call passes on: appends the call's FR41 log line, with the time, to the feature's record (fresh read). */
export function featureCallLogger(store: FeatureStore, id: string): (line: Record<string, unknown>) => void {
  return (line) => {
    const fresh = store.get(id);
    if (fresh) store.update(id, { model_calls: [...(fresh.model_calls ?? []), { at: new Date().toISOString(), line }] });
  };
}
