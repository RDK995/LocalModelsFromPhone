/**
 * Trims check output before it goes to the next worker turn (FR69). Pure: no I/O.
 *
 * Rule, line by line:
 *  - a stack frame (`at ...`, Python `File "...", line N`) is kept only when it names one of the
 *    task's files; frames from node_modules, bun internals or other files are dropped;
 *  - any other line is kept when it looks like the failure itself: an error / assertion /
 *    expected / received / fail line, a TypeScript `file(line,col): error TS...` diagnostic, a
 *    `path:line:col` linter diagnostic, a pytest `E ` line;
 *  - a ruff rule line (`E402 Module level import not at top of file`, `I001 [*] ...`) and its
 *    ` --> path:line:col` location line are kept (M51zzo); ruff's source-snippet lines are
 *    dropped, but its `Found N error(s).` line is kept (it matches the error keyword);
 *  - everything else (banners, progress, passing tests) is dropped.
 * Added (M51zf): the failing scenario is named. In a scenario that contains a failure, the scenario's
 * header line (`Scenario:` / `Scenario Outline:` / `Example:`, or cucumber-js's `1) <name> # file:line`),
 * the failing step line (the step marked `✖`, else the last step line before the first failure line)
 * and, for behave, the captured stdout / stderr / logging block under that step are kept as well.
 * Passing scenarios' headers and passing / skipped step lines are still dropped.
 * The result is capped at MAX_TRIMMED_CHARS, keeping the head. If nothing matched, the first
 * non-frame lines are returned so the worker is never sent an empty message.
 */

export const MAX_TRIMMED_CHARS = 2000;
const FALLBACK_LINES = 20;

const FRAME = /^\s*(at\s|File ".*", line \d+)/;
const FAILURE =
  /error|assert|expect|received|fail|✗|✘|×|^E\s|^\S+\(\d+,\d+\):|^\S+:\d+:\d+(:|\s)/i;
// ruff's current format (M51zzo): `E402 Module level import ...` (optionally `I001 [*] ...`), then ` --> path:line:col`
const RUFF_RULE = /^[A-Z]{1,4}\d{2,4}\s+(\[\*\]\s+)?\S/;
const RUFF_LOCATION = /^\s*-->\s*\S+:\d+:\d+/;

const GHERKIN_HEADER = /^\s*(\d+\)\s+)?(Scenario( Outline| Template)?|Example):/;
const CUCUMBER_FAILED_HEADER = /^\s*\d+\)\s+.*#\s*\S+\.feature:\d+\s*$/;
const STEP = /^\s*([✖✔\-?]\s*)?(Given|When|Then|And|But|\*)\s/;
const FAILED_STEP = /^\s*✖\s*(Given|When|Then|And|But|\*)\s/;
const FEATURE = /^\s*Feature:/;
const SUMMARY = /^(Failing scenarios:|Failed scenarios:|\d+ features? passed|\d+ scenarios?\b|\d+ steps?\b)/;
const CAPTURED = /^\s*(-+\s*)?captured (stdout|stderr|logging)\b/i;
const DASHES = /^\s*-{3,}/;

const isHeader = (l: string) => GHERKIN_HEADER.test(l) || CUCUMBER_FAILED_HEADER.test(l);

/** Indices of the scenario / step / captured-output lines to add for scenarios that contain a failure. */
function failingScenarioLines(lines: string[]): Set<number> {
  const extra = new Set<number>();
  for (let start = 0; start < lines.length; start++) {
    if (!isHeader(lines[start] ?? "")) continue;
    let end = start + 1;
    for (; end < lines.length; end++) {
      const l = lines[end] ?? "";
      if (isHeader(l) || FEATURE.test(l) || SUMMARY.test(l)) break;
    }
    let failure = -1;
    let marked = -1;
    for (let i = start + 1; i < end; i++) {
      const l = lines[i] ?? "";
      if (marked < 0 && FAILED_STEP.test(l)) marked = i;
      if (failure < 0 && !STEP.test(l) && !FRAME.test(l) && FAILURE.test(l)) failure = i;
    }
    if (failure < 0 && marked < 0) continue;
    const first = marked >= 0 && (failure < 0 || marked < failure) ? marked : failure;
    let step = marked;
    for (let i = first - 1; step < 0 && i > start; i--) if (STEP.test(lines[i] ?? "")) step = i;
    extra.add(start);
    if (step >= 0) extra.add(step);
    for (let i = Math.max(step, start) + 1; i < end; i++) {
      if (!CAPTURED.test(lines[i] ?? "")) continue;
      extra.add(i);
      for (let j = i + 1; j < end; j++) {
        const l = lines[j] ?? "";
        if (l.trim() === "" || STEP.test(l) || DASHES.test(l) || CAPTURED.test(l)) break;
        extra.add(j);
      }
    }
  }
  return extra;
}

export function trimFailureOutput(raw: string, taskFiles: string[]): string {
  const lines = raw.replace(/\r/g, "").split("\n");
  const scenario = failingScenarioLines(lines);
  const kept: string[] = [];
  lines.forEach((line, i) => {
    if (FRAME.test(line)) {
      if (taskFiles.some((f) => f !== "" && line.includes(f))) kept.push(line);
    } else if (FAILURE.test(line) || RUFF_RULE.test(line) || RUFF_LOCATION.test(line) || scenario.has(i)) {
      kept.push(line);
    }
  });
  const out = kept.length > 0 ? kept : lines.filter((l) => l.trim() !== "" && !FRAME.test(l)).slice(0, FALLBACK_LINES);
  const text = out.join("\n");
  return text.length <= MAX_TRIMMED_CHARS ? text : text.slice(0, MAX_TRIMMED_CHARS);
}
