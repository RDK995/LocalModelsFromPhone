/**
 * FR89: tapping a project on the Projects screen opens Jobs with that project
 * as a route parameter. Pure helpers; nothing is stored on the phone.
 */

import { ALL_PROJECTS, type ProjectFilter } from "@/ui/jobsProjectFilter";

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

/** FR111: the one project the Jobs screen shows - the first non-empty value, else null (go to Projects). */
export function projectFromJobsParam(param: string | string[] | undefined): string | null {
  const values = Array.isArray(param) ? param : [param];
  for (const v of values) {
    if (typeof v === "string" && v !== "") return v;
  }
  return null;
}
