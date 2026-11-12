/**
 * Pure checks on a red-stage test file for FR181 (1)-(2), FR182 (1) and FR183 (1)-(2). A test that never uses the
 * task's code cannot fail because that code is missing, a test whose checks all compare fixed values
 * can never pass, and a test that reads files the task may not create (FR182 (1)) is not red for this
 * task. A test with no checks at all, or whose test body always throws (FR183 (1)-(2)), can never pass either.
 * Nothing calls these yet.
 */

import { posix } from "path";
import { projectPath, pathKey } from "./projectPath";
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
export const IMPORT_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];


/** The task's own code files: `files` minus the test file, config-only files and test files. Input order is kept. */
export function taskCodeFiles(testFile: string, files: readonly string[]): string[] {
  const test = pathKey(testFile);
  return files.filter((f) => {
    const path = pathKey(f);
    return path !== test && !isConfigOnlyTask([f]) && !isTestFile(path);
  });
}

/**
 * A specifier as a path from the repo root, or null when it is not a path inside the project (it climbs out, is empty or
 * is a machine path). Relative specifiers resolve against the test file's folder (FR196 (4)).
 */
export function resolveSpecifier(testFile: string, specifier: string): string | null {
  const result = projectPath(specifier, { base: posix.dirname(pathKey(testFile)), fromBase: "dotted" });
  return result.ok ? result.path : null;
}

// FR211 (1): endings of task files an import specifier may name without the ending.
export const IMPORTABLE_ENDINGS = [...IMPORT_EXTENSIONS, ".svelte", ".vue", ".json"];

/**
 * Equal to the candidate path, or to it with its extension removed (`./+page` for `+page.svelte`). FR211 (1): for an
 * import specifier (`specifier` true) the ending-removed match applies only to a candidate with an importable ending.
 */
export function matchesCandidate(resolved: string, candidate: string, specifier = false): boolean {
  const ending = posix.extname(candidate);
  if (resolved === candidate) return true;
  if (specifier && !IMPORTABLE_ENDINGS.includes(ending)) return false;
  return resolved === candidate.slice(0, candidate.length - ending.length);
}

// FR185 (2): the start of a describe, it or test call (or its .only, .skip, .todo or .each form), right before its first argument.
const TEST_TITLE_PREFIX = /(?<![.\w$])(?:describe|it|test)(?:\.(?:only|skip|todo|each))?\s*\(\s*$/;
// FR185 (2): the end of a describe.each, it.each or test.each call, whose title is the argument of the call that follows.
const EACH_CALL_END = /(?<![.\w$])(?:describe|it|test)\.each\s*$/;

/**
 * FR185 (2): true when the string literal at `index` of the code-only view is the first argument of a
 * describe, it or test call, including the `test.each(table)("title")` form.
 */
function isTestTitle(code: string, index: number): boolean {
  if (TEST_TITLE_PREFIX.test(code.slice(0, index))) return true;
  const paren = prevSignificant(code, index - 1);
  if (code[paren] !== "(") return false;
  const close = prevSignificant(code, paren - 1);
  if (code[close] !== ")") return false;
  const open = matchingOpen(code, close);
  return open >= 0 && EACH_CALL_END.test(code.slice(0, open));
}

/**
 * Every string literal in the source, in order, with whether it is an import, export, require or
 * import() specifier, and whether it is a describe, it or test title (FR185 (2)). Backtick literals
 * containing `${` are left out.
 */
function stringLiterals(source: string): { literal: string; isSpecifier: boolean; isTitle: boolean }[] {
  const code = codeOnly(source);
  return [...source.matchAll(STRING_LITERAL)]
    .filter((m) => !(m[1] === "`" && m[2].includes("${")))
    .map((m) => ({
      literal: m[2],
      isSpecifier: SPECIFIER_PREFIX.test(source.slice(0, m.index ?? 0)),
      isTitle: isTestTitle(code, m.index ?? 0),
    }));
}

/**
 * FR181 (1): true when the test file uses at least one of the task's code files, or when there are
 * no such files. Import, export, require and import() specifiers are all string literals, so every
 * string literal that resolves to a candidate counts.
 */
export function testUsesTaskFiles(testFile: string, source: string, files: readonly string[]): boolean {
  const candidates = taskCodeFiles(testFile, files).map((f) => pathKey(f));
  if (candidates.length === 0) return true;

  return stringLiterals(source).some(({ literal, isTitle, isSpecifier }) => {
    const resolved = resolveSpecifier(testFile, literal);
    if (resolved !== null && candidates.some((candidate) => matchesCandidate(resolved, candidate, isSpecifier))) return true;
    // FR191 (1): a bare name that is not a test title also names a file next to the test file.
    if (isTitle || literal.includes("/")) return false;
    const near = resolveSpecifier(testFile, `./${literal}`);
    return near !== null && candidates.some((candidate) => matchesCandidate(near, candidate, isSpecifier));
  });
}

/** FR212: the import specifier string literals of the source (titles skipped), as written, in order of first appearance. */
export function importSpecifierLiterals(source: string): string[] {
  const found: string[] = [];
  for (const { literal, isSpecifier, isTitle } of stringLiterals(source)) {
    if (!isTitle && isSpecifier && !found.includes(literal)) found.push(literal);
  }
  return found;
}

/** FR182 (1)(A): the file a relative import specifier names, or null when it is not a candidate. */
function importCandidate(testFile: string, specifier: string, tasks: readonly string[], exists: (path: string) => boolean): string | null {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return null;
  const path = resolveSpecifier(testFile, specifier);
  if (path === null) return null;
  if (path === pathKey(testFile) || tasks.some((task) => matchesCandidate(path, task, true)) || exists(path)) {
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
  const rootRelativeResult = projectPath(literal);
  const rootRelative = rootRelativeResult.ok ? rootRelativeResult.path : null;
  // FR195 (1): a "./" or "../" literal is read from the test file's folder; the root-relative reading is only a second chance.
  const dotRelative = literal.startsWith("./") || literal.startsWith("../");
  const path = dotRelative ? resolveSpecifier(testFile, literal) : rootRelative;
  if (path === null) return null;
  if (path === pathKey(testFile) || tasks.includes(path) || exists(path)) return null;
  if (dotRelative && rootRelative !== null && (tasks.includes(rootRelative) || exists(rootRelative))) return null;
  if (!literal.includes("/")) {
    // FR185 (2): a bare name with a task file's base name, or one that resolves next to the test file to a task file or an existing file.
    if (tasks.some((task) => posix.basename(task) === literal)) return null;
    const near = resolveSpecifier(testFile, `./${literal}`);
    if (near !== null && (tasks.includes(near) || exists(near))) return null;
  }
  return path;
}

/**
 * FR182 (1): the project files a red-stage test reads that the task may not create. Candidates come
 * from import specifiers and from other string literals; `exists` takes a path relative to the project
 * root. A describe, it or test title is never a candidate (FR185 (2)). Returns the paths in order of first
 * appearance, without repeats. Never mutates its inputs.
 */
export function outOfTaskPaths(
  testFile: string,
  source: string,
  taskFiles: readonly string[],
  exists: (path: string) => boolean,
): string[] {
  const tasks = taskFiles.map((f) => pathKey(f));
  const found: string[] = [];
  for (const { literal, isSpecifier, isTitle } of stringLiterals(source)) {
    if (isTitle) continue;
    const path = isSpecifier
      ? importCandidate(testFile, literal, tasks, exists)
      : literalCandidate(testFile, literal, tasks, exists);
    if (path !== null && !found.includes(path)) found.push(path);
  }
  return found;
}

/**
 * FR211 (2), (3): the relative import specifiers (as written) that importCandidate flags, each with the project-root-relative
 * path it names, in order of first appearance. Titles are skipped, as in outOfTaskPaths. Never mutates its inputs.
 */
export function flaggedImportSpecifiers(
  testFile: string,
  source: string,
  taskFiles: readonly string[],
  exists: (path: string) => boolean,
): { specifier: string; path: string }[] {
  const tasks = taskFiles.map((f) => pathKey(f));
  const found: { specifier: string; path: string }[] = [];
  for (const { literal, isSpecifier, isTitle } of stringLiterals(source)) {
    if (isTitle || !isSpecifier || found.some((f) => f.specifier === literal)) continue;
    const path = importCandidate(testFile, literal, tasks, exists);
    if (path !== null) found.push({ specifier: literal, path });
  }
  return found;
}

/**
 * FR185 (3): splits out-of-task paths into the ones to name (`kept`) and the ones that are the task's own files
 * (`dropped`, compared without a leading "./"). A task file is never out of task. Never mutates its inputs.
 */
export function splitOutOfTaskPaths(paths: readonly string[], taskFiles: readonly string[]): { kept: string[]; dropped: string[] } {
  const tasks = new Set(taskFiles.map((f) => pathKey(f)));
  const kept: string[] = [];
  const dropped: string[] = [];
  for (const p of paths) (tasks.has(pathKey(p)) ? dropped : kept).push(p);
  return { kept, dropped };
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
  const test = pathKey(testFile);
  const files = taskFiles.filter((f) => pathKey(f) !== test);
  const nums = [...new Set(paths.map((p) => owners?.get(p) ?? owners?.get(pathKey(p))).filter((n): n is number => n !== undefined))];
  const owned = nums.length === 0 ? "" : ` (they belong to task ${nums.join(", task ")})`;
  return `Red stage: ${testFile} reads ${paths.join(", ")}, which this task may not create${owned}. Test only this task's files: ${files.join(", ")}.`;
}

/**
 * FR185 (3): the red stage's out-of-task decision. Task files among `flagged` are dropped first, so the rejection
 * names only the remaining paths; `reason` is null (carry on) when nothing is left. `dropped` lists the task files
 * the check wrongly flagged (a checker fault, recorded as an event and never sent to the worker). Never mutates its inputs.
 */
export function outOfTaskDecision(
  testFile: string,
  flagged: readonly string[],
  taskFiles: readonly string[],
  owners?: ReadonlyMap<string, number>,
): { reason: string | null; dropped: string[] } {
  const split = splitOutOfTaskPaths(flagged, taskFiles);
  const tasks = new Set(taskFiles.map((f) => pathKey(f)));
  const kept: string[] = [];
  const dropped = [...split.dropped];
  // FR195 (2): a flagged path that, read from the test file's folder, is a task file is also a checker fault.
  for (const p of split.kept) {
    const fromTestFolder = resolveSpecifier(testFile, `./${pathKey(p)}`);
    (fromTestFolder !== null && tasks.has(fromTestFolder) ? dropped : kept).push(p);
  }
  return { reason: kept.length > 0 ? outOfTaskReason(testFile, kept, taskFiles, owners) : null, dropped };
}

/**
 * FR197 (1), (2), (5): the certain-only out-of-task verdict. `dropped` is what outOfTaskDecision drops (the task's own
 * files; the checker-fault list). A flagged path is certain (turns the test down) only when it climbs out of the project,
 * is owned by another task (`owners`) or belongs to a later job (`laterJobFiles`). A path in `dropped`, or one that
 * resolves to one of this task's files from the root, from the test file's folder or as a bare name next to the test
 * file, is never certain. Every path that is not certain, `dropped` ones included, is in `warned` (input order, no
 * repeats). Never mutates its inputs.
 */
export function outOfTaskVerdict(
  testFile: string,
  flagged: readonly string[],
  taskFiles: readonly string[],
  owners?: ReadonlyMap<string, number>,
  laterJobFiles?: ReadonlyMap<string, number>,
): { reason: string | null; dropped: string[]; warned: string[] } {
  const { dropped } = outOfTaskDecision(testFile, flagged, taskFiles, owners);
  const tasks = new Set(taskFiles.map((f) => pathKey(f)));
  const taskBaseNames = new Set([...tasks].map((t) => posix.basename(t)));
  const base = posix.dirname(pathKey(testFile));
  const climbsOut = (r: ReturnType<typeof projectPath>): boolean => !r.ok && (r.kind === "climbs_out" || r.kind === "absolute_outside");
  const isTaskFile = (p: string): boolean => {
    const fromRoot = projectPath(p);
    if (fromRoot.ok && tasks.has(fromRoot.path)) return true;
    const fromFolder = projectPath(p, { base, fromBase: "dotted_or_bare" });
    if (fromFolder.ok && tasks.has(fromFolder.path)) return true;
    return !p.includes("/") && taskBaseNames.has(p);
  };
  const lookup = (map: ReadonlyMap<string, number> | undefined, p: string): number | undefined => map?.get(p) ?? map?.get(pathKey(p));
  const certain: string[] = [];
  const warned: string[] = [];
  const jobs: number[] = [];
  for (const p of flagged) {
    if (certain.includes(p) || warned.includes(p)) continue;
    // A task file (dropped, or resolving to one) is never certain; like every other path that is not certain, it is a warning.
    if (dropped.includes(p) || isTaskFile(p)) {
      warned.push(p);
      continue;
    }
    const job = lookup(laterJobFiles, p);
    const isCertain =
      climbsOut(projectPath(p)) || climbsOut(projectPath(p, { base, fromBase: "dotted" })) ||
      lookup(owners, p) !== undefined || job !== undefined;
    if (!isCertain) {
      warned.push(p);
      continue;
    }
    certain.push(p);
    if (job !== undefined && !jobs.includes(job)) jobs.push(job);
  }
  if (certain.length === 0) return { reason: null, dropped, warned };
  const reason = outOfTaskReason(testFile, certain, taskFiles, owners);
  if (jobs.length === 0) return { reason, dropped, warned };
  const tail = ". Test only this task's files: ";
  const at = reason.lastIndexOf(tail);
  const bracket = ` (they belong to job ${jobs.join(", job ")})`;
  return { reason: reason.slice(0, at) + bracket + reason.slice(at), dropped, warned };
}

const PATH_LAST_SEGMENT = /^[^.\s]+(\.[A-Za-z0-9]+)+$/;

/**
 * FR197 (5): every whole path token in each later job's planned request, mapped to that job's number (`requests[i]` is
 * job `firstJobNumber + i`; the first job to name a path wins). A token is a whitespace-separated word, stripped of
 * surrounding quotes, backticks, brackets and trailing punctuation, whose last segment is a name with an extension
 * that has a letter. Keys are canonical (pathKey).
 */
export function laterJobFileOwners(requests: readonly string[], firstJobNumber: number): Map<string, number> {
  const owners = new Map<string, number>();
  requests.forEach((request, i) => {
    for (const word of request.split(/\s+/)) {
      const token = word.replace(/^["'`([{<]+/, "").replace(/["'`)\]}>]+$/, "").replace(/[.,;:!?]+$/, "").replace(/["'`)\]}>]+$/, "");
      const last = token.split("/").pop() ?? "";
      if (!PATH_LAST_SEGMENT.test(last) || !/\.[A-Za-z0-9]*[A-Za-z][A-Za-z0-9]*$/.test(last)) continue;
      // a one-letter extension on a bare word is an abbreviation ("e.g", "i.e"), not a file
      if (!token.includes("/") && /\.[A-Za-z]$/.test(last)) continue;
      const key = pathKey(token);
      if (key !== "" && !owners.has(key)) owners.set(key, firstJobNumber + i);
    }
  });
  return owners;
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

// FR191 (2): extensions of files a test reads rather than imports.
const NON_IMPORTABLE_EXTENSIONS = [".html", ".htm", ".css", ".scss", ".sass", ".less", ".json", ".md", ".txt", ".svg"];

/** FR181 (1): the red-stage rejection when the test does not use the task's code. `files` are the candidates. */
export function usesNoTaskFileReason(testFile: string, files: readonly string[]): string {
  const onlyNonImportable =
    files.length > 0 && files.every((f) => NON_IMPORTABLE_EXTENSIONS.includes(posix.extname(f).toLowerCase()));
  const instruction = onlyNonImportable
    ? `Read ${files.join(", ")} in the test file.`
    : "Import the code under test in the test file.";
  return `Red stage: ${testFile} does not use ${files.join(", ")}, so it cannot fail because that code is missing. ${instruction}`;
}

/** FR181 (2): the red-stage rejection when every check compares fixed values. */
export function fixedValuesReason(testFile: string): string {
  return `Red stage: every check in ${testFile} compares fixed values, so it can never pass. Check what the task's code does.`;
}

// FR183: an `assert(`, `assert.<name>(` or `expectTypeOf(` call, not preceded by `.` or an identifier character.
const ASSERT_CALL = /(?<![.\w$])(?:assert\s*\(|assert\.\w+\s*\(|expectTypeOf\s*\()/;
// FR183 (1)(a): `expect.` used the same way as an `expect(` call (e.g. `expect.assertions(1)`).
const EXPECT_MEMBER = /(?<![.\w$])expect\.\w/;
// FR183 (1)(c): a matcher call, or a bare matcher such as `.toBe` or `.rejects`.
const MATCHER = /\.(?:toBe|toEqual|toThrow|toContain)\b|\.to[A-Z]\w*\s*\(|\.(?:rejects|resolves)\b/;
const THROW_KEYWORD = /(?<![.\w$])throw\b/g;
// FR183 (2): a test call, `it(`, `test(`, `it.only(` or `test.only(`, not preceded by `.` or an identifier character.
const TEST_CALL = /(?<![.\w$])(?:it|test)(?:\.only)?\s*\(/g;
// FR183 (2): the start of a test callback with a `{` body, up to and including that `{`.
const CALLBACK_HEAD = /^\s*(?:async\s+)?(?:function\s*\*?\s*[\w$]*\s*\([^)]*\)|\(\s*[^()]*\)\s*=>|[\w$]+\s*=>)\s*\{/;

/**
 * FR183 (1)-(2): the source with every index and newline kept, where the contents of `//` and block
 * comments and of string literals (including template literals) are replaced by spaces. Scans of the
 * result therefore see code only.
 */
export function codeOnly(source: string): string {
  const out = source.split("");
  const blank = (from: number, to: number): void => {
    for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " ";
  };
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (c === "/" && source[i + 1] === "/") {
      const newline = source.indexOf("\n", i);
      const end = newline === -1 ? source.length : newline;
      blank(i, end);
      i = end;
    } else if (c === "/" && source[i + 1] === "*") {
      const close = source.indexOf("*/", i + 2);
      const end = close === -1 ? source.length : close + 2;
      blank(i, end);
      i = end;
    } else if (c === "'" || c === '"' || c === "`") {
      let k = i + 1;
      while (k < source.length && source[k] !== c) {
        if (source[k] === "\\") k++;
        else if (source[k] === "\n" && c !== "`") break;
        k++;
      }
      const end = Math.min(k + 1, source.length);
      blank(i, end);
      i = end;
    } else {
      i++;
    }
  }
  return out.join("");
}

/** The index of the last non-whitespace character at or before `index`, or -1. */
function prevSignificant(code: string, index: number): number {
  let k = index;
  while (k >= 0 && /\s/.test(code[k])) k--;
  return k;
}

/** The identifier that ends at `end` (inclusive), or "" when none does. */
function wordEndingAt(code: string, end: number): string {
  let start = end;
  while (start >= 0 && /[\w$]/.test(code[start])) start--;
  return code.slice(start + 1, end + 1);
}

/** The index of the `(`, `[` or `{` that matches the closing bracket at `close`, or -1. */
function matchingOpen(code: string, close: number): number {
  let depth = 0;
  for (let k = close; k >= 0; k--) {
    const c = code[k];
    if (")]}".includes(c)) depth++;
    else if ("([{".includes(c)) {
      depth--;
      if (depth === 0) return k;
    }
  }
  return -1;
}

/** The index of the bracket that closes the one at `open`, or -1. */
export function matchingClose(code: string, open: number): number {
  let depth = 0;
  for (let k = open; k < code.length; k++) {
    const c = code[k];
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      depth--;
      if (depth === 0) return k;
    }
  }
  return -1;
}

/**
 * FR183 (1)(d), (2): when the statement at `index` is the braceless body of `if (...)`, `else`, a loop
 * (`for (...)` or `while (...)`) or `do`, that keyword; otherwise null.
 */
function bracelessBodyOwner(code: string, index: number): "if" | "else" | "loop" | "do" | null {
  const p = prevSignificant(code, index - 1);
  if (p < 0) return null;
  if (code[p] === ")") {
    const open = matchingOpen(code, p);
    if (open < 0) return null;
    const word = wordEndingAt(code, prevSignificant(code, open - 1));
    if (word === "if") return "if";
    if (word === "for" || word === "while") return "loop";
    return null;
  }
  const word = wordEndingAt(code, p);
  if (word === "else" || word === "do") return word;
  return null;
}

/** FR183 (1)(d): true when the `{` at `brace` opens the block of an `if (...)`, `else` or `catch`. */
function isConditionalBlock(code: string, brace: number): boolean {
  const p = prevSignificant(code, brace - 1);
  if (p < 0) return false;
  if (code[p] === ")") {
    const open = matchingOpen(code, p);
    return open >= 0 && ["if", "catch"].includes(wordEndingAt(code, prevSignificant(code, open - 1)));
  }
  return ["else", "catch"].includes(wordEndingAt(code, p));
}

/** The `{` positions that enclose `index`, innermost first. */
function enclosingBraces(code: string, index: number): number[] {
  const found: number[] = [];
  let depth = 0;
  for (let k = index - 1; k >= 0; k--) {
    const c = code[k];
    if (c === "}") depth++;
    else if (c === "{") {
      if (depth === 0) found.push(k);
      else depth--;
    }
  }
  return found;
}

/** FR183 (1)(d): a `throw` inside an if, else or catch block at any depth, or the braceless body of `if` or `else`. */
function isConditionalThrow(code: string, throwIndex: number): boolean {
  const owner = bracelessBodyOwner(code, throwIndex);
  if (owner === "if" || owner === "else") return true;
  return enclosingBraces(code, throwIndex).some((brace) => isConditionalBlock(code, brace));
}

/** Every `throw` keyword position in the code-only view. */
function throwPositions(code: string): number[] {
  return [...code.matchAll(THROW_KEYWORD)].map((m) => m.index ?? 0);
}

/**
 * FR183 (1): true when the test has no check at all: no expect, assert, expectTypeOf or matcher call,
 * and no throw inside a conditional block. Comments and string literals do not count.
 */
export function hasNoChecks(source: string): boolean {
  const code = codeOnly(source);
  if (code.search(EXPECT_CALL) !== -1 || EXPECT_MEMBER.test(code) || ASSERT_CALL.test(code) || MATCHER.test(code)) {
    return false;
  }
  return !throwPositions(code).some((t) => isConditionalThrow(code, t));
}

/**
 * FR183 (2): the names of the test calls (`it`, `test`, `it.only`, `test.only`) whose callback body has a
 * `throw` statement at its own top level, in source order. A throw in a nested block, a loop, a nested
 * function or a braceless if/else/loop body does not count, and a throw in a comment or string never does.
 */
export function alwaysThrowingTests(source: string): string[] {
  const code = codeOnly(source);
  const throws = throwPositions(code);
  const names: string[] = [];
  for (const call of code.matchAll(TEST_CALL)) {
    const open = (call.index ?? 0) + call[0].length - 1;
    const close = matchingClose(code, open);
    if (close < 0) continue;

    let depth = 0;
    let comma = -1;
    for (let k = open + 1; k < close && comma < 0; k++) {
      const c = code[k];
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      else if (c === "," && depth === 0) comma = k;
    }
    if (comma < 0) continue;

    const head = CALLBACK_HEAD.exec(code.slice(comma + 1, close));
    if (head === null) continue;
    const bodyOpen = comma + head[0].length;
    const bodyClose = matchingClose(code, bodyOpen);
    if (bodyClose < 0) continue;

    const hasTopLevelThrow = throws.some(
      (t) =>
        t > bodyOpen &&
        t < bodyClose &&
        enclosingBraces(code, t)[0] === bodyOpen &&
        bracelessBodyOwner(code, t) === null,
    );
    if (!hasTopLevelThrow) continue;

    const rawFirst = source.slice(open + 1, comma).trim();
    const literal = code.slice(open + 1, comma).trim() === "" ? /^(['"`])([\s\S]*)\1$/.exec(rawFirst) : null;
    names.push(literal ? literal[2] : rawFirst);
  }
  return names;
}

/** FR183 (3): the red-stage rejection when the test has no checks at all. */
export function noChecksReason(testFile: string): string {
  return `Red stage: ${testFile} has no checks, so it can never pass. Check what the task's code does with expect(...).`;
}

/** FR183 (4): the red-stage rejection when the test body always throws. `names` are the always-throwing tests. */
export function alwaysThrowsReason(testFile: string, names: readonly string[]): string {
  return `Red stage: ${testFile} always throws in ${names.map((n) => `"${n}"`).join(", ")}, so it can never pass. Check what the task's code does with expect(...).`;
}
