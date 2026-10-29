/**
 * M63t-T1 (FR117): the feature progress pop-up, as pure logic.
 * The feature's state words are a button in every feature state, so opening has no state check.
 */

import type { FeatureCommentaryResponse, FeatureLiveView } from "@shared/api";
import { createJobPoller } from "./jobsScreen";
import type { PollUpdate, JobPollerOptions } from "./jobsScreen";

export function openFeaturePopup(): true {
  return true;
}

export function closeFeaturePopup(): false {
  return false;
}

export interface FeatureLiveWindowState {
  kind: FeatureLiveView["kind"] | null;
  step: string | null;
  thinking: string;
  words: string;
  waiting: string;
}

export const EMPTY_FEATURE_LIVE_WINDOW: FeatureLiveWindowState = {
  kind: null,
  step: null,
  thinking: "",
  words: "",
  waiting: "",
};

/** Pure: the next window state from the newest live answer; the newest answer replaces the old one. */
export function nextFeatureLiveWindow(_prev: FeatureLiveWindowState, live: FeatureLiveView): FeatureLiveWindowState {
  return {
    kind: live.kind,
    step: live.step,
    thinking: live.thinking,
    words: live.words,
    waiting: live.waiting ?? "",
  };
}

/** What the lower part of the pop-up shows, one entry per line or block. */
export function featureLiveWindowLines(state: FeatureLiveWindowState): string[] {
  switch (state.kind) {
    case "call":
      return [`Thinking: ${state.thinking}`, `Answer: ${state.words}`];
    case "job":
      return [state.words];
    case "waiting":
      return [state.waiting];
    default:
      return [];
  }
}

/** The server already sends the lines newest first; keep that order. */
export function featureCommentaryLines(r: FeatureCommentaryResponse): string[] {
  return [...r.lines];
}

export interface FeaturePopupPollerOptions {
  load: () => Promise<FeatureLiveView>;
  onUpdate: (r: PollUpdate<FeatureLiveView>) => void;
  intervalMs?: number;
  timers?: JobPollerOptions<FeatureLiveView>["timers"];
}

/** Polls the live route; the screen starts it when the pop-up opens and stops it when it closes. */
export function createFeaturePopupPoller(opts: FeaturePopupPollerOptions): { start(): void; stop(): void } {
  return createJobPoller<FeatureLiveView>({ ...opts, intervalMs: opts.intervalMs ?? 2000 });
}
