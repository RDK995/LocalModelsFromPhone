/**
 * FR89: tapping a project on the Projects screen opens Jobs with that project
 * as a route parameter. Pure helpers; nothing is stored on the phone.
 */

import type { Project } from "@shared/api";
import { ALL_PROJECTS, newJobProjectAfterFilter, type ProjectFilter } from "@/ui/jobsProjectFilter";

export const JOBS_PROJECT_PARAM = "project";

export function jobsRouteForProject(name: string): { pathname: "/jobs"; params: { project: string } } {
  return { pathname: "/jobs", params: { project: name } };
}

/** No parameter (the ☰ menu) -> All; otherwise the first non-empty project name. */
export function filterFromJobsParam(param: string | string[] | undefined): ProjectFilter {
  const values = Array.isArray(param) ? param : [param];
  for (const v of values) {
    if (typeof v === "string" && v !== "") return v;
  }
  return ALL_PROJECTS;
}

/** The New job project after Jobs opens: unchanged without a parameter; else the project if ready, otherwise nothing. */
export function newJobProjectFromRoute(
  current: string | null,
  param: string | string[] | undefined,
  projects: Project[]
): string | null {
  const filter = filterFromJobsParam(param);
  if (filter === null) return current;
  return newJobProjectAfterFilter(current, filter, projects);
}
