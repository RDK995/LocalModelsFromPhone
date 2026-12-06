/**
 * FR100 feature routes: ask for a feature on a ready project and read it back. FR101 / FR115: with a feature model, the questions
 * are asked in rounds of 1 to 5 (at most 3 rounds), a round's answers are sent together over HTTP, and the questions are cut short
 * with "enough".
 */

import { FeatureStore, featureHoldingProject, isFeatureEnded, projectHeldReason, type Feature, type FeaturePlan } from "../jobs/featureStore";
import { MAX_FEATURE_QUESTION_ROUNDS, featureQuestionRounds, runFeatureQuestion, waitingFeatureRound, type FeatureModelChat, type FeatureQuestionDeps } from "../jobs/featureQuestions";
import { legacyChecksFixUp, planFromChecks, runFeaturePlan } from "../jobs/featurePlan";
import { legacyPauseStep } from "../jobs/featureLegacyPause";
import { renderFeature, renderPlainText, type ProposedScenario } from "../jobs/scenarios";
import { createFeatureBranch } from "../jobs/worktree";
import { needsScreen } from "../jobs/screenKit";
import { layScreenKit } from "../jobs/screenKitLay";
import { alreadyDoneEvidence, type CarriedChecks, currentJobId, gettingReadyStoppedWords, latestEntriesByIndex, makeJobOf, moveOnFromApprovedJob, onFeatureJobAlreadyDone, onFeatureJobApproved, onFeatureJobEnded, replaceFeatureChecksOfJob, retryFeatureJob, skipFeatureJob, startFeatureJob, type FeatureMoveResult } from "../jobs/featureJobs";
import { featureCommentary } from "../jobs/featureCommentary";
import { buildHandoffNote } from "../jobs/featureHandoff";
import { runFeatureChecks } from "../jobs/featureChecks";
import { makeFeatureJobWithRewrite, resumeGettingReadyJob, type FeatureRewriteDeps } from "../jobs/featureRewrite";
import { JobError, ReplyInProgressError, type JobService } from "../jobs/jobs";
import { neverStarted } from "../jobs/jobQueue";
import type { Job, JobState } from "../jobs/jobStore";
import { listProjects, readProjectsConfig } from "../jobs/projects";
import type { Route } from "./server";
import type { FeatureCommentaryResponse, FeatureLiveView, FeaturesListResponse } from "@shared/api";
import type { JobsOptions } from "./jobRoutes";
import { dirname, join } from "path";
import { spawnSync } from "child_process";

/** FR103: the third rejected plan ends the feature as not agreed. */
const MAX_PLAN_REJECTIONS = 3;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}
const fail = (error: string, reason: string, status: number, extra: Record<string, unknown> = {}) =>
  json({ error, message: reason, reason, ...extra }, status);

const moved = (result: FeatureMoveResult): Response => (result.ok ? json(result.feature) : fail(result.error, result.reason, result.status));

/** FR116: true while the feature is paused at the failed checks fix-up (a feature paused before FR116 has no fix-up record yet: it is built when needed). */
const atChecksFixUp = (feature: Feature): boolean => feature.state === "paused" && feature.pause_step === "checks_fixup";
/** FR116: the pause fields a feature drops when it moves on from a pause. */
/** FR116: a job or the feature branch could not be made or started: try again or stop. */
const MAKE_JOB_PAUSE = { pause_step: "make_job", pause_choices: ["try_again", "stop"], pause_suggested: "try_again" } as const satisfies Partial<Feature>;
const CLEAR_PAUSE = { pause_reason: undefined, pause_choices: undefined, pause_step: undefined, pause_suggested: undefined } as const;
/** FR116: the feature's `pause_decisions` with the owner's choice about the pause it is at added; FR128: with the owner's note, if any. */
const recordDecision = (feature: Feature, choice: "try_again" | "carry_on" | "stop", note?: string) => ({
  pause_decisions: [
    ...(feature.pause_decisions ?? []),
    { at: new Date().toISOString(), step: feature.pause_step ?? ("checks_fixup" as const), choice, ...(feature.pause_reason ? { reason: feature.pause_reason } : {}), ...(note ? { note } : {}) },
  ],
});

/** FR117: the plain sentence for a feature that has no model call and no job words to show. */
export function waitingSentence(feature: Feature, jobState?: JobState): string {
  if (feature.waiting_for_mac) return "Waiting for the Mac";
  switch (feature.state) {
    case "waiting_for_you":
    case "waiting_for_plan_approval":
    case "paused":
      return "Waiting for you";
    case "asking":
    case "planning":
      return "Getting the next step ready";
    case "running": {
      // Between calls the sentence follows the current job's own state; an unknown or missing job keeps the starting sentence.
      const n = feature.current_job;
      if (jobState === "waiting_for_you" || jobState === "ready_for_sign_off") return "Waiting for you";
      if (n && (jobState === "queued" || jobState === "approved")) return `Job ${n} is waiting to start`;
      if (n && (jobState === "running" || jobState === "clarifying")) return `Job ${n} is running`;
      return n ? `Job ${n} is starting` : "The job is starting";
    }
    case "done":
      return "The feature is done";
    case "stopped":
      return "The feature was stopped";
    case "not_agreed":
      return "The plan was not agreed";
  }
}

/** FR117: the id of the job the running feature is on (the entry numbered `current_job`, else the last made). */
function liveJobIdOf(feature: Feature): string | undefined {
  const jobs = feature.jobs ?? [];
  const current = jobs.find((job, i) => (job.index ?? i + 1) === feature.current_job) ?? jobs[jobs.length - 1];
  return current?.id;
}

export function buildFeatureRoutes(options: JobsOptions | undefined, projects: { configFile: string } | undefined, featureModel?: FeatureModelChat, jobService?: JobService): Route[] {
  if (!options) return [];
  const store = new FeatureStore(options.featuresDir ?? join(dirname(options.jobsDir), "features"));
  const projectFolder = (name: string): string | null => {
    if (!projects) return null;
    try {
      return readProjectsConfig(projects.configFile).projects.find((p) => p.name === name)?.folder ?? null;
    } catch {
      return null;
    }
  };
  // FR104: an approved feature job moves the feature on (branch, next job, or done); jobs stay ordinary.
  const createJob = (p: { name: string; language: string }, r: string, link: { id: string; index: number; total: number; branch: string; check_steps?: string[]; checks?: ProposedScenario[] }, record?: Parameters<JobService["create"]>[3], note?: string, carried?: CarriedChecks) =>
    jobService!.create(p, r, link, record, note, carried);
  // FR105: with the rewrite on (and a feature model), each feature job is made after the feature model rewrote its request, in the background.
  const rewriteJobs = Boolean(options.featureJobs && options.featureRewrite && featureModel && jobService);
  // FR128: `note`, the owner's try-again note, goes to the rewrite and the job made for that try only.
  const rewriteDeps = (): FeatureRewriteDeps => ({
    store,
    createJob,
    // FR263: the job's record is made at once, getting ready, and started on the same record after the rewrite.
    createGettingReadyJob: (p, r, link, note, carried) => jobService!.createGettingReady(p, r, link, note, carried),
    startGettingReadyJob: (id, language, request, record) => jobService!.startGettingReady(id, language, request, record),
    stuckGettingReadyJob: (id, reason) => jobService!.stuckGettingReady(id, reason),
    stopGettingReadyJob: (id, reason) => jobService!.stopGettingReady(id, reason),
    chat: featureModel!,
    projectFolder,
    getJob: (id) => jobService!.get(id),
    onWait: (id, waiting) => void store.update(id, { waiting_for_mac: waiting }),
  });
  const makeRewrittenJob = (featureId: string, index: number, note?: string, carried?: CarriedChecks): Promise<void> =>
    makeFeatureJobWithRewrite(rewriteDeps(), featureId, index, note, carried);
  // FR107: with the checks on, each approval starts the feature's checks on the branch tip, in the background.
  const runChecks =
    options.featureChecks && projects
      ? async (feature: Feature, afterJob: number) => {
          const entry = readProjectsConfig(projects.configFile).projects.find((p) => p.name === feature.project);
          if (!entry || !feature.branch || !feature.plan || feature.plan.too_big) throw new Error("The feature's checks cannot be run.");
          return runFeatureChecks({
            folder: entry.folder,
            branch: feature.branch,
            language: entry.language as "typescript" | "python",
            commands: entry.commands,
            plan: feature.plan,
            afterJob,
          });
        }
      : undefined;
  // FR220 (2): the first plan's checks run once on the project's current branch (the ref the feature branch is made from at approval).
  const runBaseChecks =
    options.featureChecks && projects
      ? async (feature: Feature, plan: FeaturePlan) => {
          const entry = readProjectsConfig(projects.configFile).projects.find((p) => p.name === feature.project);
          if (!entry) throw new Error("The project can no longer be found.");
          const head = spawnSync("git", ["symbolic-ref", "--short", "HEAD"], { cwd: entry.folder, encoding: "utf-8" });
          const branch = head.stdout.trim();
          if (head.status !== 0 || !branch) throw new Error("The project is not on a branch.");
          return runFeatureChecks({ folder: entry.folder, branch, language: entry.language as "typescript" | "python", commands: entry.commands, plan, afterJob: 0 });
        }
      : undefined;
  const approvalDeps = { store, projectFolder, createJob, makeJob: rewriteJobs ? makeRewrittenJob : undefined, runChecks };
  if (options.featureJobs && jobService) {
    jobService.onSignOffApproved((job) => onFeatureJobApproved(approvalDeps, job));
    // FR131: an approved rewrite of a feature job's checks replaces the feature's saved checks for that job.
    jobService.onFeatureChecksRewritten((job, checks) => {
      if (job.feature) replaceFeatureChecksOfJob(store, job.feature.id, job.feature.index, checks);
    });
    jobService.onFeatureJobEnded((job) => onFeatureJobEnded({ store }, job));
    // FR216 (2): a feature job whose planned checks the previous job's check run already passed ends as already done; the feature moves on.
    jobService.onFeatureJobAlreadyDone({
      evidence: (job) => {
        const feature = job.feature ? store.get(job.feature.id) : null;
        return feature && job.feature ? alreadyDoneEvidence(feature, job.feature.index) : null;
      },
      ended: (job) => onFeatureJobAlreadyDone(approvalDeps, job),
    });
  }
  const deps = (featureModel: FeatureModelChat): FeatureQuestionDeps => ({
    store,
    chat: featureModel,
    jobsDir: options.jobsDir,
    projectFolder,
    checkMenu: options.checkMenu,
    runBaseChecks,
    projectCommands: (name) => {
      if (!projects) return undefined;
      try {
        return readProjectsConfig(projects.configFile).projects.find((p) => p.name === name)?.commands;
      } catch {
        return undefined;
      }
    },
    onPlanning: (id) => startPlan(id),
    // FR101: the record says the feature waits for the Mac while its model call waits for a running job; only the flag changes.
    onWait: (id, waiting) => {
      store.update(id, { waiting_for_mac: waiting });
    },
  });
  /** FR103: with planning on and a feature model, the planning call starts in the background. FR128: `note` is for this try only. */
  const startPlan = (id: string, note?: string): void => {
    if (!featureModel || !options.featurePlanning) return;
    void runFeaturePlan(deps(featureModel), id, note).catch(() => {});
  };
  /** FR101: the next question starts in the background; nothing happens without a feature model. FR128: `note` is for this try only. */
  const askNext = (id: string, note?: string): void => {
    if (!featureModel) return;
    void runFeatureQuestion(deps(featureModel), id, note).catch(() => {});
  };
  /** M63o: the checks fix-up record of a feature paused at "checks_fixup"; a pause saved before FR116 has none, so it is built from its last checks answer and stored. */
  const fixUpOf = async (feature: Feature): Promise<NonNullable<Feature["checks_fixup"]> | null> => {
    if (feature.checks_fixup) return feature.checks_fixup;
    if (!featureModel) return null;
    const built = await legacyChecksFixUp(deps(featureModel), feature);
    if (built) store.update(feature.id, { checks_fixup: built });
    return built;
  };
  /** FR242 (2): lays the screen kit on the feature's branch; null to carry on, or the 409 response when the feature is stopped. */
  const layKitOrStop = async (feature: Feature, folder: string, branch: string): Promise<Response | null> => {
    const at = () => new Date().toISOString();
    const kept = (paths: string[]) => paths.map((path) => ({ at: at(), kind: "screen_kit_file_kept" as const, detail: `The project's own ${path} was kept as it is and not overwritten by the screen kit.` }));
    const partial = (merges: { path: string; note: string }[]) =>
      merges.map(({ path, note }) => ({ at: at(), kind: "screen_kit_file_kept" as const, detail: `The project's own ${path} was merged, not left as it is: ${note}.` }));
    let outcome: Awaited<ReturnType<typeof layScreenKit>>;
    try {
      outcome = await layScreenKit({ projectFolder: folder, branch, install: options.screenKitInstall });
    } catch (error) {
      outcome = { result: "failed", reason: `Setting up the screen kit failed: ${error instanceof Error ? error.message : String(error)}`, kept: [] };
    }
    const add = (events: NonNullable<Feature["events"]>, patch: Partial<Feature> = {}) =>
      store.update(feature.id, { events: [...(store.get(feature.id)?.events ?? []), ...events], ...patch });
    if (outcome.result === "present") {
      add([{ at: at(), kind: "screen_kit_present", detail: "The screen kit was already in the project, so nothing was added." }]);
      return null;
    }
    if (outcome.result === "set") {
      add([{ at: at(), kind: "screen_kit_set", detail: "The screen kit was set up on the feature's branch before the first job.", commit: outcome.commit, files: outcome.files }, ...kept(outcome.kept), ...partial(outcome.partial)]);
      return null;
    }
    add([{ at: at(), kind: "screen_kit_failed", detail: outcome.reason }, ...kept(outcome.kept)], { state: "stopped", stopped_at: at(), stopped_reason: outcome.reason, waiting_for_mac: false });
    return fail("screen_kit_failed", outcome.reason, 409);
  };
  /**
   * FR103 / FR104 / FR116: the feature's branch and, with `featureJobs`, its first job; a failure pauses at "make_job". FR128: `note`,
   * the owner's try-again note, goes to the first job's rewrite and the job's own calls only.
   */
  const branchAndFirstJob = async (feature: Feature & { plan: FeaturePlan }, note?: string): Promise<Response> => {
  const folder = projectFolder(feature.project);
  let running: ReturnType<FeatureStore["update"]>;
  let made: Awaited<ReturnType<typeof createFeatureBranch>>;
  try {
    if (folder === null) throw new Error(`The project "${feature.project}" can no longer be found.`);
    made = await createFeatureBranch(folder, feature.id);
    running = store.update(feature.id, { state: "running", ...CLEAR_PAUSE, branch: made.branch, base_commit: made.base_commit, plan_approved_at: new Date().toISOString() });
  } catch (error) {
    const reason = `The feature's branch could not be made: ${error instanceof Error ? error.message : String(error)}`;
    store.update(feature.id, { state: "paused", pause_reason: reason, ...MAKE_JOB_PAUSE });
    return fail("branch_failed", reason, 409);
  }
  // FR104: right after the branch, the feature's first job (only with `featureJobs`; without it, as in M55).
  if (!options.featureJobs) return json(running);
  // FR242 (2): a TypeScript feature that names a screen gets the screen kit laid on its branch, once, before its first job is made.
  if (feature.language === "typescript" && needsScreen(feature.description, feature.plan.jobs)) {
    const stopped = await layKitOrStop(feature, folder!, made.branch);
    if (stopped) return stopped;
  }
  if (rewriteJobs && running) {
    // FR105: answer at once; job 1 is made in the background after its request is rewritten.
    const total = feature.plan.jobs.length;
    const answer = store.update(feature.id, { progress: `job 1 of ${total}`, current_job: 1 }) ?? running;
    void makeRewrittenJob(feature.id, 1, note).catch((error) =>
      store.update(feature.id, { state: "paused", pause_reason: `The feature's first job could not be made: ${error instanceof Error ? error.message : String(error)}`, ...MAKE_JOB_PAUSE })
    );
    return json(answer);
  }
  try {
    if (!jobService) throw new Error("jobs are not available");
    return json(startFeatureJob({ store, createJob }, feature.id, 1, undefined, note).feature);
  } catch (error) {
    const reason = `The feature's first job could not be made: ${error instanceof Error ? error.message : String(error)}`;
    store.update(feature.id, { state: "paused", pause_reason: reason, ...MAKE_JOB_PAUSE });
    return fail("job_failed", reason, 409);
  }
  };
  /**
   * FR106 / FR116: asks the feature model for a new list of the jobs from the paused job on; `patch` adds to the feature's update.
   * FR128: `tryNote` is the owner's note for this try of the re-plan.
   */
  const startReplan = async (feature: Feature, patch: Partial<Feature> = {}, tryNote?: string): Promise<Response> => {
    const paused = feature.paused_job!;
    const folder = projectFolder(feature.project);
    let note: string;
    try {
      if (folder === null) throw new Error(`the project "${feature.project}" can no longer be found`);
      const latest = latestEntriesByIndex(feature);
      const jobs = latest.map((j) => jobService?.get(j.id) ?? null).filter((j): j is Job => j !== null);
      note = await buildHandoffNote({ folder, feature: { ...feature, jobs: latest }, jobs, nextIndex: paused.index });
    } catch (error) {
      return fail("replan_failed", `The handoff note could not be made: ${error instanceof Error ? error.message : String(error)}`, 409);
    }
    const planning = store.update(feature.id, {
      state: "planning",
      pause_choices: undefined,
      pause_step: undefined,
      pause_suggested: undefined,
      replan: { from_index: paused.index, reason: feature.pause_reason ?? "", handoff_note: note, rejections: [], started_at: new Date().toISOString() },
      ...patch,
    });
    startPlan(feature.id, tryNote);
    return json(planning);
  };
  // FR263 (5), (7): a job a restart left getting_ready lost its rewrite (memory only): it goes back to its feature, never left as it is.
  if (jobService) {
    for (const job of jobService.list().filter((j) => j.state === "getting_ready")) {
      if (!rewriteJobs) jobService.stopGettingReady(job.id, "Stopped at server start because feature jobs cannot be made ready again here.");
      else
        void resumeGettingReadyJob(rewriteDeps(), job.id).catch((error) => {
          const feature = job.feature ? store.get(job.feature.id) : null;
          if (feature && feature.state === "running")
            store.update(feature.id, { state: "paused", pause_reason: `The feature's job could not be made: ${error instanceof Error ? error.message : String(error)}`, ...MAKE_JOB_PAUSE });
        });
    }
  }
  // FR108: a restart cut off any feature-model call in flight; nothing is waiting for the Mac any more, and the call is made again.
  for (const feature of store.list()) {
    // M63o / FR116 *Already paused*: a pause saved with only a reason gets the step and choices its reason names, once.
    const legacy = legacyPauseStep(feature);
    if (legacy) store.update(feature.id, legacy);
    if (feature.waiting_for_mac) store.update(feature.id, { waiting_for_mac: false });
    if (feature.state === "asking") askNext(feature.id);
    else if (feature.state === "planning") startPlan(feature.id);
  }
  return [
    {
      method: "POST",
      path: "/v1/features",
      handler: async (req) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with project and description.", 400);
        }
        const body = (typeof raw === "object" && raw !== null ? raw : {}) as { project?: unknown; description?: unknown };
        if (typeof body.description !== "string" || body.description.trim() === "") {
          return fail("invalid_request", "The description must not be empty.", 400);
        }
        if (typeof body.project !== "string" || !projects) {
          return fail("unknown_project", "No project with that name is listed.", 404);
        }
        let entry;
        try {
          entry = readProjectsConfig(projects.configFile).projects.find((p) => p.name === body.project);
        } catch (error) {
          return fail("projects_config_invalid", error instanceof Error ? error.message : String(error), 500);
        }
        if (!entry) return fail("unknown_project", `No project named "${body.project}" is listed.`, 404);
        const [status] = listProjects([entry]);
        if (status.state !== "ready") {
          return fail("project_refused", status.message, 409, { reason: status.reason, message: status.message });
        }
        const holder = featureHoldingProject(store, entry.name);
        if (holder) return fail("project_held_by_feature", projectHeldReason(holder), 409, { feature_id: holder.id });
        const created = store.create({ name: entry.name, language: entry.language }, body.description);
        askNext(created.id);
        return json(created, 201);
      },
    },
    {
      method: "GET",
      path: "/v1/features",
      handler: (req) => {
        const project = new URL(req.url).searchParams.get("project");
        const features = store.list().filter((f) => project === null || f.project === project);
        return json({ features } satisfies FeaturesListResponse);
      },
    },
    {
      method: "GET",
      path: "/v1/features/{id}",
      handler: (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        const waitingRound = waitingFeatureRound(feature);
        return json(waitingRound ? { ...feature, waiting_round: waitingRound } : feature);
      },
    },
    {
      // FR117: the words a feature is writing now (memory only): its model call's, else its running job's, else a plain sentence.
      method: "GET",
      path: "/v1/features/{id}/live",
      handler: (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        const call = jobService?.featureLiveWords(feature.id);
        if (call?.in_flight) return json({ feature_id: feature.id, kind: "call", step: call.step, thinking: call.thinking, words: call.words } satisfies FeatureLiveView);
        const jobId = feature.state === "running" ? liveJobIdOf(feature) : undefined;
        const jobWords = jobId ? jobService?.liveWords(jobId) : null;
        if (jobId && jobWords?.in_flight) {
          return json({ feature_id: feature.id, kind: "job", step: jobWords.step, thinking: "", words: jobWords.words, job_id: jobId } satisfies FeatureLiveView);
        }
        return json({ feature_id: feature.id, kind: "waiting", step: null, thinking: "", words: "", waiting: waitingSentence(feature, jobId ? jobService?.get(jobId)?.state : undefined) } satisfies FeatureLiveView);
      },
    },
    {
      // FR117: everything the feature has done, in plain words, newest first, built from its record (no model call).
      method: "GET",
      path: "/v1/features/{id}/commentary",
      handler: (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        return json({ feature_id: feature.id, lines: featureCommentary(feature) } satisfies FeatureCommentaryResponse);
      },
    },
    {
      method: "POST",
      path: "/v1/features/{id}/answers",
      handler: async (req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with an answer.", 400);
        }
        const waiting = waitingFeatureRound(feature);
        if (!waiting) return fail("no_question_waiting", "No question is waiting for an answer from you.", 409);
        const body = (typeof raw === "object" && raw !== null ? raw : {}) as { answers?: unknown; answer?: unknown };
        const given: unknown[] = Array.isArray(body.answers) ? body.answers : waiting.questions.length === 1 && body.answer !== undefined ? [body.answer] : [];
        const count = waiting.questions.length;
        if (given.length !== count || !given.every((a) => typeof a === "string" && a.trim() !== "")) {
          return fail("invalid_request", count === 1 ? "Send an answer for the question." : `Send one answer for each of the ${count} questions.`, 400);
        }
        const group = featureQuestionRounds(feature).find((g) => g.round === waiting.round)!;
        const questions = (feature.questions ?? []).map((q, i) => {
          const at = group.indexes.indexOf(i);
          return at === -1 ? q : { ...q, answer: (given[at] as string).trim() };
        });
        const question_rounds = feature.question_rounds?.map((r) => (r.round === waiting.round ? { ...r, answered_at: new Date().toISOString() } : r));
        const patch = question_rounds ? { questions, question_rounds } : { questions };
        if (waiting.round >= MAX_FEATURE_QUESTION_ROUNDS) {
          const planning = store.update(feature.id, { ...patch, state: "planning", questions_ended: { at: new Date().toISOString(), by: "round_limit", round: waiting.round } });
          startPlan(feature.id);
          return json(planning);
        }
        const updated = store.update(feature.id, { ...patch, state: "asking" });
        askNext(feature.id);
        return json(updated);
      },
    },
    {
      method: "POST",
      path: "/v1/features/{id}/enough",
      handler: (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        if (feature.state !== "waiting_for_you" && feature.state !== "asking") {
          return fail("not_asking", "The feature is not being asked questions, so there is nothing to cut short.", 409);
        }
        const planning = store.update(feature.id, {
          state: "planning",
          questions_ended: { at: new Date().toISOString(), by: "owner", round: featureQuestionRounds(feature).length },
        });
        startPlan(feature.id);
        return json(planning);
      },
    },
    {
      method: "POST",
      path: "/v1/features/{id}/plan/approve",
      handler: async (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        if (feature.state !== "waiting_for_plan_approval" || !feature.plan) {
          return fail("not_waiting_for_approval", "The feature is not waiting for you to approve a plan.", 409);
        }
        if (feature.plan.too_big) {
          return fail("plan_too_big", "This feature is too big to approve. Send it back with a note, or stop it.", 409);
        }
        // FR106: approving a re-planned list makes no new branch; the feature goes on with the new job list from the paused job.
        const replan = feature.replan;
        if (replan?.proposed) {
          const kept = feature.plan.jobs.slice(0, replan.from_index - 1);
          let plan: FeaturePlan = { ...feature.plan, jobs: [...kept, ...replan.proposed] };
          let checksChange: { checks_replaced: FeaturePlan["checks"]["scenarios"]; checks_with: FeaturePlan["checks"]["scenarios"] } | undefined;
          // FR112: the new plan's checks are the kept jobs' checks, unchanged, then the new jobs' checks. A plan made before FR112 has
          // no check_jobs: all its checks are kept and the merged plan gets none. A re-plan stored before FR112 has no proposed checks:
          // the checks stay as they were.
          const added = replan.proposed_checks;
          if (added) {
            const old = feature.plan.checks.scenarios;
            const oldJobs = feature.plan.check_jobs;
            const isKept = (i: number) => oldJobs === undefined || oldJobs[i] < replan.from_index;
            const keptScenarios = old.filter((_, i) => isKept(i));
            const merged = { feature: feature.plan.checks.feature, scenarios: [...keptScenarios, ...added.proposal.scenarios] };
            plan = {
              ...plan,
              checks: merged,
              checks_feature: renderFeature(merged),
              checks_text: renderPlainText(merged).text,
              check_jobs: oldJobs === undefined ? undefined : [...oldJobs.filter((_, i) => isKept(i)), ...added.check_jobs],
            };
            if (plan.check_jobs === undefined) delete plan.check_jobs;
            checksChange = { checks_replaced: old.filter((_, i) => !isKept(i)), checks_with: added.proposal.scenarios };
          }
          const replans = [
            ...(feature.replans ?? []),
            { from_index: replan.from_index, replaced: feature.plan.jobs.slice(replan.from_index - 1), with: replan.proposed, ...(checksChange ?? {}), approved_at: new Date().toISOString(), jobs_before: (feature.jobs ?? []).length },
          ];
          const going = store.update(feature.id, {
            state: "running",
            plan,
            replans,
            replan: undefined,
            paused_job: undefined,
            ...CLEAR_PAUSE,
            current_job: replan.from_index,
            progress: `job ${replan.from_index} of ${plan.jobs.length}`,
          });
          if (options.featureJobs) makeJobOf({ store, createJob, makeJob: rewriteJobs ? makeRewrittenJob : undefined }, feature.id, replan.from_index);
          return json(store.get(feature.id) ?? going);
        }
        return branchAndFirstJob(feature as Feature & { plan: FeaturePlan });
      },
    },
    {
      method: "POST",
      path: "/v1/features/{id}/plan/reject",
      handler: async (req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with a note.", 400);
        }
        const note = typeof raw === "object" && raw !== null ? (raw as { note?: unknown }).note : undefined;
        if (typeof note !== "string" || note.trim() === "") return fail("invalid_request", "The note must not be empty.", 400);
        if (feature.state !== "waiting_for_plan_approval" || !feature.plan) {
          return fail("not_waiting_for_approval", "The feature is not waiting for you to approve a plan.", 409);
        }
        // FR106: a re-planned list rejected a third time returns the feature to paused, not to not agreed.
        const replan = feature.replan;
        if (replan?.proposed) {
          const rejections = [...replan.rejections, { proposed: replan.proposed, ...(replan.proposed_checks ? { proposed_checks: replan.proposed_checks } : {}), note: note.trim(), at: new Date().toISOString() }];
          if (rejections.length >= MAX_PLAN_REJECTIONS) {
            // FR116: the re-plan step failed: try again or stop.
            return json(store.update(feature.id, { state: "paused", pause_reason: "The re-planned list of jobs was rejected 3 times.", pause_step: "re_plan", pause_choices: ["try_again", "stop"], pause_suggested: "try_again", replan: undefined }));
          }
          const again = store.update(feature.id, { state: "planning", replan: { ...replan, proposed: undefined, proposed_checks: undefined, new_jobs: undefined, rejections }, job_list: undefined });
          startPlan(feature.id);
          return json(again);
        }
        const plan_rejections = [...(feature.plan_rejections ?? []), { plan: feature.plan, note: note.trim(), at: new Date().toISOString() }];
        if (plan_rejections.length >= MAX_PLAN_REJECTIONS) {
          return json(store.update(feature.id, { state: "not_agreed", plan_rejections }));
        }
        const planning = store.update(feature.id, { state: "planning", plan: undefined, plan_rejections, job_list: undefined });
        startPlan(feature.id);
        return json(planning);
      },
    },
    {
      // FR106: a paused feature asks the feature model for a new list of the jobs not yet approved; it is approved or rejected as a plan is.
      method: "POST",
      path: "/v1/features/{id}/replan",
      handler: async (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        if (feature.state !== "paused" || !feature.paused_job || !feature.plan || feature.plan.too_big || !feature.pause_choices?.includes("replan")) {
          return fail("feature_not_paused", "The feature is not paused on a job, so there is nothing to re-plan.", 409);
        }
        return startReplan(feature);
      },
    },
    {
      // FR106: stop the feature at any time it has not ended. The branch is kept; the project is released; a feature job running
      // now is stopped (FR73) and thrown away (FR72). Optional body { "confirm_reply": true } (FR6), as the job throw-away.
      method: "POST",
      path: "/v1/features/{id}/stop",
      handler: async (req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const confirmReply = typeof raw === "object" && raw !== null ? (raw as { confirm_reply?: unknown }).confirm_reply : undefined;
        const jobId = currentJobId(feature);
        const job = jobId && jobService ? jobService.get(jobId) : null;
        // A stopped feature whose current job is still stopped (a chat reply held the throw-away) has this left to do.
        const unfinished = feature.state === "stopped" && job?.state === "stopped" && !neverStarted(job);
        if (isFeatureEnded(feature.state) && !unfinished) {
          return fail("feature_ended", `The feature is ${feature.state === "not_agreed" ? "not agreed" : feature.state}; there is nothing left to stop.`, 409);
        }
        // Stopped first, so the job's throw-away does not pause the feature again.
        const stopped = unfinished
          ? feature
          : store.update(feature.id, {
              // FR116: stopping at a pause is a choice the record keeps.
              ...(feature.state === "paused" && feature.pause_step ? recordDecision(feature, "stop") : {}),
              state: "stopped",
              stopped_at: new Date().toISOString(),
              pause_choices: undefined,
              pause_step: undefined,
              pause_suggested: undefined,
              waiting_for_mac: false,
            }) ?? feature;
        if (jobId && jobService && job) {
          try {
            if (job.state === "running") {
              jobService.stop(jobId);
              await jobService.throwAway(jobId, true, confirmReply);
            } else if (job.state === "stopped") {
              await jobService.throwAway(jobId, true, confirmReply);
            } else if (["clarifying", "waiting_for_you", "queued"].includes(job.state) && !job.worktree) {
              jobService.cancel(jobId);
            } else if (job.state === "getting_ready") {
              // FR263 (4): a job still getting ready ends stopped; when its rewrite reply comes nothing starts for it.
              jobService.stopGettingReady(jobId, gettingReadyStoppedWords("stopped"));
            }
          } catch (error) {
            if (error instanceof ReplyInProgressError) {
              return json({ error: "confirmation_required", message: error.message, reasons: [...error.reasons] }, 409);
            }
            if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
            throw error;
          }
        }
        return json(store.get(feature.id) ?? stopped);
      },
    },
    {
      // FR106: a paused feature tries its paused job again: a new job for the same planned job, rewritten afresh.
      method: "POST",
      path: "/v1/features/{id}/try-again",
      handler: async (req, params) => {
        // FR116: at any pause, try again re-runs the step that failed (3 fresh attempts for a model call) and records the choice.
        // FR128: an optional body { "note": string }; a note (trimmed, not empty) is kept with the choice and given to every model
        // call of the step tried again, for this try only. No body, or no note, is as before.
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const given = typeof raw === "object" && raw !== null ? (raw as { note?: unknown }).note : undefined;
        if (given !== undefined && typeof given !== "string") return fail("invalid_request", "The note must be text.", 400);
        const note = given?.trim() || undefined;
        const feature = store.get(params.id);
        const job = feature?.pause_step === "job" || (feature && !feature.pause_step && feature.paused_job);
        if (!feature || feature.state !== "paused" || job) {
          const result = retryFeatureJob({ store, createJob, makeJob: rewriteJobs ? makeRewrittenJob : undefined, getJob: (id) => jobService?.get(id) ?? null }, params.id, note);
          if (!result.ok || !feature) return moved(result);
          return json(store.update(feature.id, recordDecision(feature, "try_again", note)) ?? result.feature);
        }
        const decided = recordDecision(feature, "try_again", note);
        switch (feature.pause_step) {
          case "checks_fixup": {
            if (!atChecksFixUp(feature)) break;
            const fix = await fixUpOf(feature);
            if (!fix) break;
            if (fix.missing.length === 0) {
              const plan = planFromChecks(fix.title, fix.jobs, fix.feature_title ?? "Feature checks", fix.kept);
              return json(store.update(feature.id, { ...decided, state: "waiting_for_plan_approval", plan, title: plan.title, checks_fixup: undefined, ...CLEAR_PAUSE }));
            }
            const planning = store.update(feature.id, { ...decided, state: "planning", ...CLEAR_PAUSE });
            startPlan(feature.id, note);
            return json(planning);
          }
          case "questions": {
            const asking = store.update(feature.id, { ...decided, state: "asking", ...CLEAR_PAUSE });
            askNext(feature.id, note);
            return json(asking);
          }
          case "plan": {
            const planning = store.update(feature.id, { ...decided, state: "planning", ...CLEAR_PAUSE });
            startPlan(feature.id, note);
            return json(planning);
          }
          case "re_plan": {
            if (!feature.paused_job || !feature.plan || feature.plan.too_big) break;
            return startReplan(feature, { ...decided, pause_reason: undefined }, note);
          }
          case "fast_forward": {
            const jobId = currentJobId(feature);
            const made = jobId && jobService ? jobService.get(jobId) : null;
            if (!made) break;
            store.update(feature.id, { ...decided, state: "running", ...CLEAR_PAUSE });
            await moveOnFromApprovedJob(approvalDeps, feature.id, made);
            return json(store.get(feature.id));
          }
          case "make_job": {
            store.update(feature.id, { ...decided, ...CLEAR_PAUSE });
            if (!feature.branch) {
              if (!feature.plan || feature.plan.too_big) break;
              return branchAndFirstJob(feature as Feature & { plan: FeaturePlan }, note);
            }
            // The job that could not be made: the current one, or the one after it when the current one was approved.
            const current = feature.current_job ?? 1;
            const currentId = currentJobId(feature);
            const entry = (feature.jobs ?? []).find((j) => j.id === currentId);
            const index = entry?.outcome === "approved" || entry?.outcome === "already_done" ? current + 1 : current;
            const total = feature.plan && !feature.plan.too_big ? feature.plan.jobs.length : index;
            store.update(feature.id, { state: "running", current_job: index, progress: `job ${index} of ${total}` });
            makeJobOf({ store, createJob, makeJob: rewriteJobs ? makeRewrittenJob : undefined }, feature.id, index, note);
            return json(store.get(feature.id));
          }
        }
        return fail("nothing_to_try_again", "The feature is not paused at a step that can be tried again.", 409);
      },
    },
    {
      // FR116: a feature paused at the checks fix-up carries on without it: the jobs still without checks go ahead with none.
      method: "POST",
      path: "/v1/features/{id}/carry-on",
      handler: async (_req, params) => {
        const feature = store.get(params.id);
        if (!feature) return fail("feature_not_found", "There is no feature with that id.", 404);
        // FR116: at the question step, carry on ends the questions; planning goes ahead with the answers so far.
        if (feature.state === "paused" && feature.pause_step === "questions") {
          const planning = store.update(feature.id, {
            ...recordDecision(feature, "carry_on"),
            state: "planning",
            questions_ended: { at: new Date().toISOString(), by: "owner", round: featureQuestionRounds(feature).length },
            ...CLEAR_PAUSE,
          });
          startPlan(feature.id);
          return json(planning);
        }
        const fix = atChecksFixUp(feature) ? await fixUpOf(feature) : null;
        if (!fix) return fail("nothing_to_carry_on", "The feature is not paused at a step it can carry on without.", 409);
        const plan: FeaturePlan = { ...planFromChecks(fix.title, fix.jobs, fix.feature_title ?? fix.title, fix.kept), ...(fix.missing.length > 0 ? { no_check_jobs: fix.missing } : {}) };
        return json(store.update(feature.id, { ...recordDecision(feature, "carry_on"), state: "waiting_for_plan_approval", plan, title: plan.title, checks_fixup: undefined, ...CLEAR_PAUSE }));
      },
    },
    {
      // FR106: a paused feature skips its paused job, only when no later job builds on it.
      method: "POST",
      path: "/v1/features/{id}/skip",
      handler: (_req, params) => moved(skipFeatureJob({ store, createJob, makeJob: rewriteJobs ? makeRewrittenJob : undefined }, params.id)),
    },
  ];
}
