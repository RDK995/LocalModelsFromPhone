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
 * Added (M51zzr): an assertion's actual / expected values are kept. After a node assert header
 * (`Expected values to be strictly equal:`, `+ actual - expected`, `+ expected - actual`), the `+ ` / `- `
 * diff lines that follow are kept (blank lines are skipped, at most ASSERT_BLOCK_LINES lines are looked at,
 * and the block ends at the first frame, summary line or other non-diff line). Only lines right after such a
 * header are kept this way, so list / skipped-step `- ` lines elsewhere are still dropped. pytest `E ` value
 * lines and behave `Assertion Failed: ...` lines were already kept by the keywords above.
 * The result is capped at MAX_TRIMMED_CHARS, keeping the head; when the output is too long the assertion
 * block lines are reserved first, so earlier noise cannot push the values out. If nothing matched, the first
 * non-frame lines are returned so the worker is never sent an empty message.
 *
 * Two exports (M51zzw, FR69 amended 2026-10-24):
 *  - `trimFailureOutput` is the selector described above (selected lines only, capped);
 *  - `failureOutputForModel` is what goes to the model: raw output that fits the cap is sent whole (only
 *    runs of blank lines collapsed); longer output keeps the selected lines first and fills the room left
 *    under the cap with the unselected lines nearest a failure, in original order, never above the cap.
 *    Stack frames outside the task's files stay excluded from the fill.
 */

export const MAX_TRIMMED_CHARS = 4000;
const FALLBACK_LINES = 20;
const ASSERT_BLOCK_LINES = 12;
const ASSERT_HEADER = /Expected values to be (strictly )?(deep[- ])?equal|^\s*\+\s*(actual\s*-\s*expected|expected\s*-\s*actual)\s*$/i;
const DIFF_LINE = /^\s*[+-]\s+\S/;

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

/** Indices of the `+ ` / `- ` value lines that follow a node assert header (M51zzr). */
function assertionValueLines(lines: string[]): Set<number> {
  const extra = new Set<number>();
  for (let h = 0; h < lines.length; h++) {
    if (!ASSERT_HEADER.test(lines[h] ?? "")) continue;
    const limit = Math.min(lines.length, h + 1 + ASSERT_BLOCK_LINES);
    for (let i = h + 1; i < limit; i++) {
      const l = lines[i] ?? "";
      if (l.trim() === "") continue;
      if (!DIFF_LINE.test(l) || FRAME.test(l) || SUMMARY.test(l) || STEP.test(l)) break;
      extra.add(i);
    }
  }
  return extra;
}

interface Kept {
  i: number;
  line: string;
  value: boolean;
  frame: boolean;
}

function selectLines(lines: string[], taskFiles: string[]): Kept[] {
  const scenario = failingScenarioLines(lines);
  const values = assertionValueLines(lines);
  const kept: Kept[] = [];
  lines.forEach((line, i) => {
    if (FRAME.test(line)) {
      if (taskFiles.some((f) => f !== "" && line.includes(f))) kept.push({ i, line, value: false, frame: true });
    } else if (values.has(i)) {
      kept.push({ i, line, value: true, frame: false });
    } else if (FAILURE.test(line) || RUFF_RULE.test(line) || RUFF_LOCATION.test(line) || scenario.has(i)) {
      kept.push({ i, line, value: false, frame: false });
    }
  });
  return kept;
}

export function trimFailureOutput(raw: string, taskFiles: string[]): string {
  const lines = raw.replace(/\r/g, "").split("\n");
  const kept = selectLines(lines, taskFiles);
  if (kept.length === 0) {
    const text = lines.filter((l) => l.trim() !== "" && !FRAME.test(l)).slice(0, FALLBACK_LINES).join("\n");
    return text.length <= MAX_TRIMMED_CHARS ? text : text.slice(0, MAX_TRIMMED_CHARS);
  }
  let text = kept.map((k) => k.line).join("\n");
  if (text.length > MAX_TRIMMED_CHARS && kept.some((k) => k.value)) {
    // reserve the assertion value lines, then fill the rest in order while it fits
    let budget = MAX_TRIMMED_CHARS;
    for (const k of kept) if (k.value) budget -= k.line.length + 1;
    const keep = kept.map((k) => {
      if (k.value) return true;
      if (budget < k.line.length + 1) return false;
      budget -= k.line.length + 1;
      return true;
    });
    text = kept.filter((_, i) => keep[i]).map((k) => k.line).join("\n");
  }
  return text.length <= MAX_TRIMMED_CHARS ? text : text.slice(0, MAX_TRIMMED_CHARS);
}

/** The check output sent to the model (FR69): whole when it fits, else selected lines plus the nearest neighbours. */
export function failureOutputForModel(raw: string, taskFiles: string[]): string {
  const collapsed: string[] = [];
  for (const l of raw.replace(/\r/g, "").split("\n")) {
    if (l.trim() === "" && collapsed.length > 0 && (collapsed[collapsed.length - 1] ?? "").trim() === "") continue;
    collapsed.push(l);
  }
  const whole = collapsed.join("\n").trimEnd();
  if (whole.length <= MAX_TRIMMED_CHARS) return whole;

  const kept = selectLines(collapsed, taskFiles);
  const selectedText = kept.map((k) => k.line).join("\n");
  const anchors = kept.filter((k) => !k.frame).map((k) => k.i);
  if (kept.length === 0 || selectedText.length >= MAX_TRIMMED_CHARS || anchors.length === 0) return trimFailureOutput(raw, taskFiles);

  const chosen = new Set(kept.map((k) => k.i));
  const candidates: { i: number; d: number }[] = [];
  collapsed.forEach((line, i) => {
    if (chosen.has(i) || line.trim() === "" || FRAME.test(line)) return;
    let d = Infinity;
    for (const a of anchors) d = Math.min(d, Math.abs(a - i));
    candidates.push({ i, d });
  });
  candidates.sort((a, b) => a.d - b.d || a.i - b.i);
  let length = selectedText.length;
  for (const c of candidates) {
    const add = (collapsed[c.i] ?? "").length + 1;
    if (length + add > MAX_TRIMMED_CHARS) continue;
    chosen.add(c.i);
    length += add;
  }
  return [...chosen].sort((a, b) => a - b).map((i) => collapsed[i] ?? "").join("\n");
}
