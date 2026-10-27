/**
 * Pure logic of the Jobs screen's tabs (FR109, M63b): Features on the left,
 * Jobs on the right. The screen always opens on Features and the chosen tab is
 * not stored on the phone. The FR90 filter row applies to both tabs. No
 * react-native import.
 */

import type { JobView, Project } from "@shared/api";
import type { NewJobTarget, ProjectFilter } from "@/ui/jobsProjectFilter";

export type JobsTab = "features" | "jobs";

/** FR109: the screen always opens on Features; the tab is never stored on the phone. */
export const INITIAL_JOBS_TAB: JobsTab = "features";

/** Features on the left, Jobs on the right. */
export const JOBS_TABS: ReadonlyArray<{ tab: JobsTab; label: string; testID: string }> = [
  { tab: "features", label: "Features", testID: "jobs-tab-features" },
  { tab: "jobs", label: "Jobs", testID: "jobs-tab-jobs" },
];

/** Jobs not made by a feature (no `feature` field), order kept. */
export function singleJobsOnly(jobs: JobView[]): JobView[] {
  return jobs.filter((j) => j.feature === undefined);
}

export const NEW_FEATURE_PICK_PROJECT_MESSAGE = "Pick a project to start a feature";

/** FR99 rules for the New feature form; same shape as newJobTarget. */
export function newFeatureFormTarget(filter: ProjectFilter, projects: Project[], ready: string[]): NewJobTarget {
  if (filter === null) return { kind: "none", message: NEW_FEATURE_PICK_PROJECT_MESSAGE };
  if (ready.includes(filter)) return { kind: "form", project: filter };
  if (projects.some((p) => p.name === filter)) return { kind: "none", message: `${filter} is not ready for features yet.` };
  return { kind: "none", message: null };
}

/** Words for an empty Features tab; null when count > 0. */
export function noFeaturesMessage(filter: ProjectFilter, count: number): string | null {
  if (count > 0) return null;
  return filter === null ? "No features yet." : `No features for ${filter} yet.`;
}

/** Words for an empty Jobs tab; null when count > 0. */
export function noSingleJobsMessage(filter: ProjectFilter, count: number): string | null {
  if (count > 0) return null;
  return filter === null ? "No single jobs yet." : `No single jobs for ${filter} yet.`;
}
