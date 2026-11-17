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
