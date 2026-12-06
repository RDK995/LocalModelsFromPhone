/**
 * M63zzzzzzi-T3 (FR246 (3)): the failing step and message of a scenarios-check (cucumber) output.
 *
 * Rule (fixed, no model): strip colour codes; the failing step is the first line that looks like a step line with a location suffix
 * (`<Given|When|Then|And|But|*> <text> # <file>:<line>`), trimmed and without the suffix; the message is the first line after it that
 * starts with an error name (`AssertionError ...`, `TypeError ...`), trimmed. Null when either is missing.
 */
export interface LockedFailure {
  step: string;
  message: string;
}

import { isCssSelector } from "./cssSelector";

const ANSI = /\u001b\[[0-9;]*m/g;
const STEP_LINE = /^\s*((?:Given|When|Then|And|But|\*)\s.*?)\s+#\s+\S+:\d+\s*$/;
const MESSAGE_LINE = /^\s*(\w*Error\b.*)$/;

export function lockedFailureOf(output: string): LockedFailure | null {
  const lines = output.replace(ANSI, "").split("\n");
  const at = lines.findIndex((line) => STEP_LINE.test(line));
  if (at < 0) return null;
  const step = STEP_LINE.exec(lines[at]!)![1]!.trim();
  for (const line of lines.slice(at + 1)) {
    const m = MESSAGE_LINE.exec(line);
    if (m) return { step, message: m[1]!.trim() };
  }
  return null;
}

/** M63zzzzzzw-T3 (FR259 (3)): what the menu step files say when the check itself cannot run in this order (TypeScript and Python). */
export const IMPOSSIBLE_CHECK_FRAGMENTS = [
  "no project command was run before this step",
  "nothing was opened before this step",
  "no component was rendered and no page was read before this step",
  "no function was called before this step",
] as const;

/** M63zzzzzzy-T2 (FR261 (2)): the message names a selector no element can match because it is not CSS (X runs to the last double quote). */
const NO_ELEMENT = /the page has no element matching "(.+)"/;
function namesNonCssSelector(message: string): boolean {
  const selector = NO_ELEMENT.exec(message)?.[1];
  return selector !== undefined && !isCssSelector(selector);
}

/** The failing step and message when lockedFailureOf parses and the message says the check cannot run in this order (or names a non-CSS selector), else null. */
export function impossibleCheckOf(output: string): LockedFailure | null {
  const failure = lockedFailureOf(output);
  if (!failure) return null;
  return IMPOSSIBLE_CHECK_FRAGMENTS.some((fragment) => failure.message.includes(fragment)) || namesNonCssSelector(failure.message) ? failure : null;
}
