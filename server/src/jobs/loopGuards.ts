/**
 * Loop guards for the worker turn loop (FR68): a task attempt that repeats itself is ended.
 * Pure: it only looks at the turn history.
 */

/** FR68: the same action and result this many times in a row. */
export const LOOP_REPEAT = 4;
/** FR68: the same error this many times in a row. */
export const LOOP_SAME_ERROR = 3;
/** FR68: this many turns in a row with no action. */
export const LOOP_NO_ACTION = 3;
/** FR68: alternating between two actions for this many turns (6 cycles of the stuck-detector convention). */
export const LOOP_ALTERNATION = 6;

export interface TurnRecord {
  /** Canonical JSON (keys sorted) of the parsed action; null when the turn produced no schema-valid action. */
  action: string | null;
  /** The feedback text sent back to the model. */
  result: string;
  /** True when the turn was a rejection or a failure. */
  error: boolean;
}

export type LoopGuard = "repeat" | "same_error" | "no_action" | "alternation";

/** Canonical JSON of an action: object keys sorted at every level. */
export function canonicalAction(action: unknown): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort((v as Record<string, unknown>)[k])]))
        : v;
  return JSON.stringify(sort(action));
}

/**
 * M63zza / FR147 (2): run-timing figures (`[0.41ms]`, `[1.20s]`, `0m 0.010s`) differ on every run,
 * so loop detection compares results with them removed. The stored result text is not changed.
 */
export function withoutTimings(text: string): string {
  return text.replace(/\[\d+(?:\.\d+)?m?s\]/g, "[time]").replace(/\b\d+m\s*\d+(?:\.\d+)?s\b/g, "[time]");
}

const samePair = (a: TurnRecord, b: TurnRecord) => a.action === b.action && withoutTimings(a.result) === withoutTimings(b.result);

export function detectLoop(history: TurnRecord[]): { guard: LoopGuard; detail: string } | null {
  const last = (n: number) => (history.length >= n ? history.slice(-n) : null);

  const none = last(LOOP_NO_ACTION);
  if (none && none.every((t) => t.action === null)) {
    return { guard: "no_action", detail: `it took no action for ${LOOP_NO_ACTION} turns in a row.` };
  }
  const rep = last(LOOP_REPEAT);
  if (rep && rep[0].action !== null && rep.every((t) => samePair(t, rep[0]))) {
    return { guard: "repeat", detail: `it repeated the same step with the same result ${LOOP_REPEAT} times.` };
  }
  const err = last(LOOP_SAME_ERROR);
  if (err && err.every((t) => t.error && withoutTimings(t.result) === withoutTimings(err[0].result))) {
    return { guard: "same_error", detail: `it hit the same error ${LOOP_SAME_ERROR} times in a row.` };
  }
  const alt = last(LOOP_ALTERNATION);
  if (alt && alt[0].action !== null && alt[1].action !== null && !samePair(alt[0], alt[1]) && alt.every((t, i) => samePair(t, alt[i % 2]))) {
    return { guard: "alternation", detail: `it went back and forth between two steps for ${LOOP_ALTERNATION} turns.` };
  }
  return null;
}
