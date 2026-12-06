/**
 * FR104 (component C16): the jobs a feature makes. Job `index` (1-based) is made from the plan's job at that place: an ordinary
 * job on the feature's project whose request is the planned request, whose worktree later starts from the feature branch.
 * The feature's record then says which job it is on ("job <n> of <m>").
 */

import type { FeatureCheckRun } from "@shared/api";
import type { FeatureJobRequestRecord, Job } from "./jobStore";
import { branchTip, fastForwardBranch } from "./worktree";
import { FeatureStore, isFeatureEnded, type Feature, type FeaturePlan } from "./featureStore";
import { isPlanningClashReason } from "./finalScenariosClash";
import { renderFeature, renderPlainText, type Proposal, type ProposedScenario, type Step } from "./scenarios";

/** FR107: the distinct step texts of the feature checks: a new step's text, or a library step's phrase. */
export function featureCheckSteps(checks: Proposal | undefined): string[] {
  const out = new Set<string>();
  const add = (s: Step) => out.add("new_step" in s ? s.new_step : s.phrase);
  for (const sc of checks?.scenarios ?? []) for (const s of [...sc.given, ...sc.when, ...sc.then]) add(s);
  return [...out];
}

/** FR106: the choices a pause offers; "skip" only when no later job in the plan builds on job `index` (1-based). */
export function pauseChoices(plan: FeaturePlan, index: number): Array<"try_again" | "skip" | "replan" | "stop"> {
  const built = plan.jobs.some((j, i) => i + 1 > index && j.builds_on.includes(index));
  return built ? ["try_again", "replan", "stop"] : ["try_again", "skip", "replan", "stop"];
}

/** FR106: the plan job number a `jobs` entry stands for. */
const entryIndex = (entry: { index?: number }, position: number): number => entry.index ?? position + 1;

/** FR106: the id of the feature's current job: its latest `jobs` entry for `current_job`. */
export function currentJobId(feature: Feature): string | undefined {
  const jobs = feature.jobs ?? [];
  for (let i = jobs.length - 1; i >= 0; i--) if (entryIndex(jobs[i], i) === feature.current_job) return jobs[i].id;
  return undefined;
}

/** FR106: for each plan job that has an entry, its latest `jobs` entry, in plan order (a retried job counts once, as its newest try). */
export function latestEntriesByIndex<T extends { id: string; index?: number }>(feature: { jobs?: T[] }): T[] {
  const latest = new Map<number, T>();
  (feature.jobs ?? []).forEach((entry, position) => latest.set(entryIndex(entry, position), entry));
  return [...latest.entries()].sort((a, b) => a[0] - b[0]).map(([, entry]) => entry);
}

/** What a paused or moved-on feature drops of an earlier pause. */
const NO_PAUSE = { pause_reason: undefined, paused_job: undefined, pause_choices: undefined, pause_step: undefined, pause_suggested: undefined } as const;

/** FR113: the plan's checks that check job `index` (1-based). A plan made before FR112 has no check_jobs, so its jobs have none of their own. */
export function featureChecksOfJob(plan: FeaturePlan, index: number): ProposedScenario[] {
  // FR116: a job the owner carried on without the checks fix-up for has no check; FR113 is not applied to it.
  if (plan.no_check_jobs?.includes(index)) return [];
  const jobs = plan.check_jobs;
  if (!jobs) return [];
  return plan.checks.scenarios.filter((_, i) => jobs[i] === index);
}

/**
 * FR131 / FR112: the owner approved job `index`'s rewritten feature checks after the untestable send-back. The feature's saved checks
 * for that job are replaced: the job's old checks leave, the new ones go in, in order, where the first old one stood; other jobs'
 * checks stay in place. The rendered text follows. A feature with no plan, a too-big plan or no check_jobs is left alone.
 */
export function replaceFeatureChecksOfJob(store: FeatureStore, featureId: string, index: number, checks: ProposedScenario[]): void {
  const feature = store.get(featureId);
  const plan = feature?.plan;
  if (!feature || !plan || plan.too_big || !plan.check_jobs) return;
  const scenarios: ProposedScenario[] = [];
  const checkJobs: number[] = [];
  let placed = false;
  const put = () => {
    for (const c of structuredClone(checks)) {
      scenarios.push(c);
      checkJobs.push(index);
    }
    placed = true;
  };
  plan.checks.scenarios.forEach((s, i) => {
    if (plan.check_jobs![i] !== index) {
      scenarios.push(s);
      checkJobs.push(plan.check_jobs![i]);
    } else if (!placed) put();
  });
  if (!placed) put();
  const proposal: Proposal = { ...plan.checks, scenarios };
  store.update(featureId, { plan: { ...plan, checks: proposal, check_jobs: checkJobs, checks_feature: renderFeature(proposal), checks_text: renderPlainText(proposal).text } });
}

export interface FeatureJobDeps {
  store: FeatureStore;
  /** Makes an ordinary job; the link makes its worktree start from the feature branch. */
  createJob: (
    project: { name: string; language: string },
    request: string,
    feature: { id: string; index: number; total: number; branch: string; check_steps?: string[]; checks?: ProposedScenario[] },
    featureRequest?: FeatureJobRequestRecord,
    /** FR128: the owner's try-again note, given to every model call of the job; absent without one. */
    tryAgainNote?: string,
    /** FR132: the approved checks an earlier try of the same planned job had; the job takes them instead of proposing. */
    carriedChecks?: CarriedChecks
  ) => Job;
}

/** FR132: an earlier try's approved checks, carried to the new try of the same planned job. */
export type CarriedChecks = NonNullable<Job["carried_checks"]>;

/** The feature, its planned job `index` (1-based) and the link a job made for it carries. Throws, with words, when no job can be made. */
function featureJobOf(store: FeatureStore, featureId: string, index: number) {
  const feature = store.get(featureId);
  if (!feature) throw new Error("The feature can no longer be found.");
  const plan = feature.plan;
  if (!plan || plan.too_big) throw new Error("The feature has no plan to make jobs from.");
  if (!feature.branch) throw new Error("The feature has no branch to make jobs from.");
  const planned = plan.jobs[index - 1];
  if (!planned) throw new Error(`The plan has no job ${index}.`);
  const total = plan.jobs.length;
  const checkSteps = featureCheckSteps(plan.checks);
  const ownChecks = featureChecksOfJob(plan, index);
  const link = { id: feature.id, index, total, branch: feature.branch, ...(checkSteps.length > 0 ? { check_steps: checkSteps } : {}), ...(ownChecks.length > 0 ? { checks: ownChecks } : {}) };
  return { feature, planned, total, link };
}

/** FR106: the feature's record lists `job` as the latest entry for plan job `index`, and says the feature is running on it. */
function listJob(store: FeatureStore, feature: Feature, index: number, total: number, title: string, job: Job, extra: Partial<Feature> = {}): Feature {
  const updated = store.update(feature.id, {
    state: "running",
    // FR106: a retried job is a second entry for the same plan job, so the entry then says which plan job it is.
    jobs: [...(feature.jobs ?? []), { id: job.id, title, ...(index !== (feature.jobs ?? []).length + 1 ? { index } : {}) }],
    ...NO_PAUSE,
    ...extra,
    current_job: index,
    progress: `job ${index} of ${total}`,
  });
  return updated ?? feature;
}

/** FR108: the feature's record keeps the handoff note and the rewritten request of job `jobId`. */
const jobRequestEntry = (index: number, jobId: string, made: { request: string; record: FeatureJobRequestRecord }) => ({
  index,
  job_id: jobId,
  ...made.record,
  rewritten_request: made.request,
  at: new Date().toISOString(),
});

/** Makes job `index` (1-based) of the feature's plan and records it on the feature. Throws, with words, when it cannot. */
export function startFeatureJob(
  deps: FeatureJobDeps,
  featureId: string,
  index: number,
  /** FR105: the request to make the job with (rewritten or planned) and the fields recorded on it; without it, the planned request. */
  made?: { request: string; record: FeatureJobRequestRecord },
  /** FR128: the owner's try-again note for this job only; absent without one. */
  note?: string,
  /** FR132: the checks carried from an earlier try (try again only). */
  carried?: CarriedChecks
): { feature: Feature; job: Job } {
  const { feature, planned, total, link } = featureJobOf(deps.store, featureId, index);
  const job = deps.createJob({ name: feature.project, language: feature.language }, made?.request ?? planned.request, link, made?.record, note, carried);
  // FR108: with the rewrite path, every handoff note and rewritten request is kept on the feature's record.
  const extra = made ? { job_requests: [...(feature.job_requests ?? []), jobRequestEntry(index, job.id, made)] } : {};
  return { feature: listJob(deps.store, feature, index, total, planned.title, job, extra), job };
}

export interface FeatureGettingReadyDeps {
  store: FeatureStore;
  /** FR263 (1): makes the feature job's record at once in state getting_ready, with the planned request; nothing runs for it yet. */
  createGettingReadyJob: (
    project: { name: string; language: string },
    request: string,
    feature: { id: string; index: number; total: number; branch: string; check_steps?: string[]; checks?: ProposedScenario[] },
    tryAgainNote?: string,
    carriedChecks?: CarriedChecks
  ) => Job;
  /** FR263 (2): the getting_ready job `id` takes its request and FR105 fields and starts its first step as a made job does. */
  startGettingReadyJob: (id: string, language: string, request: string, record: FeatureJobRequestRecord) => Job;
  /** FR263 (6): the getting_ready job `id` could not be made after its record existed: it ends stuck with `reason` (no-op when no longer getting ready). */
  stuckGettingReadyJob: (id: string, reason: string) => void;
  /** FR263 (4), (7): the getting_ready job `id`'s feature was stopped or paused: it ends stopped with `reason` (no-op when no longer getting ready). */
  stopGettingReadyJob: (id: string, reason: string) => void;
}

/** FR263 (4), (7): why a getting_ready job ended stopped when its feature stopped or paused (or is gone) before it started. */
export function gettingReadyStoppedWords(featureState: Feature["state"] | null): string {
  const what = featureState === null ? "could no longer be found" : featureState === "paused" ? "was paused" : "was stopped";
  return `Stopped because the feature ${what} while this job was getting ready.`;
}

/** FR263 (5), (7): why a job left getting_ready by a restart ended stopped at server start: its feature was not running (or is gone). */
export function gettingReadyStartupStoppedWords(featureState: Feature["state"] | null): string {
  const what = featureState === null ? "could no longer be found" : `was ${featureState === "not_agreed" ? "not agreed" : featureState.replace(/_/g, " ")}`;
  return `Stopped at server start because the feature ${what}.`;
}

/**
 * FR263 (1): job `index` (1-based) of the feature's plan is made at once in state getting_ready, with the planned request, and listed on
 * the feature for its index (FR106 latest try wins). Throws, with words, when no job can be made.
 */
export function makeGettingReadyFeatureJob(deps: FeatureGettingReadyDeps, featureId: string, index: number, note?: string, carried?: CarriedChecks): { feature: Feature; job: Job } {
  const { feature, planned, total, link } = featureJobOf(deps.store, featureId, index);
  const job = deps.createGettingReadyJob({ name: feature.project, language: feature.language }, planned.request, link, note, carried);
  return { feature: listJob(deps.store, feature, index, total, planned.title, job), job };
}

/**
 * FR263 (2): the rewrite for the getting_ready job `jobId` (plan job `index`) finished: the job takes the rewritten (or planned) request
 * and starts; the feature's record keeps the request entry (FR108). Throws, with words, when the job cannot start.
 */
export function startGettingReadyFeatureJob(
  deps: FeatureGettingReadyDeps,
  featureId: string,
  index: number,
  jobId: string,
  made: { request: string; record: FeatureJobRequestRecord }
): { feature: Feature; job: Job } {
  const feature = deps.store.get(featureId);
  if (!feature) throw new Error("The feature can no longer be found.");
  const job = deps.startGettingReadyJob(jobId, feature.language, made.request, made.record);
  const updated = deps.store.update(featureId, { job_requests: [...(feature.job_requests ?? []), jobRequestEntry(index, job.id, made)] });
  return { feature: updated ?? feature, job };
}

export interface FeatureApprovalDeps extends FeatureJobDeps {
  /** The project's folder by name, or null. */
  projectFolder: (name: string) => string | null;
  /** FR105: makes job `index` with the feature model's rewrite (never throws on a failed rewrite); only set with `featureRewrite`. */
  makeJob?: (featureId: string, index: number, note?: string, carried?: CarriedChecks) => Promise<unknown>;
  /** FR107: runs the feature's checks on the feature branch's latest commit; only set with `featureChecks`. Never awaited by the approval. */
  runChecks?: (feature: Feature, afterJob: number) => Promise<FeatureCheckRun>;
}

/**
 * FR104: a feature job was approved at sign-off. The feature branch moves on to the job's final commit (fast-forward only), then
 * the next job is made at once, or the feature is done after the last one. When the branch cannot be moved on, or the next job
 * cannot be made, the feature is paused with the reason in words. Never throws.
 */
export async function onFeatureJobApproved(deps: FeatureApprovalDeps, job: Job): Promise<void> {
  const link = job.feature;
  if (!link) return;
  const feature = deps.store.get(link.id);
  if (!feature) return;
  // FR108: this job's outcome. M60 records the pausing outcomes (stuck, not agreed, thrown away).
  const endedAt = new Date().toISOString();
  const markApproved = () => {
    const fresh = deps.store.get(feature.id);
    if (!fresh) return;
    deps.store.update(feature.id, { jobs: (fresh.jobs ?? []).map((j) => (j.id === job.id ? { ...j, outcome: "approved" as const, ended_at: endedAt } : j)) });
  };
  markApproved();
  // FR106: an approval of a job that is no longer the feature's business (feature over, or an older job) does nothing more.
  const after = deps.store.get(feature.id);
  if (!after || isFeatureEnded(after.state) || currentJobId(after) !== job.id) return;
  await moveOnFromApprovedJob(deps, feature.id, job);
}

/**
 * FR104 / FR116: from the fast-forward onwards, what an approval does: the feature branch moves on to the job's final commit, the
 * checks start in the background, then the feature is done (after the last job) or the next job is made. A failed fast-forward pauses
 * the feature at "fast_forward"; the owner's try again calls this again. Never throws.
 */
export async function moveOnFromApprovedJob(deps: FeatureApprovalDeps, featureId: string, job: Job): Promise<void> {
  const link = job.feature;
  if (!link) return;
  const feature = deps.store.get(featureId);
  if (!feature) return;
  const pause = (reason: string) =>
    void deps.store.update(feature.id, { state: "paused", pause_reason: reason, paused_job: undefined, pause_step: "fast_forward", pause_choices: ["try_again", "stop"], pause_suggested: "try_again" });
  try {
    const folder = deps.projectFolder(feature.project);
    if (folder === null) throw new Error(`the project "${feature.project}" can no longer be found`);
    const jobBranch = job.worktree?.branch ?? `ken-code/${job.id}`;
    const tip = await branchTip(folder, jobBranch);
    await fastForwardBranch(folder, link.branch, tip);
  } catch (error) {
    pause(`The feature branch could not be moved on to job ${link.index}'s work: ${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  if (deps.runChecks) {
    // FR107: the checks run in the background and only record their result; they never change the feature's state.
    const afterJob = link.index;
    void deps
      .runChecks(feature, afterJob)
      .then((run) => {
        const fresh = deps.store.get(feature.id);
        if (fresh) deps.store.update(feature.id, { check_runs: [...(fresh.check_runs ?? []), run], checks_progress: run.summary });
      })
      .catch(() => {});
  }
  moveOnToNextJob(deps, feature.id, link);
}

/**
 * FR104 / FR216 (2): the feature goes on after job `link.index` ended well: done after the last job, else the next job is made (in the
 * background with the rewrite, else at once); a next job that cannot be made pauses the feature at "make_job". Never throws.
 */
function moveOnToNextJob(deps: FeatureApprovalDeps, featureId: string, link: NonNullable<Job["feature"]>): void {
  if (link.index >= link.total) {
    deps.store.update(featureId, { state: "done", ...NO_PAUSE, done_at: new Date().toISOString(), progress: `job ${link.total} of ${link.total}` });
    return;
  }
  const next = link.index + 1;
  const pauseUnmade = (error: unknown) =>
    void deps.store.update(featureId, {
      state: "paused",
      pause_reason: `Job ${next} could not be made: ${error instanceof Error ? error.message : String(error)}`,
      paused_job: undefined,
      pause_step: "make_job",
      pause_choices: ["try_again", "stop"],
      pause_suggested: "try_again",
    });
  if (deps.makeJob) {
    // FR105: the rewrite is a long model call, so the next job is made in the background; the sign-off does not wait for it.
    void deps.makeJob(featureId, next).catch(pauseUnmade);
    return;
  }
  try {
    startFeatureJob(deps, featureId, next);
  } catch (error) {
    pauseUnmade(error);
  }
}

/** FR216 (2): the check run that shows a feature job's planned checks all passing before it starts, with those checks' names. */
export interface AlreadyDoneEvidence {
  run: FeatureCheckRun;
  checks: string[];
}

/**
 * FR216 (2): the latest check run recorded after job `index - 1` when it shows every feature check planned for job `index` with result
 * "pass" (matched by scenario name); null when there is no such run, a planned check is missing from it or did not pass, or the job has
 * no planned checks. FR220 (1): also null unless EACH planned check had a result other than "pass" ("fail" or "not_yet_runnable") in at
 * least one earlier recorded run: a check_runs entry with a smaller after_job, or the base check run. Pure.
 */
export function alreadyDoneEvidence(feature: Feature, index: number): AlreadyDoneEvidence | null {
  const plan = feature.plan;
  if (!plan || plan.too_big) return null;
  const checks = featureChecksOfJob(plan, index).map((s) => s.name);
  if (checks.length === 0) return null;
  const run = [...(feature.check_runs ?? [])].reverse().find((r) => r.after_job === index - 1);
  if (!run) return null;
  const passing = new Set(run.results.filter((r) => r.result === "pass").map((r) => r.name));
  if (!checks.every((name) => passing.has(name))) return null;
  const earlier = [...(feature.check_runs ?? []).filter((r) => r.after_job < run.after_job), ...(feature.base_check_run ? [feature.base_check_run] : [])];
  const seenNotPassing = (name: string) => earlier.some((r) => r.results.some((x) => x.name === name && x.result !== "pass"));
  return checks.every(seenNotPassing) ? { run, checks } : null;
}

/**
 * FR216 (2): a feature job ended as already done by earlier work (its planned checks already passed in the previous job's check run).
 * Its outcome is recorded as "already_done"; when the feature is running and this is its current job, the feature moves on as after an
 * approval, without a fast-forward (the job added no commit) and without a new check run. Never throws.
 */
export async function onFeatureJobAlreadyDone(deps: FeatureApprovalDeps, job: Job): Promise<void> {
  try {
    const link = job.feature;
    if (!link) return;
    const feature = deps.store.get(link.id);
    if (!feature) return;
    const endedAt = new Date().toISOString();
    deps.store.update(feature.id, { jobs: (feature.jobs ?? []).map((j) => (j.id === job.id ? { ...j, outcome: "already_done" as const, ended_at: endedAt } : j)) });
    const after = deps.store.get(feature.id);
    if (!after || isFeatureEnded(after.state) || currentJobId(after) !== job.id) return;
    moveOnToNextJob(deps, feature.id, link);
  } catch {}
}

type EndedOutcome = "stuck" | "not_agreed" | "thrown_away";

/** FR106 / FR133: the plain words of why a job stopped, without the job head: starts with a capital, ends with a full stop. */
export function stoppedWords(job: Job, outcome: EndedOutcome): string {
  if (outcome === "stuck") {
    const reason = job.stuck?.reason ?? "it could not finish";
    return `Stuck: ${reason}${reason.endsWith(".") ? "" : "."}`;
  }
  if (outcome === "not_agreed") return "Not agreed: 3 proposals were rejected.";
  return "Thrown away.";
}

/** FR106: the plain words of why a job paused the feature. */
function pauseWords(index: number, title: string, job: Job, outcome: EndedOutcome): string {
  const head = `Job ${index} (${title})`;
  if (outcome === "stuck") return `${head} is stuck: ${job.stuck?.reason ?? "it could not finish"}`;
  if (outcome === "not_agreed") return `${head} was not agreed: 3 proposals were rejected.`;
  return `${head} was thrown away.`;
}

/**
 * FR106: a job that belongs to a feature became stuck, not agreed or thrown away. Its outcome is recorded; and when the feature is
 * running and this is its current job, the feature is paused with the reason and the choices. A feature that is already paused or
 * over keeps its state. Never throws.
 */
export async function onFeatureJobEnded(deps: { store: FeatureStore }, job: Job): Promise<void> {
  try {
    const link = job.feature;
    if (!link) return;
    const feature = deps.store.get(link.id);
    if (!feature) return;
    const outcome = job.state as "stuck" | "not_agreed" | "thrown_away";
    const jobs = feature.jobs ?? [];
    const position = jobs.findIndex((j) => j.id === job.id);
    if (position < 0) return;
    const entry = jobs[position];
    const index = entryIndex(entry, position);
    const isCurrent = currentJobId(feature) === job.id;
    const patch: Partial<Feature> = {
      jobs: jobs.map((j, i) => (i === position ? { ...j, outcome, ended_at: new Date().toISOString(), stopped_reason: stoppedWords(job, outcome) } : j)),
    };
    if (feature.state === "running" && isCurrent && feature.plan && !feature.plan.too_big) {
      Object.assign(patch, {
        state: "paused",
        pause_reason: pauseWords(index, entry.title, job, outcome),
        paused_job: { index, job_id: job.id, outcome },
        pause_step: "job",
        pause_choices: pauseChoices(feature.plan, index),
        pause_suggested: "try_again",
      });
      // FR254 (3): a planning clash fails the same way on every try, so "try again" is not offered and a re-plan is suggested
      if (outcome === "stuck" && isPlanningClashReason(job.stuck?.reason)) {
        patch.pause_choices = pauseChoices(feature.plan, index).filter((c) => c !== "try_again");
        patch.pause_suggested = "replan";
      }
    }
    deps.store.update(feature.id, patch);
  } catch {}
}

export interface FeatureMoveDeps extends FeatureJobDeps {
  /** FR105: makes job `index` with the feature model's rewrite; only set with `featureRewrite`. */
  makeJob?: (featureId: string, index: number, note?: string, carried?: CarriedChecks) => Promise<unknown>;
  /** FR132: the job record by id (null when gone); lets try again find an earlier try's approved checks. Without it, nothing is carried. */
  getJob?: (id: string) => Job | null;
}

/** Makes job `index` of a running feature the way an approval makes the next one: in the background with the rewrite, else at once. */
export function makeJobOf(deps: FeatureMoveDeps, featureId: string, index: number, note?: string, carried?: CarriedChecks): void {
  const pauseUnmade = (error: unknown) =>
    void deps.store.update(featureId, {
      state: "paused",
      pause_reason: `Job ${index} could not be made: ${error instanceof Error ? error.message : String(error)}`,
      paused_job: undefined,
      pause_step: "make_job",
      pause_choices: ["try_again", "stop"],
      pause_suggested: "try_again",
    });
  if (deps.makeJob) {
    void deps.makeJob(featureId, index, note, carried).catch(pauseUnmade);
    return;
  }
  try {
    startFeatureJob(deps, featureId, index, undefined, note, carried);
  } catch (error) {
    pauseUnmade(error);
  }
}

export type FeatureMoveResult = { ok: true; feature: Feature } | { ok: false; status: 404 | 409; error: string; reason: string };

/** FR106: the paused feature, when it is paused with a job and the choice is offered; otherwise the refusal in words. */
function pausedFor(deps: { store: FeatureStore }, featureId: string, choice: "try_again" | "skip"): FeatureMoveResult | { feature: Feature; paused: NonNullable<Feature["paused_job"]> } {
  const feature = deps.store.get(featureId);
  if (!feature) return { ok: false, status: 404, error: "feature_not_found", reason: "There is no feature with that id." };
  if (feature.state !== "paused" || !feature.paused_job || !feature.pause_choices) {
    return { ok: false, status: 409, error: "feature_not_paused", reason: "The feature is not paused on a job, so there is nothing to move on." };
  }
  if (!feature.pause_choices.includes(choice)) {
    return {
      ok: false,
      status: 409,
      error: "choice_not_offered",
      reason: "A later job builds on this one, so it cannot be skipped. Try it again, re-plan, or stop the feature.",
    };
  }
  return { feature, paused: feature.paused_job };
}

/**
 * FR132: the most recently approved checks of any earlier try of planned job `index` (newest entry first), with the job they came
 * from; undefined when no earlier try had approved checks (or the job records cannot be read).
 */
function approvedChecksOfEarlierTry(deps: FeatureMoveDeps, feature: Feature, index: number): CarriedChecks | undefined {
  if (!deps.getJob) return undefined;
  const jobs = feature.jobs ?? [];
  // A re-plan the rest that replaced planned job `index` starts a new round for it: entries made before it are tries of the old plan.
  const roundStart = Math.max(0, ...(feature.replans ?? []).filter((r) => r.from_index <= index).map((r) => r.jobs_before ?? 0));
  for (let position = jobs.length - 1; position >= roundStart; position--) {
    if (entryIndex(jobs[position], position) !== index) continue;
    const approved = deps.getJob(jobs[position].id)?.approved_scenarios;
    if (approved) return { from_job: jobs[position].id, approved: structuredClone(approved) };
  }
  return undefined;
}

/**
 * FR106: try the paused job again: a new job for the same planned job, rewritten afresh from the feature branch's latest commit.
 * FR128: `note`, the owner's try-again note, is given to the new job's rewrite and every model call of the new job only.
 */
export function retryFeatureJob(deps: FeatureMoveDeps, featureId: string, note?: string): FeatureMoveResult {
  const found = pausedFor(deps, featureId, "try_again");
  if (!("paused" in found)) return found;
  const { feature, paused } = found;
  const total = feature.plan && !feature.plan.too_big ? feature.plan.jobs.length : paused.index;
  deps.store.update(featureId, { state: "running", current_job: paused.index, progress: `job ${paused.index} of ${total}`, ...NO_PAUSE });
  makeJobOf(deps, featureId, paused.index, note, approvedChecksOfEarlierTry(deps, feature, paused.index));
  return { ok: true, feature: deps.store.get(featureId) ?? feature };
}

/** FR106: skip the paused job (only when nothing builds on it): the feature goes on to the next job, or is done after the last. */
export function skipFeatureJob(deps: FeatureMoveDeps, featureId: string): FeatureMoveResult {
  const found = pausedFor(deps, featureId, "skip");
  if (!("paused" in found)) return found;
  const { feature, paused } = found;
  const total = feature.plan && !feature.plan.too_big ? feature.plan.jobs.length : paused.index;
  const skipped_jobs = [...new Set([...(feature.skipped_jobs ?? []), paused.index])];
  if (paused.index >= total) {
    deps.store.update(featureId, { state: "done", skipped_jobs, done_at: new Date().toISOString(), progress: `job ${total} of ${total}`, ...NO_PAUSE });
  } else {
    const next = paused.index + 1;
    deps.store.update(featureId, { state: "running", skipped_jobs, current_job: next, progress: `job ${next} of ${total}`, ...NO_PAUSE });
    makeJobOf(deps, featureId, next);
  }
  return { ok: true, feature: deps.store.get(featureId) ?? feature };
}
