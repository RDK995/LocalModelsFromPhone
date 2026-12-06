/**
 * M63o / FR116 *Already paused*: a feature saved as `paused` before FR116 holds only a `pause_reason` (no step, no choices). This reads
 * the step from the reason's words and gives the choices that step offers, so no paused feature is left with only "stop".
 */

import { pauseChoices } from "./featureJobs";
import type { Feature, FeaturePauseStep } from "./featureStore";

/** What a legacy pause is given: the step and the choices it offers (suggested is always "try_again"). */
export interface LegacyPause {
  pause_step: FeaturePauseStep;
  pause_choices: NonNullable<Feature["pause_choices"]>;
  pause_suggested: "try_again";
}

const TRY_CARRY_STOP = ["try_again", "carry_on", "stop"] as const;
const TRY_STOP = ["try_again", "stop"] as const;

/** True when a paused feature has no usable choices: none, or only stop. */
function lacksChoices(feature: Feature): boolean {
  const choices = feature.pause_choices;
  return !choices || choices.length === 0 || (choices.length === 1 && choices[0] === "stop");
}

/** The step the reason's words name, or null when they name none. */
function stepOfReason(feature: Feature): FeaturePauseStep | null {
  const reason = feature.pause_reason ?? "";
  if (/^The feature model's checks did not fit the expected form/.test(reason) || /checks fix-up/.test(reason)) {
    return (feature.checks_proposals ?? []).some((p) => Array.isArray(p.jobs) && p.jobs.length > 0) ? "checks_fixup" : "plan";
  }
  if (/^The feature model's plan did not fit/.test(reason) || /^The feature plan could not/.test(reason) || /^The feature's plan can no longer be found/.test(reason)) return "plan";
  if (/^The feature model's question did not fit/.test(reason) || /^The feature questions could not be asked/.test(reason) || /^The feature model could not be asked/.test(reason)) return "questions";
  if (/^The feature branch could not be moved on/.test(reason)) return "fast_forward";
  if (/could not be made/.test(reason)) return "make_job";
  if (/^The project ".*" can no longer be found\.?$/.test(reason)) return "plan";
  return null;
}

/**
 * The step and choices for a feature paused with only a reason; null when the feature is not paused, or already has choices.
 * A `paused_job` makes it a job pause with FR106's choices; otherwise the reason's words decide; an unknown reason is "plan"
 * before the feature has a branch and "make_job" after it.
 */
export function legacyPauseStep(feature: Feature): LegacyPause | null {
  if (feature.state !== "paused" || !lacksChoices(feature)) return null;
  if (feature.paused_job && feature.plan && !feature.plan.too_big) {
    return { pause_step: "job", pause_choices: pauseChoices(feature.plan, feature.paused_job.index), pause_suggested: "try_again" };
  }
  const step = stepOfReason(feature) ?? (feature.branch ? "make_job" : "plan");
  const choices = step === "questions" || step === "checks_fixup" ? TRY_CARRY_STOP : TRY_STOP;
  return { pause_step: step, pause_choices: [...choices], pause_suggested: "try_again" };
}
