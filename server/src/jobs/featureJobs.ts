/**
 * FR104 (component C16): the jobs a feature makes. Job `index` (1-based) is made from the plan's job at that place: an ordinary
 * job on the feature's project whose request is the planned request, whose worktree later starts from the feature branch.
 * The feature's record then says which job it is on ("job <n> of <m>").
 */

import type { Job } from "./jobStore";
import { FeatureStore, type Feature } from "./featureStore";

export interface FeatureJobDeps {
  store: FeatureStore;
  /** Makes an ordinary job; the link makes its worktree start from the feature branch. */
  createJob: (
    project: { name: string; language: string },
    request: string,
    feature: { id: string; index: number; total: number; branch: string }
  ) => Job;
}

/** Makes job `index` (1-based) of the feature's plan and records it on the feature. Throws, with words, when it cannot. */
export function startFeatureJob(deps: FeatureJobDeps, featureId: string, index: number): { feature: Feature; job: Job } {
  const feature = deps.store.get(featureId);
  if (!feature) throw new Error("The feature can no longer be found.");
  const plan = feature.plan;
  if (!plan || plan.too_big) throw new Error("The feature has no plan to make jobs from.");
  if (!feature.branch) throw new Error("The feature has no branch to make jobs from.");
  const planned = plan.jobs[index - 1];
  if (!planned) throw new Error(`The plan has no job ${index}.`);
  const total = plan.jobs.length;
  const job = deps.createJob({ name: feature.project, language: feature.language }, planned.request, {
    id: feature.id,
    index,
    total,
    branch: feature.branch,
  });
  const updated = deps.store.update(feature.id, {
    state: "running",
    jobs: [...(feature.jobs ?? []), { id: job.id, title: planned.title }],
    current_job: index,
    progress: `job ${index} of ${total}`,
  });
  return { feature: updated ?? feature, job };
}
