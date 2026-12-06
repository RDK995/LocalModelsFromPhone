/**
 * The planned request line on a feature job's screen (FR105). The rewritten
 * request is shown as the job's request; the planned one sits beneath it, but
 * only once the job's questions or scenarios reach the owner, and only when the
 * two texts differ (on a fallback they are the same, so nothing is added).
 */

import type { JobView } from "@shared/api";

export function plannedRequestLine(job: JobView, reachesOwner: boolean): string | null {
  if (!reachesOwner || job.feature === undefined) return null;
  const planned = job.planned_request;
  if (typeof planned !== "string" || planned.trim() === "") return null;
  if (planned.trim() === job.request.trim()) return null;
  return `Planned: ${planned}`;
}
