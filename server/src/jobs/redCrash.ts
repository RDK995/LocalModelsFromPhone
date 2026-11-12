/**
 * Pure helpers for FR174: a red-stage test file that crashes while loading is sent
 * back instead of accepted, and bun:test names the file calls but does not import
 * are added to its bun:test import. FR181 (3): bun:test names imported from 'expect', 'vitest'
 * or '@jest/globals' are moved into the bun:test import. FR181 (4): a run whose only failures
 * are bun:test names the runner does not provide is recognised. Nothing calls these yet.
 */

import { resolve } from "path";

const BUN_UNHANDLED_HEADER = "# Unhandled error between tests";
const BUN_PASS_SUMMARY = /^\s*0 pass\b/m;
const BUN_EXPORT_MISSING = /Export named '.*' not found in module/;
const BUN_CRASH_ERRORS = ["ReferenceError", "TypeError", "SyntaxError"];

const PYTEST_COLLECTION_MARKERS = ["ERROR collecting", "error during collection"];
const PYTEST_CRASH_ERRORS = ["NameError", "SyntaxError", "IndentationError"];

const ERROR_LINE = /^([A-Z][A-Za-z]*Error)(:|$)/;
const DASHES_LINE = /^-+$/;

const JS_TS_FILE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
// Named bun:test import. Group 1 is "type" for a type-only import; group 2 is the braces contents;
// group 3 is the quote character.
const BUN_TEST_NAMED_IMPORT = /\bimport(\s+type)?\s*\{([^}]*)\}\s*from\s*(["'])bun:test\3;?/g;
// Binding clause of an import: the text between `import` and `from`, without quotes or semicolons.
const IMPORT_BINDING_CLAUSE = /\bimport\s+([^'";]*?)\bfrom\b/g;

export const BUN_TEST_NAMES: readonly string[] = [
  "describe",
  "it",
  "test",
  "expect",
  "beforeEach",
  "afterEach",
  "beforeAll",
  "afterAll",
  "mock",
  "spyOn",
  "jest",
];

function indexOfDashesLine(lines: string[], from: number): number {
  for (let i = from; i < lines.length; i++) {
    if (DASHES_LINE.test(lines[i].trim())) return i;
  }
  return -1;
}

/** The first crashing `# Unhandled error between tests` block's error line, or null. */
function bunCrashLine(output: string): string | null {
  const lines = output.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== BUN_UNHANDLED_HEADER) continue;

    // The block starts after its dashed underline and runs to the next dashed line (or end of output).
    const underline = indexOfDashesLine(lines, i + 1);
    let start = i + 1;
    let end = lines.length;
    if (underline !== -1) {
      start = underline + 1;
      const closing = indexOfDashesLine(lines, underline + 1);
      if (closing !== -1) end = closing;
    }

    for (let j = start; j < end; j++) {
      const trimmed = lines[j].trim();
      const match = ERROR_LINE.exec(trimmed);
      if (match === null) continue;
      const isCrash = BUN_CRASH_ERRORS.includes(match[1]) && !BUN_EXPORT_MISSING.test(trimmed);
      if (isCrash) return trimmed;
      break;
    }
    i = end - 1;
  }
  return null;
}

/** Bun rule: a crashing between-tests block AND a `0 pass` summary line. */
function bunCrashBeforeTests(output: string): string | null {
  const crash = bunCrashLine(output);
  if (crash === null) return null;
  return BUN_PASS_SUMMARY.test(output) ? crash : null;
}

/** Pytest rule: the first error line after a collection marker, if it is a NameError, SyntaxError or IndentationError. */
function pytestCrashBeforeTests(output: string): string | null {
  const lines = output.split("\n");
  const marker = lines.findIndex((line) => PYTEST_COLLECTION_MARKERS.some((m) => line.includes(m)));
  if (marker === -1) return null;

  for (const line of lines.slice(marker + 1)) {
    const cleaned = line.replace(/^E\s+/, "").trim();
    const match = ERROR_LINE.exec(cleaned);
    if (match === null) continue;
    return PYTEST_CRASH_ERRORS.includes(match[1]) ? cleaned : null;
  }
  return null;
}

/**
 * FR174 (1): the error line when a test run's output shows the test file crashed while loading,
 * before any test ran; otherwise null.
 */
export function crashBeforeTests(output: string): string | null {
  return bunCrashBeforeTests(output) ?? pytestCrashBeforeTests(output);
}

/** The plain red-stage rejection reason. */
export function crashReason(testFile: string, errorLine: string): string {
  return `Red stage: ${testFile} crashed before any test ran (${errorLine}). Fix the test file so its tests run and fail on the missing code.`;
}

// FR181 (4): the two runner errors that name a bun:test function the runner does not provide. Group 1 or 2 is the name.
const BROKEN_RUNNER_NAME = /^(?:TypeError: ([$\w]+) is not a function|ReferenceError: ([$\w]+) is not defined)/;
const BUN_FAIL_LINE = /^\(fail\)/;
const BUN_FAIL_SUMMARY = /^(\d+) fail$/;

/**
 * FR181 (4): the first error line when the run has a failure and every error line is a bun:test
 * name the runner does not provide (`TypeError: expect is not a function`); otherwise null.
 */
export function brokenRunnerNameOnly(output: string): string | null {
  const lines = output.split("\n").map((line) => line.trim());
  const failed = lines.some((line) => BUN_FAIL_LINE.test(line) || Number(BUN_FAIL_SUMMARY.exec(line)?.[1] ?? 0) > 0);
  if (!failed) return null;

  const errorLines = lines.filter((line) => ERROR_LINE.test(line));
  if (errorLines.length === 0) return null;
  const onlyBrokenNames = errorLines.every((line) => {
    const match = BROKEN_RUNNER_NAME.exec(line);
    const name = match?.[1] ?? match?.[2];
    return name !== undefined && BUN_TEST_NAMES.includes(name);
  });
  return onlyBrokenNames ? errorLines[0] : null;
}

// FR189 (4): a bun error line, with or without the leading "error: ", that is an ENOENT on a path. Group 1 is the path.
const ENOENT_LINE = /^(?:error:\s*)?ENOENT: no such file or directory, \w+ '([^']*)'/;
const ANY_ERROR_LINE = /^(?:error:|[A-Z][A-Za-z]*Error(?::|$)|ENOENT:)/;

/**
 * FR189 (4): the missing paths when the run has a failure and EVERY error line is an ENOENT on an absolute path outside
 * all of `roots` (the worktree, as given and as its real path); otherwise null. A relative path, a path inside a root,
 * or any other kind of error line gives null, so that run stays a valid red.
 */
export function outsideEnoentOnly(output: string, roots: readonly string[]): string[] | null {
  const lines = output.split("\n").map((line) => line.trim());
  if (!lines.some((line) => BUN_FAIL_LINE.test(line))) return null;
  const errorLines = lines.filter((line) => ANY_ERROR_LINE.test(line));
  if (errorLines.length === 0) return null;
  const missing: string[] = [];
  for (const line of errorLines) {
    const path = ENOENT_LINE.exec(line)?.[1];
    if (path === undefined || !path.startsWith("/")) return null;
    const normalized = path.replace(/\/+$/, "");
    const inside = roots.some((root) => {
      const r = root.replace(/\/+$/, "");
      return normalized === r || normalized.startsWith(`${r}/`);
    });
    if (inside) return null;
    if (!missing.includes(path)) missing.push(path);
  }
  return missing;
}

/** FR189 (4): the plain rejection reason for a red test whose only failures are reads of files outside the project. */
export function outsideEnoentReason(testFile: string, missing: readonly string[]): string {
  return `Red stage: every failure in ${testFile} is a read of a file outside the job's project folder (${missing.join(", ")}), so the test can never pass. Read files from the test's own folder inside the project instead.`;
}

/**
 * FR214: every ENOENT read in the run that resolves outside all of `roots`, with the name of the test that failed
 * for it (the next "(fail)" line). A relative path is resolved against `cwd` (the folder the run started in). Other
 * errors in the run do not matter. Null when the run has no failure or no outside read.
 */
export function outsideEnoentReads(
  output: string,
  roots: readonly string[],
  cwd: string,
): { path: string; test: string | null }[] | null {
  const lines = output.split("\n").map((line) => line.trim());
  if (!lines.some((line) => BUN_FAIL_LINE.test(line))) return null;
  const reads: { path: string; test: string | null }[] = [];
  lines.forEach((line, index) => {
    const path = ENOENT_LINE.exec(line)?.[1];
    if (path === undefined) return;
    const normalized = (path.startsWith("/") ? path : resolve(cwd, path)).replace(/\/+$/, "");
    const inside = roots.some((root) => {
      const r = root.replace(/\/+$/, "");
      return normalized === r || normalized.startsWith(`${r}/`);
    });
    if (inside) return;
    const failLine = lines.slice(index + 1).find((l) => l.startsWith("(fail)"));
    const test = failLine === undefined ? null : failLine.replace(/^\(fail\)\s*/, "").replace(/\s*\[[^\]]*\]\s*$/, "") || null;
    if (!reads.some((read) => read.path === path && read.test === test)) reads.push({ path, test });
  });
  return reads.length === 0 ? null : reads;
}

/** FR214: the plain rejection reason for a red run in which some test reads a missing file outside the project. */
export function outsideReadsReason(testFile: string, reads: readonly { path: string; test: string | null }[]): string {
  const named = reads.map((read) => (read.test === null ? read.path : `${read.path} (test "${read.test}")`)).join("; ");
  return `Red stage: ${testFile} reads a file outside the job's project folder: ${named}. A read outside the project can never pass. Read files by a path from the project root (such as "package.json") or from import.meta.dir.`;
}

// FR181 (3): a named import from a runner package that is not bun:test. Group 1 is the braces contents;
// group 2 is the quote; group 3 is the package. A trailing newline is part of the match so a removed import leaves no blank line.
const WRONG_PACKAGE_NAMED_IMPORT = /\bimport\s*\{([^}]*)\}\s*from\s*(["'])(expect|vitest|@jest\/globals)\2;?(\r?\n)?/g;
// The imported name of an import entry, before any `as`.
const IMPORT_ENTRY_NAME = /^([$\w]+)(?:\s+as\s+[$\w]+)?$/;

function importEntries(braces: string): string[] {
  return braces
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
}

interface SourceEdit {
  start: number;
  end: number;
  text: string;
}

/**
 * FR181 (3): moves the bun:test names imported from 'expect', 'vitest' or '@jest/globals' into the
 * file's single named bun:test import, or into a new one. Two or more named bun:test imports: nothing moves.
 */
function moveWrongPackageBunNames(source: string): { source: string; moved: string[] } {
  const bunImports = [...source.matchAll(BUN_TEST_NAMED_IMPORT)].filter((m) => m[1] === undefined);
  if (bunImports.length >= 2) return { source, moved: [] };

  const moved: string[] = [];
  const edits: SourceEdit[] = [];
  let first: SourceEdit | undefined;
  for (const m of source.matchAll(WRONG_PACKAGE_NAMED_IMPORT)) {
    const entries = importEntries(m[1]);
    const take = entries.filter((entry) => BUN_TEST_NAMES.includes(IMPORT_ENTRY_NAME.exec(entry)?.[1] ?? ""));
    if (take.length === 0) continue;
    const keep = entries.filter((entry) => !take.includes(entry));
    for (const entry of take) if (!moved.includes(entry)) moved.push(entry);

    const index = m.index ?? 0;
    const edit: SourceEdit = {
      start: index,
      end: index + m[0].length,
      text: keep.length === 0 ? "" : m[0].replace(`{${m[1]}}`, () => `{ ${keep.join(", ")} }`),
    };
    edits.push(edit);
    if (first === undefined) first = edit;
  }
  if (moved.length === 0) return { source, moved };

  if (bunImports.length === 1) {
    const bun = bunImports[0];
    const start = (bun.index ?? 0) + bun[0].indexOf("{");
    const end = start + bun[2].length + 2;
    const names = [...importEntries(bun[2]), ...moved];
    edits.push({ start, end, text: `{ ${names.join(", ")} }` });
  } else if (first !== undefined) {
    // No named bun:test import: the new line takes the place of the first removed import, or goes just before it.
    first.text = `import { ${moved.join(", ")} } from "bun:test";\n${first.text}`;
  }

  let result = source;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }
  return { source: result, moved };
}

/** FR174 (2): add bun:test names the file calls but does not import or declare, after FR181 (3) has moved the wrong-package names. */
export function addMissingBunTestImports(
  file: string,
  source: string,
): { source: string; added: string[] } {
  if (!JS_TS_FILE.test(file)) return { source, added: [] };
  const moved = moveWrongPackageBunNames(source);
  const called = addCalledBunTestNames(moved.source);
  return { source: called.source, added: [...moved.moved, ...called.added] };
}

// The same test as BUN_TEST_IMPORT in redEditCheck.ts: any form of bun:test import.
const ANY_BUN_TEST_IMPORT = /\bfrom\s*["']bun:test["']|\brequire\(\s*["']bun:test["']\s*\)|\bimport\s*["']bun:test["']/;

/** The bun:test names the source calls but neither binds by an import (other than the one at skipImportAt) nor declares, in BUN_TEST_NAMES order. */
function calledUnboundBunTestNames(source: string, skipImportAt: number | undefined, bound: Set<string> = new Set()): string[] {
  for (const m of source.matchAll(IMPORT_BINDING_CLAUSE)) {
    if (skipImportAt !== undefined && m.index === skipImportAt) continue;
    for (const word of m[1].match(/[A-Za-z_$][\w$]*/g) ?? []) bound.add(word);
  }
  return BUN_TEST_NAMES.filter((name) => {
    if (bound.has(name)) return false;
    if (new RegExp(`\\b(const|let|var|function|class)\\s+${name}\\b`).test(source)) return false;
    return new RegExp(`(?<![.\\w$])${name}(\\s*\\(|\\.[A-Za-z_$][\\w$]*\\s*\\()`).test(source);
  });
}

/** Where a new first import goes: after a leading shebang line and after the leading comment block (// lines, block comments, and the blank lines among them). */
function importInsertOffset(source: string): number {
  const lines = source.split("\n");
  let i = 0;
  let offset = 0;
  const take = (): void => {
    offset += lines[i].length + 1;
    i++;
  };
  if (lines[0]?.startsWith("#!")) take();
  for (; i < lines.length - 1; ) {
    const t = lines[i].trim();
    if (t === "" || t.startsWith("//")) {
      take();
    } else if (t.startsWith("/*")) {
      let j = i;
      for (; j < lines.length - 1 && !lines[j].includes("*/"); ) j++;
      if (!lines[j].trim().endsWith("*/")) break;
      for (; i <= j; ) take();
    } else break;
  }
  return Math.min(offset, source.length);
}

function addCalledBunTestNames(source: string): { source: string; added: string[] } {
  const unchanged = { source, added: [] as string[] };

  const namedImports = [...source.matchAll(BUN_TEST_NAMED_IMPORT)].filter((m) => m[1] === undefined);
  // FR218 (1): no bun:test import of any form (the red edit check's own test) gets one new import line.
  if (!ANY_BUN_TEST_IMPORT.test(source)) {
    const names = calledUnboundBunTestNames(source, undefined);
    if (names.length === 0) return unchanged;
    const at = importInsertOffset(source);
    return { source: `${source.slice(0, at)}import { ${names.join(", ")} } from "bun:test";\n${source.slice(at)}`, added: names };
  }
  if (namedImports.length !== 1) return unchanged;
  const importMatch = namedImports[0];
  const entries = importMatch[2]
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");

  const bound = new Set<string>();
  for (const entry of entries) {
    const alias = /^[$\w]+\s+as\s+([$\w]+)$/.exec(entry);
    bound.add(alias ? alias[1] : entry);
  }
  const added = calledUnboundBunTestNames(source, importMatch.index, bound);
  if (added.length === 0) return unchanged;

  // Replace only the braces of the import; every other byte stays the same.
  const matchText = importMatch[0];
  const bracesStart = matchText.indexOf("{");
  const bracesEnd = bracesStart + importMatch[2].length + 2;
  const newBraces = `{ ${[...entries, ...added].join(", ")} }`;
  const rewritten = matchText.slice(0, bracesStart) + newBraces + matchText.slice(bracesEnd);
  const at = importMatch.index ?? 0;
  return {
    source: source.slice(0, at) + rewritten + source.slice(at + matchText.length),
    added,
  };
}

/** Event detail for red_test_imports_added. taskNumber is 1-based. */
export function importsAddedDetail(taskNumber: number, testFile: string, names: string[]): string {
  return `task ${taskNumber}: ${testFile}: added ${names.join(", ")} to its bun:test import`;
}

/** Event detail for red_test_paths_corrected (FR189 (3)). taskNumber is 1-based. */
export function pathsCorrectedDetail(taskNumber: number, testFile: string, corrections: readonly { before: string; after: string }[]): string {
  return `task ${taskNumber}: ${testFile}: ${corrections.map((c) => `${c.before} -> ${c.after}`).join("; ")} (the path climbed above the project)`;
}

/** The plain sentence the model is told when the server changed its test's paths (FR189 (3)). */
export function pathsCorrectedFeedback(testFile: string, corrections: readonly { before: string; after: string }[]): string {
  return `The server changed ${testFile}: ${corrections.map((c) => `${c.before} now reads ${c.after}`).join("; ")}, because '..' pointed outside the project.`;
}
