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

/** The line for a reply, or undefined when it has no start time. */
export function replyTokenLineFor(state: ReplyCounterState, now: number): string | undefined {
  if (state.startedAt === undefined) return undefined;
  const tokens =
    state.evalCount ?? estimateTokens(state.thinking.length + state.content.length);
  return replyTokenLine(tokens, replyElapsedSeconds(state.startedAt, now, state.finishedAt));
}

/**
 * The count and seconds to save with a finished reply: the done event's exact
 * count when it is > 0, else the estimate at the end. Undefined without a start time.
 */
export function finalReplyCount(
  state: ReplyCounterState,
  now: number
): { eval_count: number; reply_seconds: number } | undefined {
  if (state.startedAt === undefined) return undefined;
  const eval_count =
    state.evalCount !== undefined && state.evalCount > 0
      ? state.evalCount
      : estimateTokens(state.thinking.length + state.content.length);
  return {
    eval_count,
    reply_seconds: replyElapsedSeconds(state.startedAt, now, state.finishedAt),
  };
}
