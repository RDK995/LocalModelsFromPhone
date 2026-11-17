/**
 * FR249 (3): a model-written task-question option the server cannot carry out is never stored. The server cannot raise a turn, attempt or
 * time limit, and cannot split a task that was already split. Pure wording rules, no model call.
 */

const RAISE = "(?:increase|raise|extend|bump|boost|expand|lengthen|allow|give|grant|add|permit)";
const LIMIT = "(?:turns?|attempts?|tries|retries|time|timeouts?|time\\s*limits?|time\\s*out)";
const RAISE_THEN_LIMIT = new RegExp(`\\b${RAISE}\\b[^.;]{0,40}?\\b${LIMIT}\\b`, "i");
const MORE_LIMIT = new RegExp(`\\bmore\\s+(?:\\w+\\s+)?${LIMIT}\\b`, "i");
const SPLIT_VERB = /^\s*(?:please\s+)?split\b/i;

/** True when the option asks for a raised or extended turn, attempt or time limit. */
export function isUndoableLimitOption(option: string): boolean {
  return RAISE_THEN_LIMIT.test(option) || MORE_LIMIT.test(option);
}

/** True when the option's verb is "split" (for example "Split this task into smaller tasks"). */
export function isSplitOption(option: string): boolean {
  return SPLIT_VERB.test(option);
}

/** The options the server can carry out: no raised limit, and no split once the task was already split. */
export function carriableTaskOptions(options: string[], alreadySplit: boolean): string[] {
  return options.filter((x) => !isUndoableLimitOption(x) && !(alreadySplit && isSplitOption(x)));
}
