/**
 * Pure logic for the live line under a streaming reply (FR60):
 * "↓ <n> tokens · <s>s". While streaming, <n> is the phone's estimate;
 * when the done event arrives it is replaced by the Mac's exact eval_count.
 */

/** The counter fields carried on the stream accumulator. */
export interface ReplyCounterState {
  thinking: string;
  content: string;
  /** Send time (ms, from an injectable clock); absent means no line is shown. */
  startedAt?: number;
  /** Time the done event arrived; stops the seconds. */
  finishedAt?: number;
  /** Exact token count from the done event; replaces the estimate. */
  evalCount?: number;
  /** Status of the done event; only a normal finish ("complete") makes evalCount trustworthy. */
  doneStatus?: "complete" | "cancelled";
}

/** Estimator: about one token per 4 characters of streamed text (thinking included), rounded up. */
export function estimateTokens(chars: number): number {
  return Math.ceil(chars / 4);
}

export function replyTokenLine(tokens: number, seconds: number): string {
  return `↓ ${tokens} tokens · ${seconds}s`;
}

/** Whole seconds from `startedAt` to `finishedAt` (or `now` while running), never negative. */
export function replyElapsedSeconds(startedAt: number, now: number, finishedAt?: number): number {
  return Math.max(0, Math.floor(((finishedAt ?? now) - startedAt) / 1000));
}

/**
 * The one count rule, used by the live line and the saved value: the done
 * event's eval_count replaces the estimate only on a normal finish with a count
 * > 0. A stopped reply's eval_count (content chunks only; 0 for a cancelled
 * deep research run) is not the count at the stop, so the estimate stands.
 */
export function replyTokenCount(state: ReplyCounterState): number {
  if (state.doneStatus === "complete" && state.evalCount !== undefined && state.evalCount > 0) {
    return state.evalCount;
  }
  return estimateTokens(state.thinking.length + state.content.length);
}

/** The line for a reply, or undefined when it has no start time. */
export function replyTokenLineFor(state: ReplyCounterState, now: number): string | undefined {
  if (state.startedAt === undefined) return undefined;
  return replyTokenLine(
    replyTokenCount(state),
    replyElapsedSeconds(state.startedAt, now, state.finishedAt)
  );
}

/**
 * The count and seconds to save with a finished reply, by the same rule as the
 * live line. Undefined without a start time.
 */
export function finalReplyCount(
  state: ReplyCounterState,
  now: number
): { eval_count: number; reply_seconds: number } | undefined {
  if (state.startedAt === undefined) return undefined;
  return {
    eval_count: replyTokenCount(state),
    reply_seconds: replyElapsedSeconds(state.startedAt, now, state.finishedAt),
  };
}
