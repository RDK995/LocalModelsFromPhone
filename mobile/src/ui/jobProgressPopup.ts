/**
 * M51zzzg-T3 (FR93): when the Job screen's progress pop-up may open and when it stays open.
 */

import type { JobState } from "@shared/api";
import { progressButtonShown } from "./jobProgress";

/** A tap on the state line opens the pop-up only while the line is a button. */
export function openProgressPopup(state: JobState): boolean {
  return progressButtonShown(state);
}

/** The pop-up stays open only while it was open and the job is still clarifying or running. */
export function progressPopupStillOpen(open: boolean, state: JobState): boolean {
  return open && progressButtonShown(state);
}

export function closeProgressPopup(): false {
  return false;
}
