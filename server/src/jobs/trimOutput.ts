/**
 * Trims check output before it goes to the next worker turn (FR69). Pure: no I/O.
 *
 * Rule, line by line:
 *  - a stack frame (`at ...`, Python `File "...", line N`) is kept only when it names one of the
 *    task's files; frames from node_modules, bun internals or other files are dropped;
 *  - any other line is kept when it looks like the failure itself: an error / assertion /
 *    expected / received / fail line, a TypeScript `file(line,col): error TS...` diagnostic, a
 *    `path:line:col` linter diagnostic, a pytest `E ` line;
 *  - everything else (banners, progress, passing tests) is dropped.
 * The result is capped at MAX_TRIMMED_CHARS, keeping the head. If nothing matched, the first
 * non-frame lines are returned so the worker is never sent an empty message.
 */

export const MAX_TRIMMED_CHARS = 2000;
const FALLBACK_LINES = 20;

const FRAME = /^\s*(at\s|File ".*", line \d+)/;
const FAILURE =
  /error|assert|expect|received|fail|✗|✘|×|^E\s|^\S+\(\d+,\d+\):|^\S+:\d+:\d+(:|\s)/i;

export function trimFailureOutput(raw: string, taskFiles: string[]): string {
  const lines = raw.replace(/\r/g, "").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    if (FRAME.test(line)) {
      if (taskFiles.some((f) => f !== "" && line.includes(f))) kept.push(line);
    } else if (FAILURE.test(line)) {
      kept.push(line);
    }
  }
  const out = kept.length > 0 ? kept : lines.filter((l) => l.trim() !== "" && !FRAME.test(l)).slice(0, FALLBACK_LINES);
  const text = out.join("\n");
  return text.length <= MAX_TRIMMED_CHARS ? text : text.slice(0, MAX_TRIMMED_CHARS);
}
