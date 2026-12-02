/**
 * FR263 (3), AC262: what the job page says for a feature job that is still
 * Getting ready (the feature's rewrite is fitting it to the code as it is now),
 * and that such a job offers no Delete of its own. No react-native import.
 */

import type { FeatureView, JobView } from "@shared/api";
import { canDelete } from "./jobDelete";
import { formatElapsed } from "./jobsScreen";

export const GETTING_READY_LINE = "Getting this job ready: fitting it to the code as it is now.";
export const GETTING_READY_WAITING_LINE = "Getting this job ready: waiting for the Mac.";

export function gettingReadyView(
  job: Pick<JobView, "state" | "feature" | "created_at">,
  feature: Pick<FeatureView, "waiting_for_mac"> | null,
  now: Date,
): { line: string; elapsed: string; featureId: string } | null {
  if (job.state !== "getting_ready" || job.feature === undefined) return null;
  return {
    line: feature?.waiting_for_mac === true ? GETTING_READY_WAITING_LINE : GETTING_READY_LINE,
    elapsed: formatElapsed(now.getTime() - Date.parse(job.created_at)),
    featureId: job.feature.id,
  };
}

/** Delete is hidden while Getting ready, even if the Mac's `actions.delete` says true. */
export function canDeleteOnJobPage(job: Pick<JobView, "state" | "actions">): boolean {
  return job.state === "getting_ready" ? false : canDelete(job);
}
