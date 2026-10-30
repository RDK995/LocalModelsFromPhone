/**
 * Feature screen finish logic (FR106, FR107, FR108): feature-check results,
 * pause choices, the stop confirmation and the done summary. Pure view logic and
 * send helpers; no native-UI import. app/feature/[id].tsx uses these.
 */

import type { FeatureCheckResult, FeatureView } from "@shared/api";
import type { APIClient } from "@/api/client";
import type { Result } from "@/ui/jobsScreen";
import { toResult } from "@/ui/featureScreen";

export interface CheckRow {
  name: string;
  result: FeatureCheckResult;
  text: string;
}

export const RESULT_WORDS: Record<FeatureCheckResult, string> = {
  pass: "Passes",
  fail: "Fails",
  not_yet_runnable: "Not yet runnable",
};

/** The latest feature-check run, or null when none ran. */
export function checksView(f: FeatureView): { summary: string; rows: CheckRow[] } | null {
  const runs = f.check_runs ?? [];
  if (runs.length === 0) return null;
  const latest = runs[runs.length - 1];
  return {
    summary: latest.summary,
    rows: latest.results.map((r) => ({
      name: r.name,
      result: r.result,
      text: `${r.name}: ${RESULT_WORDS[r.result]}${r.detail !== undefined && r.detail !== "" ? ` — ${r.detail}` : ""}`,
    })),
  };
}

export type PauseChoice = "try_again" | "carry_on" | "skip" | "replan";

export interface PauseChoiceView {
  choice: PauseChoice;
  label: string;
  suggested: boolean;
}

const PAUSE_ORDER: PauseChoiceView[] = [
  { choice: "try_again", label: "Try again (suggested)", suggested: true },
  { choice: "carry_on", label: "Carry on without it", suggested: false },
  { choice: "skip", label: "Skip this job", suggested: false },
  { choice: "replan", label: "Re-plan the rest", suggested: false },
];

/** What the owner may do about a paused feature, as the server allows. */
export function pauseChoicesView(f: FeatureView): PauseChoiceView[] {
  if (f.state !== "paused") return [];
  const allowed = f.pause_choices ?? [];
  return PAUSE_ORDER.filter((c) => allowed.includes(c.choice)).map((c) => ({ ...c }));
}

const PAUSE_STEP_WORDS: Record<NonNullable<FeatureView["pause_step"]>, string> = {
  questions: "Asking questions failed",
  plan: "Writing the plan failed",
  re_plan: "Re-planning failed",
  fast_forward: "Bringing the branch up to date failed",
  make_job: "Making a job failed",
  job: "A job did not finish",
  checks_fixup: "Writing the missing checks failed",
};

/** Plain words for the step a paused feature stopped at and why; null unless paused at a known step. */
export function pauseStepText(f: FeatureView): string | null {
  if (f.state !== "paused" || f.pause_step === undefined) return null;
  const step = PAUSE_STEP_WORDS[f.pause_step];
  if (step === undefined) return null;
  return f.pause_reason !== undefined && f.pause_reason !== "" ? `${step}: ${f.pause_reason}` : `${step}.`;
}

/** The feature can be stopped at any time before it has ended. */
export function canStopFeature(f: FeatureView): boolean {
  return f.state !== "done" && f.state !== "stopped" && f.state !== "not_agreed";
}

export const STOP_CONFIRM_TITLE = "Stop this feature?";
export const STOP_CONFIRM_MESSAGE =
  "Any job running now is stopped and thrown away. The feature branch is kept with every approved job.";

/** What a done feature shows, or null when it is not done. */
export function doneView(
  f: FeatureView
): { checksText: string; branchText: string; nothingMergedText: string } | null {
  if (f.state !== "done") return null;
  const checks = checksView(f);
  return {
    checksText: checks !== null ? checks.summary : "No feature checks were run",
    branchText: `Feature branch: ${f.branch !== undefined && f.branch !== "" ? f.branch : "unknown"}`,
    nothingMergedText: "Nothing was merged or pushed.",
  };
}

/** FR128: label and placeholder of the optional try-again note box. */
export const TRY_AGAIN_NOTE_LABEL = "What should change?";

/** The note to send with try again: trimmed, or undefined when the box is empty. */
export function tryAgainNote(text: string): string | undefined {
  const t = text.trim();
  return t === "" ? undefined : t;
}

export function sendTryAgain(
  client: Pick<APIClient, "tryAgainFeature">,
  id: string,
  note?: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.tryAgainFeature(id, note));
}

export function sendCarryOn(
  client: Pick<APIClient, "carryOnFeature">,
  id: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.carryOnFeature(id));
}

export function sendSkip(
  client: Pick<APIClient, "skipFeatureJob">,
  id: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.skipFeatureJob(id));
}

export function sendReplan(
  client: Pick<APIClient, "replanFeature">,
  id: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.replanFeature(id));
}
