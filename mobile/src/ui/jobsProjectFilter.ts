/**
 * Pure logic of the Jobs screen's project filter (FR90). The filter applies to
 * the jobs the Mac returns; nothing is stored on the phone, and the Jobs screen
 * starts on All each time it opens.
 */

import type { JobView, Project } from "@shared/api";

/** The filter value: null means "All"; otherwise a project name. */
export type ProjectFilter = string | null;
export const ALL_PROJECTS: ProjectFilter = null;
export const ALL_PROJECTS_LABEL = "All";

export interface ProjectFilterChoice {
  label: string;
  project: ProjectFilter;
  testID: string;
}

/** "All" first (project null, testID "jobs-filter-all"), then one choice per project in the order given. */
export function projectFilterChoices(projects: Project[]): ProjectFilterChoice[] {
  return [
    { label: ALL_PROJECTS_LABEL, project: ALL_PROJECTS, testID: "jobs-filter-all" },
    ...projects.map((p) => ({ label: p.name, project: p.name, testID: `jobs-filter-${p.name}` })),
  ];
}

/** null -> every job unchanged, same order. A project name -> only jobs of that project, and only when it is in `projects`. */
export function filterJobsByProject(jobs: JobView[], filter: ProjectFilter, projects: Project[]): JobView[] {
  if (filter === null) return jobs.slice();
  if (!projects.some((p) => p.name === filter)) return [];
  return jobs.filter((j) => j.project === filter);
}

/** Sentence shown instead of an empty list when a chosen project has no jobs; null otherwise. */
export function noJobsForProjectMessage(filter: ProjectFilter, filteredCount: number): string | null {
  if (filter === null || filteredCount > 0) return null;
  return `No jobs for ${filter} yet.`;
}

export const NEW_JOB_PICK_PROJECT_MESSAGE = "Pick a project to start a job";

export type NewJobTarget =
  | { kind: "form"; project: string }
  | { kind: "none"; message: string | null };

/**
 * FR99: New job has no project row; it uses the Jobs filter's project. All -> pick-a-project
 * message; a listed project that is not ready -> not-ready sentence; a project not (yet) in the
 * list -> nothing to show (the list may still be loading). `ready` is the names of ready projects.
 */
export function newJobTarget(filter: ProjectFilter, projects: Project[], ready: string[]): NewJobTarget {
  if (filter === null) return { kind: "none", message: NEW_JOB_PICK_PROJECT_MESSAGE };
  if (ready.includes(filter)) return { kind: "form", project: filter };
  if (projects.some((p) => p.name === filter)) return { kind: "none", message: `${filter} is not ready for jobs yet.` };
  return { kind: "none", message: null };
}
