/**
 * Pure checks on a red-stage test file for FR181 (1)-(2) and FR182 (1). A test that never uses the
 * task's code cannot fail because that code is missing, a test whose checks all compare fixed values
 * can never pass, and a test that reads files the task may not create (FR182 (1)) is not red for this
 * task. Nothing calls these yet.
 */

import { posix } from "path";
import { isTestFile } from "./taskGuards";
import { isConfigOnlyTask } from "./taskPlan";

// Any single, double or backtick string literal on one line. Group 1 is the quote; group 2 is the contents.
const STRING_LITERAL = /(["'`])((?:(?!\1)[^\n\\]|\\.)*)\1/g;
// An `expect(` call, not `.expect(` or `xexpect(`.
const EXPECT_CALL = /(?<![.\w$])expect\s*\(/g;
const FIXED_LITERAL = /^(?:true|false|null|undefined|-?\d+(?:\.\d+)?|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\\n]|\\.)*`)$/;
// The end of the text before a specifier's opening quote: import/export ... from, import, require(, import(.
const SPECIFIER_PREFIX = /(?:\bfrom|\bimport|\brequire\s*\(|\bimport\s*\()\s*$/;
// A bare literal that may name a project file (FR182 (1)(B)): no spaces or symbols such as @, : or quotes.
const PLAIN_PATH = /^[A-Za-z0-9_.\-\/+\[\]]+$/;
const FILE_EXTENSIONS = [
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".html", ".htm", ".css", ".scss", ".sass", ".less",
  ".svelte", ".vue", ".md", ".txt", ".yml", ".yaml", ".toml", ".py", ".svg", ".png", ".jpg", ".jpeg", ".gif",
  ".ico", ".xml", ".csv", ".sh", ".lock",
];
// Extensions tried for an extensionless relative import specifier (FR182 (1)(A)).
const IMPORT_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];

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
 * Every string literal in the source, in order, with whether it is an import, export, require or
 * import() specifier. Backtick literals containing `${` are left out.
 */
function stringLiterals(source: string): { literal: string; isSpecifier: boolean }[] {
  return [...source.matchAll(STRING_LITERAL)]
    .filter((m) => !(m[1] === "`" && m[2].includes("${")))
    .map((m) => ({ literal: m[2], isSpecifier: SPECIFIER_PREFIX.test(source.slice(0, m.index ?? 0)) }));
}

/**
 * FR181 (1): true when the test file uses at least one of the task's code files, or when there are
 * no such files. Import, export, require and import() specifiers are all string literals, so every
 * string literal that resolves to a candidate counts.
 */
export function testUsesTaskFiles(testFile: string, source: string, files: readonly string[]): boolean {
  const candidates = taskCodeFiles(testFile, files).map(withoutDotSlash);
  if (candidates.length === 0) return true;

  return stringLiterals(source).some(({ literal }) => {
    const resolved = resolveSpecifier(testFile, literal);
    return candidates.some((candidate) => matchesCandidate(resolved, candidate));
  });
}

/** A resolved path that stays inside the project and is not the project root. */
function isInProject(path: string): boolean {
  return path !== "." && path !== "" && !path.startsWith("../");
}

/** FR182 (1)(A): the file a relative import specifier names, or null when it is not a candidate. */
function importCandidate(testFile: string, specifier: string, tasks: readonly string[], exists: (path: string) => boolean): string | null {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return null;
  const path = resolveSpecifier(testFile, specifier);
  if (!isInProject(path)) return null;
  if (path === withoutDotSlash(testFile) || tasks.some((task) => matchesCandidate(path, task)) || exists(path)) {
    return null;
  }
  if (posix.extname(specifier) === "" && IMPORT_EXTENSIONS.some((e) => exists(path + e) || exists(`${path}/index${e}`))) {
    return null;
  }
  if (path.endsWith(".js")) {
    const base = path.slice(0, -".js".length);
    if ([".ts", ".tsx"].some((e) => tasks.includes(base + e) || exists(base + e))) return null;
  }
  return path;
}

/** FR182 (1)(B): a plain project file path in a non-specifier string literal, or null when it is not a candidate. */
function literalCandidate(testFile: string, literal: string, tasks: readonly string[], exists: (path: string) => boolean): string | null {
  if (/\s/.test(literal) || !PLAIN_PATH.test(literal) || literal.startsWith("/")) return null;
  const last = literal.slice(literal.lastIndexOf("/") + 1);
  if (!FILE_EXTENSIONS.some((e) => last.endsWith(e))) return null;
  const path = withoutDotSlash(posix.normalize(literal));
  if (!isInProject(path)) return null;
  if (path === withoutDotSlash(testFile) || tasks.includes(path) || exists(path)) return null;
  return path;
}

/**
 * FR182 (1): the project files a red-stage test reads that the task may not create. Candidates come
 * from import specifiers and from other string literals; `exists` takes a path relative to the project
 * root. Returns the paths in order of first appearance, without repeats. Never mutates its inputs.
 */
export function outOfTaskPaths(
  testFile: string,
  source: string,
  taskFiles: readonly string[],
  exists: (path: string) => boolean,
): string[] {
  const tasks = taskFiles.map(withoutDotSlash);
  const found: string[] = [];
  for (const { literal, isSpecifier } of stringLiterals(source)) {
    const path = isSpecifier
      ? importCandidate(testFile, literal, tasks, exists)
      : literalCandidate(testFile, literal, tasks, exists);
    if (path !== null && !found.includes(path)) found.push(path);
  }
  return found;
}

/**
 * FR182 (2): the red-stage rejection for out-of-task paths. `owners` maps a path to the 1-based number
 * of the task that owns it; when any path has an owner, the owner task numbers are named.
 */
export function outOfTaskReason(
  testFile: string,
  paths: readonly string[],
  taskFiles: readonly string[],
  owners?: ReadonlyMap<string, number>,
): string {
  const test = withoutDotSlash(testFile);
  const files = taskFiles.filter((f) => withoutDotSlash(f) !== test);
  const nums = [...new Set(paths.map((p) => owners?.get(p)).filter((n): n is number => n !== undefined))];
  const owned = nums.length === 0 ? "" : ` (they belong to task ${nums.join(", task ")})`;
  return `Red stage: ${testFile} reads ${paths.join(", ")}, which this task may not create${owned}. Test only this task's files: ${files.join(", ")}.`;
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
