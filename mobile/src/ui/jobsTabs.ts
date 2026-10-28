/**
 * Pure logic of the Jobs screen's tabs (FR109, M63b): Features on the left,
 * Jobs on the right. The screen always opens on Features and the chosen tab is
 * not stored on the phone. The FR90 filter row applies to both tabs. M63d
 * (FR109 Look, tab bar): the style objects for the underline tab bar, built
 * from the palette in `look.ts`. No react-native import.
 */

import type { JobView, Project } from "@shared/api";
import type { NewJobTarget, ProjectFilter } from "@/ui/jobsProjectFilter";
import type { Look } from "@/ui/look";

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

/** M63d (FR109 Look): each half of the tab bar is at least this tall. */
export const TAB_MIN_HEIGHT = 44;

/** M63d (FR109 Look): the line under the chosen tab's half. */
export const TAB_UNDERLINE_HEIGHT = 2;

/** The palette roles the tab bar uses (no new colour literals). */
export type TabBarLook = Pick<Look, "accent" | "textSecondary" | "divider">;

/** M63d (FR109 Look): the bar under the filter row; full width, thin divider underneath. */
export function tabBarStyle(look: TabBarLook) {
  return {
    flexDirection: "row" as const,
    alignSelf: "stretch" as const,
    borderBottomWidth: 1,
    borderBottomColor: look.divider,
  };
}

/** M63d (FR109 Look): one half of the bar; equal width, chosen half has the teal line. */
export function tabItemStyle(look: TabBarLook, selected: boolean) {
  return {
    flex: 1,
    minHeight: TAB_MIN_HEIGHT,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderBottomWidth: TAB_UNDERLINE_HEIGHT,
    borderBottomColor: selected ? look.accent : "transparent",
  };
}

/** M63d (FR109 Look): bold teal for the chosen tab, plain grey for the other. */
export function tabLabelStyle(look: TabBarLook, selected: boolean) {
  return {
    color: selected ? look.accent : look.textSecondary,
    fontWeight: selected ? ("700" as const) : ("400" as const),
  };
}
