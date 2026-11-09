/**
 * Pure checks on a red-stage test file for FR181 (1)-(2). A test that never uses the task's code
 * cannot fail because that code is missing, and a test whose checks all compare fixed values can
 * never pass. Nothing calls these yet.
 */

import { posix } from "path";
import { isTestFile } from "./taskGuards";
import { isConfigOnlyTask } from "./taskPlan";

// Any single, double or backtick string literal on one line. Group 1 is the quote; group 2 is the contents.
const STRING_LITERAL = /(["'`])((?:(?!\1)[^\n\\]|\\.)*)\1/g;
// An `expect(` call, not `.expect(` or `xexpect(`.
const EXPECT_CALL = /(?<![.\w$])expect\s*\(/g;
const FIXED_LITERAL = /^(?:true|false|null|undefined|-?\d+(?:\.\d+)?|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\\n]|\\.)*`)$/;

const withoutDotSlash = (path: string): string => path.replace(/^(\.\/)+/, "");

/** The task's own code files: `files` minus the test file, config-only files and test files. Input order is kept. */
export function taskCodeFiles(testFile: string, files: readonly string[]): string[] {
  const test = withoutDotSlash(testFile);
  return files.filter((f) => {
    const path = withoutDotSlash(f);
    return path !== test && !isConfigOnlyTask([f]) && !isTestFile(path);
  });
}

/** A specifier as a path from the repo root. Relative specifiers resolve against the test file's folder. */
function resolveSpecifier(testFile: string, specifier: string): string {
  const joined =
    specifier.startsWith("./") || specifier.startsWith("../")
      ? posix.join(posix.dirname(testFile), specifier)
      : specifier;
  return withoutDotSlash(posix.normalize(joined));
}

/** Equal to the candidate path, or to it with its extension removed (`./+page` for `+page.svelte`). */
function matchesCandidate(resolved: string, candidate: string): boolean {
  const withoutExtension = candidate.slice(0, candidate.length - posix.extname(candidate).length);
  return resolved === candidate || resolved === withoutExtension;
}

/**
 * FR181 (1): true when the test file uses at least one of the task's code files, or when there are
 * no such files. Import, export, require and import() specifiers are all string literals, so every
 * string literal that resolves to a candidate counts.
 */
export function testUsesTaskFiles(testFile: string, source: string, files: readonly string[]): boolean {
  const candidates = taskCodeFiles(testFile, files).map(withoutDotSlash);
  if (candidates.length === 0) return true;

  const literals = [...source.matchAll(STRING_LITERAL)]
    .filter((m) => !(m[1] === "`" && m[2].includes("${")))
    .map((m) => m[2]);
  return literals.some((literal) => {
    const resolved = resolveSpecifier(testFile, literal);
    return candidates.some((candidate) => matchesCandidate(resolved, candidate));
  });
}

/** The text between an opening paren (at `open`) and its matching close paren, or null when unclosed. */
function callArgument(source: string, open: number): string | null {
  let depth = 0;
  let quote: string | null = null;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    if (quote !== null) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") quote = c;
    else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) return c === ")" ? source.slice(open, i) : null;
      depth--;
    }
  }
  return null;
}

function isFixedLiteral(arg: string): boolean {
  if (!FIXED_LITERAL.test(arg)) return false;
  return !(arg.startsWith("`") && arg.includes("${"));
}

/**
 * FR181 (2): true when the source has at least one `expect(` call and every expect argument is a
 * fixed value (a literal true, false, null, undefined, number or quoted string).
 */
export function onlyFixedValueChecks(source: string): boolean {
  const args: string[] = [];
  for (const m of source.matchAll(EXPECT_CALL)) {
    const arg = callArgument(source, (m.index ?? 0) + m[0].length);
    if (arg === null) return false;
    args.push(arg.trim());
  }
  return args.length > 0 && args.every(isFixedLiteral);
}

/** FR181 (1): the red-stage rejection when the test does not use the task's code. `files` are the candidates. */
export function usesNoTaskFileReason(testFile: string, files: readonly string[]): string {
  return `Red stage: ${testFile} does not use ${files.join(", ")}, so it cannot fail because that code is missing. Import the code under test in the test file.`;
}

/** FR181 (2): the red-stage rejection when every check compares fixed values. */
export function fixedValuesReason(testFile: string): string {
  return `Red stage: every check in ${testFile} compares fixed values, so it can never pass. Check what the task's code does.`;
}
