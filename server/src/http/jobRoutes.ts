/**
 * FR65 job routes (component C4 surface for the C16 jobs). Kept apart from buildRoutes.
 */

import { JobError, JobService, ReplyInProgressError, type JobModelOptions, type TaskLimits } from "../jobs/jobs";
import type { JobModelConfigResult } from "../jobs/jobModel";
import type { QueueMode } from "../jobs/jobQueue";
import type { Job } from "../jobs/jobStore";
import { jobActionsView } from "../jobs/jobActions";
import type { FeatureModelChat } from "../jobs/featureQuestions";
import { FeatureStore, featureHoldingProject, projectHeldReason } from "../jobs/featureStore";
import { dirname, join } from "path";
import { listProjects, readProjectsConfig } from "../jobs/projects";
import type { OllamaChatClient } from "../generations/manager";
import type { Route } from "./server";
import type { JobChangedFilesResponse, JobFileView, JobLiveWords } from "@shared/api";

export interface JobsOptions {
  /** Directory holding one <id>.json record per job. */
  jobsDir: string;
  /** Directory holding one git worktree per job, at <worktreesDir>/<job id>. */
  worktreesDir?: string;
  /** FR62(a) queue mode; defaults to DEFAULT_QUEUE_MODE ("start_at_once", the owner's decision). */
  queueMode?: QueueMode;
  /** FR62(c) per-task caps and clock; defaults are the Decisions values (tests shrink them). */
  taskLimits?: TaskLimits;
  /**
   * FR73 / FR3: before each model call a running job makes, load the job model through the model manager.
   * Off by default so tests with chat-only fake Ollamas run as before; the production server turns it on.
   */
  loadJobModel?: boolean;
  /**
   * FR77: the job model config read from the Mac; absent means the FR62(b) constants. When ok:false, every route that
   * can lead to a job model call is refused (409 job_model_config) and the scheduler refuses any job it would start.
   */
  jobModel?: JobModelConfigResult;
  /** FR78 (A): review every scenario proposal with a fresh job-model call before the owner sees it. On unless set to false (tests that script proposal replies turn it off). */
  scenarioReview?: boolean;
  /** FR223 (second part): when no fixed dispute rule decides, the review model judges the locked red test. On unless set to false. */
  disputeReview?: boolean;
  /** FR78 (B): review the new step definitions with a fresh job-model call before the red gate. On unless set to false (tests that script step-definition replies turn it off). */
  stepDefinitionReview?: boolean;
  /** FR100: directory holding one <id>.json record per feature; defaults to a "features" directory beside jobsDir. */
  featuresDir?: string;
  /** FR101: ask the feature model its clarifying questions. Off unless true; off, a feature stays "asking" and no feature-model call is made. */
  featureQuestions?: boolean;
  /** FR103: with a feature model, entering `planning` makes the planning call. */
  featurePlanning?: boolean;
  /** FR104: approving a feature's plan makes the feature's first job (on the feature branch). Off unless true; off, plan approval only makes the branch. */
  featureJobs?: boolean;
  /** FR242 (2): test seam for the screen kit lay-on's package install; absent, the lay-on runs the real `bun install`. */
  screenKitInstall?: (dir: string) => Promise<{ ok: true } | { ok: false; detail: string }>;
  /** FR105: before each feature job is made, the feature model rewrites the planned request (with a handoff note). Off unless true; needs `featureJobs` and a feature model. */
  featureRewrite?: boolean;
  /** FR107: after each approved feature job, the feature's checks run against the feature branch in the background. Off unless true; needs `featureJobs`. */
  featureChecks?: boolean;
  /**
   * FR163 (3): menu mode. A job in a project whose language has a check menu (TypeScript) picks its checks from the server's fixed
   * menu and gets the fixed menu step file; no step code is asked of the model. Off unless true (FR164 turns it on in main()).
   */
  checkMenu?: boolean;
  /** FR255 (4), TEST-ONLY: keeps the package/allow and package/refuse routes reachable by pausing a job on a valid package request. Production never sets it. */
  pausePackageRequestsForTests?: boolean;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}
const fail = (error: string, reason: string, status: number, extra: Record<string, unknown> = {}) =>
  json({ error, message: reason, reason, ...extra }, status);
/** FR6: 409 confirmation_required, the same body shape as a refused model load. */
const confirmationRequired = (error: ReplyInProgressError) =>
  json({ error: "confirmation_required", message: error.message, reasons: [...error.reasons] }, 409);
/** The body's `confirm` field; the body is optional, so a missing or non-JSON body has none. */
async function readConfirm(req: Request): Promise<unknown> {
  try {
    const raw: unknown = await req.json();
    return typeof raw === "object" && raw !== null ? (raw as { confirm?: unknown }).confirm : undefined;
  } catch {
    return undefined;
  }
}

export function buildJobRoutes(
  options: JobsOptions | undefined,
  projects: { configFile: string } | undefined,
  ollama: OllamaChatClient,
  /** FR73 / FR6 / FR77: the job-model port (used only when `options.loadJobModel`), the chat-reply check and the Ollama version reader. */
  models: JobModelOptions = {}
): { routes: Route[]; jobRunning: () => boolean; featureModel?: FeatureModelChat; service?: JobService } {
  if (!options) return { routes: [], jobRunning: () => false };
  const configResult = options.jobModel;
  const featureStore = new FeatureStore(options.featuresDir ?? join(dirname(options.jobsDir), "features"));
  const service = new JobService(options.jobsDir, ollama, (name) => {
    if (!projects) return null;
    try {
      return readProjectsConfig(projects.configFile).projects.find((p) => p.name === name) ?? null;
    } catch {
      return null;
    }
  }, options.worktreesDir, undefined, options.queueMode, options.taskLimits, {
    jobModel: options.loadJobModel ? models.jobModel : undefined,
    replyInProgress: models.replyInProgress,
    scenarioReview: options.scenarioReview,
    disputeReview: options.disputeReview,
    stepDefinitionReview: options.stepDefinitionReview,
    checkMenu: options.checkMenu,
    pausePackageRequestsForTests: options.pausePackageRequestsForTests,
    ollamaVersion: models.ollamaVersion,
    installedModels: models.installedModels,
    laterJobRequests: (id, index) => {
      const plan = featureStore.get(id)?.plan;
      return plan && !plan.too_big ? plan.jobs.slice(index).map((j) => j.request) : [];
    },
    config: configResult?.ok ? { model: configResult.model, numCtx: configResult.numCtx, reviewModel: configResult.reviewModel } : undefined,
    configRefusal: configResult && !configResult.ok ? configResult.reason : undefined,
  });
  /**
   * FR127: a job as served: the stored record plus the actions it would accept now and whether its work space exists (never stored).
   * FR228 (1): and, for a queued job, what holds the queue (`waiting_to_start_because`, null otherwise; computed now, never stored).
   */
  const served = (job: Job) => ({
    ...job,
    actions: jobActionsView(job),
    work_started: job.worktree !== null,
    waiting_to_start_because: job.state === "queued" ? service.waitingToStartBecause(job.id) : null,
  });
  /** FR77: 409 job_model_config while the job model config is unusable. */
  const configRefusal = (): Response | null =>
    configResult && !configResult.ok ? fail("job_model_config", configResult.reason, 409) : null;
  /**
   * FR77: a route that can lead to a job model call is refused while the config is unusable, before its body is read,
   * its job is looked up or any state changes.
   */
  const needsJobModel = (handler: Route["handler"]): Route["handler"] => (req, params, auth) => configRefusal() ?? handler(req, params, auth);
  const decide = (run: () => Job | null): Response => {
    try {
      const job = run();
      return job ? json(served(job)) : notFound();
    } catch (error) {
      // FR101: feature_call_running (a feature's model call waits for or holds the slot) is a 409 like wrong_state.
      if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" || error.code === "feature_call_running" ? 409 : 400);
      if (error instanceof ReplyInProgressError) return confirmationRequired(error);
      throw error;
    }
  };
  const notFound = () => fail("job_not_found", "There is no job with that id.", 404);
  const routes: Route[] = [
    {
      method: "POST",
      path: "/v1/jobs",
      handler: async (req) => {
        const refused = configRefusal();
        if (refused) return refused;
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          return fail("invalid_request", "The request body must be JSON with project and request.", 400);
        }
        const body = (typeof raw === "object" && raw !== null ? raw : {}) as { project?: unknown; request?: unknown };
        if (typeof body.request !== "string" || body.request.trim() === "") {
          return fail("invalid_request", "The request must not be empty.", 400);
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
        const holder = featureHoldingProject(featureStore, entry.name);
        if (holder) return fail("project_held_by_feature", projectHeldReason(holder), 409, { feature_id: holder.id });
        return json(service.create({ name: entry.name, language: entry.language }, body.request.trim()), 201);
      },
    },
    { method: "GET", path: "/v1/jobs", handler: (req) => {
        // FR96: deleted jobs are not listed; optional ?project=<name> keeps one project's jobs.
        const project = new URL(req.url).searchParams.get("project");
        const jobs = service.list().filter((job) => !job.deleted_at && (project === null || job.project === project)).map(served);
        return json({ jobs, queue_mode: service.queueMode });
      },
    },
    {
      // FR62(a) "Run queue". In run-on-my-word mode the queued jobs now start one at a time until the queue
      // is empty; in start-at-once mode it changes nothing. Always 200 with
      // { queue_mode, started: <id of the job this call started> | null, queued: <ids still waiting, in order> }.
      method: "POST",
      path: "/v1/jobs/run-queue",
      // FR6: when this would start a job while a chat reply is being written, it needs { "confirm": true } (409 confirmation_required).
      handler: needsJobModel(async (req) => {
        const confirm = await readConfirm(req);
        try {
          return json({ queue_mode: service.queueMode, ...service.runQueue(confirm) });
        } catch (error) {
          if (error instanceof ReplyInProgressError) return confirmationRequired(error);
          throw error;
        }
      }),
    },
    {
      method: "GET",
      path: "/v1/jobs/{id}",
      handler: (_req, params) => {
        const job = service.get(params.id);
        if (job?.deleted_at) return fail("job_deleted", "This job was deleted.", 410, { deleted_at: job.deleted_at });
        return job ? json(served(job)) : notFound();
      },
    },
    {
      // FR94: the words a job's model call is writing as they arrive; the record itself never carries them.
      method: "GET",
      path: "/v1/jobs/{id}/live",
      handler: (_req, params) => {
        const view = service.liveWords(params.id);
        return view ? json({ job_id: params.id, ...view } satisfies JobLiveWords) : notFound();
      },
    },
    {
      method: "GET",
      path: "/v1/jobs/{id}/sign-off",
      handler: (_req, params) => {
        try {
          const view = service.signOff(params.id);
          return view ? json(view) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, 409);
          throw error;
        }
      },
    },
    {
      // FR97: the files a ready_for_sign_off or approved job changed; 409 wrong_state for every other state.
      method: "GET",
      path: "/v1/jobs/{id}/files",
      handler: async (_req, params) => {
        try {
          const view = await service.changedFiles(params.id);
          return view ? json(view satisfies JobChangedFilesResponse) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, 409);
          throw error;
        }
      },
    },
    {
      // FR97: one changed file whole, GET /v1/jobs/{id}/file?path=<url-encoded path>; 409 wrong_state, 404 not_changed, 422 not_plain_text or too_long.
      method: "GET",
      path: "/v1/jobs/{id}/file",
      handler: async (req, params) => {
        const path = new URL(req.url).searchParams.get("path");
        if (!path) return fail("invalid_request", "A file needs its path: ?path=<the file's path>.", 400);
        try {
          const view = await service.changedFile(params.id, path);
          return view ? json(view satisfies JobFileView) : notFound();
        } catch (error) {
          if (error instanceof JobError) {
            const status = error.code === "not_changed" ? 404 : error.code === "not_plain_text" || error.code === "too_long" ? 422 : 409;
            return fail(error.code, error.reason, status);
          }
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/answers",
      handler: needsJobModel(async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const list = (raw as { answers?: unknown } | undefined)?.answers;
        try {
          const wellFormed = Array.isArray(list) && list.every((a) => typeof a === "object" && a !== null);
          // State is judged first so a wrong-state call is 409 whatever the body says.
          const job = service.answer(params.id, wellFormed ? (list as never) : [{ question: "bad" }]);
          return job ? json(served(job)) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
          throw error;
        }
      }),
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/approve",
      // FR6: when the job would start at once while a chat reply is being written, it needs { "confirm": true }.
      handler: needsJobModel(async (req, params) => {
        const confirm = await readConfirm(req);
        return decide(() => service.approve(params.id, confirm));
      }),
    },
    {
      // FR65: cancel a job that has not started (clarifying, waiting_for_you or queued); 409 wrong_state otherwise.
      method: "POST",
      path: "/v1/jobs/{id}/cancel",
      handler: (_req, params) => decide(() => service.cancel(params.id)),
    },
    {
      // FR96: "delete all dead jobs": deletes every stuck, stopped, thrown_away or not_agreed job (only one project's when
      // { "project": "<name>" } is given) and answers { deleted, ids }. Optional body { "confirm_reply": true } (FR6).
      method: "POST",
      path: "/v1/jobs/delete-dead",
      handler: async (req) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const body = typeof raw === "object" && raw !== null ? (raw as { project?: unknown; confirm_reply?: unknown }) : {};
        if (body.project !== undefined && body.project !== null && typeof body.project !== "string") {
          return fail("invalid_request", "project must be a project name.", 400);
        }
        try {
          return json(await service.deleteDead(typeof body.project === "string" ? body.project : null, body.confirm_reply));
        } catch (error) {
          if (error instanceof ReplyInProgressError) return confirmationRequired(error);
          throw error;
        }
      },
    },
    {
      // FR96: delete a job that has not started or has ended (clarifying, waiting_for_you, queued, stuck, stopped, thrown_away,
      // not_agreed); 409 wrong_state otherwise. The record stays with a `deleted_at` mark. Optional body { "confirm_reply": true } (FR6).
      method: "POST",
      path: "/v1/jobs/{id}/delete",
      handler: async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const body = typeof raw === "object" && raw !== null ? (raw as { confirm_reply?: unknown }) : {};
        try {
          const job = await service.delete(params.id, body.confirm_reply);
          return job ? json(served(job)) : notFound();
        } catch (error) {
          if (error instanceof ReplyInProgressError) return confirmationRequired(error);
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
          throw error;
        }
      },
    },
    {
      // FR73: stop a running job. It becomes "stopped" at once; its in-flight step is aborted and its worktree
      // goes back to its last commit (committed tasks kept). 409 wrong_state unless the job is running.
      method: "POST",
      path: "/v1/jobs/{id}/stop",
      handler: (_req, params) => decide(() => service.stop(params.id)),
    },
    {
      // FR70: answer a worker's package request. Allow runs the install in the worktree and the task carries
      // on; refuse tells the model. 409 wrong_state unless the job is waiting for a package answer.
      method: "POST",
      path: "/v1/jobs/{id}/package/allow",
      handler: needsJobModel(async (req, params) => {
        const confirm = await readConfirm(req);
        return decide(() => service.allowPackage(params.id, confirm));
      }),
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/package/refuse",
      handler: needsJobModel(async (req, params) => {
        const confirm = await readConfirm(req);
        return decide(() => service.refusePackage(params.id, confirm));
      }),
    },
    {
      // FR84: answer a worker's request to replace a library step's definition. 409 wrong_state unless the job is waiting for one.
      method: "POST",
      path: "/v1/jobs/{id}/library-step/allow",
      handler: needsJobModel(async (req, params) => {
        const confirm = await readConfirm(req);
        return decide(() => service.allowLibraryStep(params.id, confirm));
      }),
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/library-step/refuse",
      handler: needsJobModel(async (req, params) => {
        const confirm = await readConfirm(req);
        return decide(() => service.refuseLibraryStep(params.id, confirm));
      }),
    },
    {
      // FR71: answer the multiple-choice question about a task that keeps failing: {"choice": <option index>}.
      // 409 wrong_state unless the job is waiting for a task question; 400 invalid_request for a bad choice.
      method: "POST",
      path: "/v1/jobs/{id}/task-question",
      handler: needsJobModel(async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const body = typeof raw === "object" && raw !== null ? (raw as { choice?: unknown; confirm?: unknown }) : {};
        return decide(() => service.answerTaskQuestion(params.id, body.choice, body.confirm));
      }),
    },
    {
      // FR257 (2): carry a waiting job on without an answer (a package, a library step or a task question).
      // 409 wrong_state for any other wait, a decided item or no live wait.
      method: "POST",
      path: "/v1/jobs/{id}/carry-on",
      handler: needsJobModel(async (req, params) => {
        const confirm = await readConfirm(req);
        return decide(() => service.carryOn(params.id, confirm));
      }),
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/sign-off/approve",
      handler: async (_req, params) => {
        try {
          const job = await service.approveSignOff(params.id);
          return job ? json({ ...served(job), branch: job.worktree?.branch ?? null }) : notFound();
        } catch (error) {
          if (error instanceof JobError) return fail(error.code, error.reason, 409);
          throw error;
        }
      },
    },
    {
      // FR6: if the job would start at once during a chat reply, the body needs { "note": ..., "confirm": true }.
      method: "POST",
      path: "/v1/jobs/{id}/send-back",
      handler: needsJobModel(async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const body = typeof raw === "object" && raw !== null ? (raw as { note?: unknown; confirm?: unknown }) : {};
        try {
          const job = service.sendBack(params.id, body.note, body.confirm);
          return job ? json(served(job)) : notFound();
        } catch (error) {
          if (error instanceof ReplyInProgressError) return confirmationRequired(error);
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "invalid_request" ? 400 : 409);
          throw error;
        }
      }),
    },
    {
      // { "confirm": true } confirms deleting the work. FR6: throwing away an interrupted or stopped job, when a
      // queued job would then start at once during a chat reply, also needs { "confirm_reply": true } (409 confirmation_required).
      method: "POST",
      path: "/v1/jobs/{id}/throw-away",
      handler: async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const body = typeof raw === "object" && raw !== null ? (raw as { confirm?: unknown; confirm_reply?: unknown }) : {};
        try {
          const job = await service.throwAway(params.id, body.confirm, body.confirm_reply);
          return job ? json(served(job)) : notFound();
        } catch (error) {
          if (error instanceof ReplyInProgressError) return confirmationRequired(error);
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" ? 409 : 400);
          throw error;
        }
      },
    },
    {
      // FR75 / FR73: resume an interrupted or stopped job from its last commit; 409 wrong_state for any other state.
      // FR6: while a chat reply is being written it needs { "confirm": true } (409 confirmation_required).
      method: "POST",
      path: "/v1/jobs/{id}/resume",
      handler: async (req, params) => {
        const refused = configRefusal();
        if (refused) return refused;
        const confirm = await readConfirm(req);
        try {
          const job = await service.resume(params.id, confirm);
          return job ? json(served(job)) : notFound();
        } catch (error) {
          // FR101: feature_call_running (a feature's model call waits for or holds the slot) is a 409 like wrong_state.
          if (error instanceof JobError) return fail(error.code, error.reason, error.code === "wrong_state" || error.code === "feature_call_running" ? 409 : 400);
          if (error instanceof ReplyInProgressError) return confirmationRequired(error);
          throw error;
        }
      },
    },
    {
      method: "POST",
      path: "/v1/jobs/{id}/reject",
      handler: needsJobModel(async (req, params) => {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          raw = undefined;
        }
        const note = (typeof raw === "object" && raw !== null ? (raw as { note?: unknown }).note : undefined);
        return decide(() => service.reject(params.id, note));
      }),
    },
  ];
  return {
    routes,
    jobRunning: () => service.isRunning(),
    service,
    featureModel: options.featureQuestions ? (messages, format, attempt, step, onWait, onLog, featureId, onThinking) => service.featureModelChat(messages, format, attempt, step, onWait, onLog, featureId, onThinking) : undefined,
  };
}
