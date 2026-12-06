/**
 * FR105 (M58): just before a feature job is made, the feature model rewrites the planned request so it fits the code as it now is
 * on the feature branch. The call has FR101's three attempts; when all fail the planned request is used and the feature goes on
 * (FR105 overrides FR101's pause here). A failure to make the job itself still throws, and the caller pauses the feature.
 */

import { buildCodeMap } from "./codeMap";
import { buildHandoffNote } from "./featureHandoff";
import { gettingReadyStartupStoppedWords, gettingReadyStoppedWords, latestEntriesByIndex, makeGettingReadyFeatureJob, startGettingReadyFeatureJob, type CarriedChecks, type FeatureGettingReadyDeps, type FeatureJobDeps } from "./featureJobs";
import { MAX_FEATURE_QUESTION_ATTEMPTS, withTryAgainNote, type FeatureModelChat } from "./featureQuestions";
import { featureCallLogger, type Feature } from "./featureStore";
import type { FeatureJobRequestRecord, Job } from "./jobStore";
import { withBranchCheckout } from "./worktree";

export const REWRITE_MAX_CHARS = 2000;

export const FEATURE_REWRITE_SCHEMA = {
  type: "object",
  properties: { request: { type: "string" } },
  required: ["request"],
} as const;

export const FEATURE_REWRITE_INSTRUCTION =
  "You are helping build a feature in a software project, one job at a time. Rewrite the planned job request so it fits the code as it " +
  "now is on the feature branch, keeping the planned job's goal. Write it in plain words, the way an owner would type it into New job, " +
  'and reply with JSON only: {"request": "..."}.';

/** Valid when the reply parses to an object with a non-empty request of at most 2000 characters (trimmed). */
export function validateRewriteReply(content: string): { ok: true; request: string } | { ok: false; detail: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { ok: false, detail: "the reply was not JSON" };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { ok: false, detail: "the reply was not a JSON object" };
  const request = (parsed as { request?: unknown }).request;
  if (typeof request !== "string" || request.trim() === "") return { ok: false, detail: "the request is missing or empty" };
  if (request.trim().length > REWRITE_MAX_CHARS) return { ok: false, detail: `the request is longer than ${REWRITE_MAX_CHARS} characters` };
  return { ok: true, request: request.trim() };
}

export interface FeatureRewriteDeps extends FeatureJobDeps, FeatureGettingReadyDeps {
  chat: FeatureModelChat;
  projectFolder: (name: string) => string | null;
  /** The job record by id (null when gone). */
  getJob: (id: string) => Job | null;
  /** FR101: the feature's model call waits for the Mac (true) or has started after waiting (false). */
  onWait?: (id: string, waiting: boolean) => void;
}

/**
 * FR263: makes planned job `index` at once in state getting_ready (listed on the feature), rewrites its request, then starts that same
 * job with the rewritten (or planned) request. Throws, with words, when the job cannot be made (a failed rewrite does not throw: the
 * planned request is used). Starts nothing when the feature is no longer running after the rewrite. FR128: `tryAgainNote`, the owner's
 * try-again note, is given to the rewrite call and kept on the job made, for its own model calls.
 */
export async function makeFeatureJobWithRewrite(deps: FeatureRewriteDeps, featureId: string, index: number, tryAgainNote?: string, carried?: CarriedChecks): Promise<void> {
  const feature = deps.store.get(featureId);
  if (!feature) throw new Error("The feature can no longer be found.");
  const plan = feature.plan;
  if (!plan || plan.too_big) throw new Error("The feature has no plan to make jobs from.");
  if (!feature.branch) throw new Error("The feature has no branch to make jobs from.");
  const planned = plan.jobs[index - 1];
  if (!planned) throw new Error(`The plan has no job ${index}.`);
  const folder = deps.projectFolder(feature.project);
  if (folder === null) throw new Error(`the project "${feature.project}" can no longer be found`);

  // FR106: a retried job has two entries; the note reads the latest try of each plan job, so position i is plan job i + 1 again.
  const latest = latestEntriesByIndex(feature);
  const jobs = latest.map((j) => deps.getJob(j.id)).filter((j): j is Job => j !== null);
  // FR263 (1): the job's record exists, getting ready, before the rewrite; the note above was read from the feature as it was before it.
  const { job } = makeGettingReadyFeatureJob(deps, featureId, index, tryAgainNote, carried);
  try {
    await rewriteAndStart(deps, { feature, branch: feature.branch, planned, total: plan.jobs.length, folder, latest, jobs }, featureId, index, job.id, tryAgainNote);
  } catch (error) {
    // FR263 (6): the job's record exists, so a failure to make it leaves it stuck with the reason (the caller still pauses the feature).
    deps.stuckGettingReadyJob(job.id, error instanceof Error ? error.message : String(error));
    throw error;
  }
}

/**
 * FR263 (5), (7): at server start, the getting_ready job `jobId` (its rewrite was in memory and is gone) is handed back to its feature.
 * Feature running: the rewrite reruns from the beginning for that same job, which then moves on as after a first try (the try-again note
 * and carried checks stay on the record). Feature not running or gone, or the job has no feature: it ends stopped, with words. Throws
 * when the rerun cannot be made (after leaving the job stuck with the reason); the caller pauses the feature, as for a first try.
 */
export async function resumeGettingReadyJob(deps: FeatureRewriteDeps, jobId: string): Promise<void> {
  const job = deps.getJob(jobId);
  if (!job || job.state !== "getting_ready") return;
  const link = job.feature;
  const feature = link ? deps.store.get(link.id) : null;
  if (!link || !feature || feature.state !== "running") {
    deps.stopGettingReadyJob(jobId, gettingReadyStartupStoppedWords(feature?.state ?? null));
    return;
  }
  try {
    const plan = feature.plan;
    if (!plan || plan.too_big) throw new Error("The feature has no plan to make jobs from.");
    if (!feature.branch) throw new Error("The feature has no branch to make jobs from.");
    const planned = plan.jobs[link.index - 1];
    if (!planned) throw new Error(`The plan has no job ${link.index}.`);
    const folder = deps.projectFolder(feature.project);
    if (folder === null) throw new Error(`the project "${feature.project}" can no longer be found`);
    // the note reads the feature as it was before this job: its own entry is left out, an earlier try of the same plan job is not
    const before = { ...feature, jobs: (feature.jobs ?? []).filter((entry) => entry.id !== jobId) };
    const latest = latestEntriesByIndex(before);
    const jobs = latest.map((entry) => deps.getJob(entry.id)).filter((j): j is Job => j !== null);
    await rewriteAndStart(deps, { feature: before, branch: feature.branch, planned, total: plan.jobs.length, folder, latest, jobs }, feature.id, link.index, jobId, job.try_again_note);
  } catch (error) {
    deps.stuckGettingReadyJob(jobId, error instanceof Error ? error.message : String(error));
    throw error;
  }
}

/** FR105 / FR263 (2): the rewrite for the getting_ready job `jobId`, then its start with the rewritten (or planned) request. */
async function rewriteAndStart(
  deps: FeatureRewriteDeps,
  made: { feature: Feature; branch: string; planned: { title: string; request: string }; total: number; folder: string; latest: NonNullable<Feature["jobs"]>; jobs: Job[] },
  featureId: string,
  index: number,
  jobId: string,
  tryAgainNote?: string
): Promise<void> {
  const { feature, branch, planned, total, folder, latest, jobs } = made;
  const note = await buildHandoffNote({ folder, feature: { ...feature, jobs: latest }, jobs, nextIndex: index });

  let request = planned.request;
  let outcome: FeatureJobRequestRecord["request_rewrite"];
  let detail = "";
  try {
    const codeMap = await withBranchCheckout(folder, branch, (dir) => buildCodeMap(dir));
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: FEATURE_REWRITE_INSTRUCTION },
      {
        role: "user",
        content: withTryAgainNote(
          [
            `Project: ${feature.project}\nLanguage: ${feature.language}`,
            `Handoff note (the feature so far):\n${note}`,
            `Code map of the feature branch as it now is (files and the names in them):\n${codeMap || "(empty)"}`,
            `The planned job request (job ${index} of ${total}, "${planned.title}"):\n${planned.request}`,
          ].join("\n\n"),
          tryAgainNote
        ),
      },
    ];
    const still = () => {
      const f = deps.store.get(featureId);
      return f && f.state === "running" ? f : null;
    };
    let rewritten: string | null = null;
    for (let attempt = 1; attempt <= MAX_FEATURE_QUESTION_ATTEMPTS && rewritten === null; attempt++) {
      try {
        const content = await deps.chat(messages, FEATURE_REWRITE_SCHEMA as unknown as Record<string, unknown>, attempt, "feature_rewrite", (waiting) => {
          if (!waiting || still()) deps.onWait?.(featureId, waiting);
        }, featureCallLogger(deps.store, featureId), featureId);
        const reply = validateRewriteReply(content);
        if (reply.ok) rewritten = reply.request;
        else {
          detail = reply.detail;
          messages.push(
            { role: "assistant", content },
            { role: "user", content: `That reply did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` }
          );
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
    }
    if (rewritten !== null) {
      request = rewritten;
      outcome = { outcome: "rewritten" };
    } else {
      outcome = { outcome: "fell_back", reason: `The rewrite failed ${MAX_FEATURE_QUESTION_ATTEMPTS} attempts (${detail}), so the planned request is used.` };
    }
  } catch (error) {
    // the code map could not be made: nothing to rewrite from, so the planned request is used
    outcome = { outcome: "fell_back", reason: `The rewrite could not be tried (${error instanceof Error ? error.message : String(error)}), so the planned request is used.` };
  }

  // a stopped or paused feature starts no step for the job; FR263 (4), (7): the job ends stopped, never left getting_ready
  const current: Feature | null = deps.store.get(featureId);
  if (!current || current.state !== "running") {
    deps.stopGettingReadyJob(jobId, gettingReadyStoppedWords(current?.state ?? null));
    return;
  }
  startGettingReadyFeatureJob(deps, featureId, index, jobId, { request, record: { planned_request: planned.request, request_rewrite: outcome, handoff_note: note } });
}
