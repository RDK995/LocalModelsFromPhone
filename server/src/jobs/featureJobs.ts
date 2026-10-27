/**
 * FR104 (component C16): the jobs a feature makes. Job `index` (1-based) is made from the plan's job at that place: an ordinary
 * job on the feature's project whose request is the planned request, whose worktree later starts from the feature branch.
 * The feature's record then says which job it is on ("job <n> of <m>").
 */

import type { FeatureCheckRun } from "@shared/api";
import type { FeatureJobRequestRecord, Job } from "./jobStore";
import { branchTip, fastForwardBranch } from "./worktree";
import { FeatureStore, type Feature } from "./featureStore";
import type { Proposal, Step } from "./scenarios";

/** FR107: the distinct step texts of the feature checks: a new step's text, or a library step's phrase. */
export function featureCheckSteps(checks: Proposal | undefined): string[] {
  const out = new Set<string>();
  const add = (s: Step) => out.add("new_step" in s ? s.new_step : s.phrase);
  for (const sc of checks?.scenarios ?? []) for (const s of [...sc.given, ...sc.when, ...sc.then]) add(s);
  return [...out];
}

export interface FeatureJobDeps {
  store: FeatureStore;
  /** Makes an ordinary job; the link makes its worktree start from the feature branch. */
  createJob: (
    project: { name: string; language: string },
    request: string,
    feature: { id: string; index: number; total: number; branch: string; check_steps?: string[] },
    featureRequest?: FeatureJobRequestRecord
  ) => Job;
}

/** Makes job `index` (1-based) of the feature's plan and records it on the feature. Throws, with words, when it cannot. */
export function startFeatureJob(
  deps: FeatureJobDeps,
  featureId: string,
  index: number,
  /** FR105: the request to make the job with (rewritten or planned) and the fields recorded on it; without it, the planned request. */
  made?: { request: string; record: FeatureJobRequestRecord }
): { feature: Feature; job: Job } {
  const feature = deps.store.get(featureId);
  if (!feature) throw new Error("The feature can no longer be found.");
  const plan = feature.plan;
  if (!plan || plan.too_big) throw new Error("The feature has no plan to make jobs from.");
  if (!feature.branch) throw new Error("The feature has no branch to make jobs from.");
  const planned = plan.jobs[index - 1];
  if (!planned) throw new Error(`The plan has no job ${index}.`);
  const total = plan.jobs.length;
  const checkSteps = featureCheckSteps(plan.checks);
  const job = deps.createJob(
    { name: feature.project, language: feature.language },
    made?.request ?? planned.request,
    { id: feature.id, index, total, branch: feature.branch, ...(checkSteps.length > 0 ? { check_steps: checkSteps } : {}) },
    made?.record
  );
  const updated = deps.store.update(feature.id, {
    state: "running",
    jobs: [...(feature.jobs ?? []), { id: job.id, title: planned.title }],
    // FR108: with the rewrite path, every handoff note and rewritten request is kept on the feature's record.
    ...(made
      ? {
          job_requests: [
            ...(feature.job_requests ?? []),
            { index, job_id: job.id, ...made.record, rewritten_request: made.request, at: new Date().toISOString() },
          ],
        }
      : {}),
    current_job: index,
    progress: `job ${index} of ${total}`,
  });
  return { feature: updated ?? feature, job };
}

export interface FeatureApprovalDeps extends FeatureJobDeps {
  /** The project's folder by name, or null. */
  projectFolder: (name: string) => string | null;
  /** FR105: makes job `index` with the feature model's rewrite (never throws on a failed rewrite); only set with `featureRewrite`. */
  makeJob?: (featureId: string, index: number) => Promise<unknown>;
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
  const pause = (reason: string) => void deps.store.update(feature.id, { state: "paused", pause_reason: reason });
  markApproved();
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
  if (link.index >= link.total) {
    deps.store.update(feature.id, { state: "done", done_at: new Date().toISOString(), progress: `job ${link.total} of ${link.total}` });
    return;
  }
  const next = link.index + 1;
  const pauseUnmade = (error: unknown) =>
    pause(`Job ${next} could not be made: ${error instanceof Error ? error.message : String(error)}`);
  if (deps.makeJob) {
    // FR105: the rewrite is a long model call, so the next job is made in the background; the sign-off does not wait for it.
    void deps.makeJob(feature.id, next).catch(pauseUnmade);
    return;
  }
  try {
    startFeatureJob(deps, feature.id, next);
  } catch (error) {
    pauseUnmade(error);
  }
}
