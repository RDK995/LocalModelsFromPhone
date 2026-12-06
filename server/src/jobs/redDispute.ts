/**
 * FR223: the detectors of the red-test dispute. A locked red test is disputed when two green attempts fail the same way against
 * it (failureSignature / sameDisputedFailure), or when one of four fixed rules proves it can never pass. These are the detectors
 * only (what is found); each rule's decision, plain reason and feedback sentence are rows of redRules.ts (FR222), and
 * decideDispute there tries the four rows in order. Pure: the only filesystem access is "does this file exist under projectRoot".
 */

import { existsSync } from "fs";
import { dirname, isAbsolute, join, posix, relative, resolve } from "path";
import { crashBeforeTests } from "./redCrash";
import { pathKey } from "./projectPath";

// ---- same-failure comparison ----

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;
const TIMING = /\s*\[\d+(?:\.\d+)?\s*m?s\]|\b\d+(?:\.\d+)?\s*ms\b/g;
// An absolute path with an optional :line:column; reduced to its last segment (the worktree prefix differs between runs).
const ABS_PATH = /\/(?:[\w.@~+-]+\/)*([\w.@~+-]+)(?::\d+){0,2}/g;
const LINE_COL = /(\.[A-Za-z]{1,4}):\d+(?::\d+)?/g;
const ERROR_START = /^(?:error:|[A-Z][A-Za-z]*Error\b|E\s+\S)/;
const DETAIL_LINE = /^(?:Expected|Received|Expected value|Received value)\b/i;

function normalise(text: string): string {
  return text
    .replace(ANSI, "")
    .replace(TIMING, "")
    .replace(ABS_PATH, (_m, last: string) => last)
    .replace(LINE_COL, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The first failing assertion or error of a test run's output, normalised (no colour codes, timings, absolute paths or
 * line:column numbers) so two runs of the same failure compare equal; null when the output shows no failing assertion or error.
 * Reads bun:test, jest/vitest (Expected/Received) and pytest ("E   ") output.
 */
export function failureSignature(output: string): string | null {
  const lines = output.replace(ANSI, "").split("\n").map((l) => l.trim());
  const start = lines.findIndex((l) => ERROR_START.test(l));
  if (start === -1) return null;
  const parts = [lines[start].replace(/^E\s+/, "")];
  for (const line of lines.slice(start + 1, start + 8)) {
    const detail = line.replace(/^E\s+/, "");
    if (DETAIL_LINE.test(detail)) parts.push(detail);
    else if (line.startsWith("(fail)") || ERROR_START.test(line)) break;
  }
  const signature = normalise(parts.join(" | "));
  return signature === "" ? null : signature;
}

/** True only when both outputs have a failure signature and the two are equal. */
export function sameDisputedFailure(a: string, b: string): boolean {
  const left = failureSignature(a);
  return left !== null && left === failureSignature(b);
}

// ---- the four fixed dispute rules' detectors ----

const MODULE_EXTENSIONS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json"];
// An import/require/dynamic import: group 2 is the specifier.
const IMPORT_SPEC = /(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"'\n]+)\1/g;
// A file read/open call with a literal first argument: group 2 is the path.
const READ_CALL = /\b(?:readFileSync|readFile|openSync|createReadStream|existsSync|readdirSync|statSync|Bun\.file|open)\s*\(\s*(["'])([^"'\n]+)\1/g;
const WRITES_FILES = /\b(?:writeFileSync|writeFile|appendFileSync|mkdirSync|copyFileSync|Bun\.write|mkdtempSync)\b/;

interface Reference {
  /** The literal path or specifier as written. */
  spec: string;
  /** "import" resolves against the test file's folder; "read" against the project root (the folder bun runs in). */
  kind: "import" | "read";
}

function references(source: string): Reference[] {
  const found: Reference[] = [];
  for (const m of source.matchAll(IMPORT_SPEC)) found.push({ spec: m[2], kind: "import" });
  for (const m of source.matchAll(READ_CALL)) found.push({ spec: m[2], kind: "read" });
  return found;
}

const isBare = (spec: string): boolean => !spec.startsWith("./") && !spec.startsWith("../") && !spec.startsWith("/") && !spec.startsWith("~") && !(spec === "." || spec === "..");

/** The path as an absolute location (kind decides what a relative path is relative to), or null for a bare package name. */
function located(ref: Reference, testFile: string, projectRoot: string): string | null {
  if (ref.spec === "~" || ref.spec.startsWith("~/")) return join("/~home", ref.spec.slice(1));
  if (isAbsolute(ref.spec)) return ref.spec;
  if (ref.kind === "import") return isBare(ref.spec) ? null : resolve(projectRoot, dirname(testFile), ref.spec);
  if (ref.spec.startsWith("node:") || /^[a-z]+:/.test(ref.spec)) return null;
  return resolve(projectRoot, ref.spec);
}

const isInside = (path: string, root: string): boolean => {
  const rel = relative(resolve(root), path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};

// A write call with a literal first argument (the path), and copyFileSync with a literal destination (its second argument).
const WRITE_CALL = /\b(?:writeFileSync|writeFile|appendFileSync|mkdirSync|Bun\.write)\s*\(\s*(["'])([^"'\n]+)\1/g;
const COPY_CALL = /\bcopyFileSync\s*\(\s*(["'])[^"'\n]*\1\s*,\s*(["'])([^"'\n]+)\2/g;

/** The literal paths the test itself writes, exactly as written in the source. */
function writtenLiteralPaths(source: string): Set<string> {
  const written = new Set<string>();
  for (const m of source.matchAll(WRITE_CALL)) written.add(m[2]);
  for (const m of source.matchAll(COPY_CALL)) written.add(m[3]);
  return written;
}

/** FR223 (a): the first file the test reads or imports that lies outside the project (absolute, `~/` or climbing above it), else null. A read of a literal path the test also writes is not a read of an outside file. */
export function outsideProjectRead(testFile: string, testContent: string, projectRoot: string): string | null {
  const written = writtenLiteralPaths(testContent);
  for (const ref of references(testContent)) {
    if (ref.kind === "import" && isBare(ref.spec)) continue;
    if (ref.kind === "read" && written.has(ref.spec)) continue;
    const at = located(ref, testFile, projectRoot);
    if (at !== null && !isInside(at, projectRoot)) return ref.spec;
  }
  return null;
}

function resolvesToJobFile(rel: string, jobFiles: readonly string[]): boolean {
  const keys = new Set(jobFiles.map((f) => pathKey(f)));
  return MODULE_EXTENSIONS.some((ext) => keys.has(`${rel}${ext}`)) || [...keys].some((k) => k.startsWith(`${rel}/index.`));
}

/**
 * FR223 (b): the first project-relative file the test imports or reads that does not exist under projectRoot and that no task of
 * the job may create (not in jobFiles), else null. Bare package imports never count. Reads count only when the test writes no
 * files itself (it may be reading what it just wrote).
 */
export function missingUncreatableFile(
  testFile: string,
  testContent: string,
  projectRoot: string,
  jobFiles: readonly string[],
): string | null {
  const writes = WRITES_FILES.test(testContent);
  for (const ref of references(testContent)) {
    if (ref.kind === "read" && writes) continue;
    if (ref.kind === "import" && isBare(ref.spec)) continue;
    const at = located(ref, testFile, projectRoot);
    if (at === null || !isInside(at, projectRoot) || ref.spec.startsWith("~")) continue;
    const rel = posix.normalize(relative(resolve(projectRoot), at).split("\\").join("/"));
    if (rel === "" || rel === ".") continue;
    const candidates = ref.kind === "import" ? MODULE_EXTENSIONS : [""];
    if (candidates.some((ext) => existsSync(join(projectRoot, `${rel}${ext}`)))) continue;
    if (resolvesToJobFile(rel, jobFiles)) continue;
    return ref.spec;
  }
  return null;
}

// A module/file error naming a path: "Cannot find module './x'", "Export named 'y' not found in module '/p/x.ts'", ENOENT.
const MODULE_ERROR_PATH = /(?:Cannot find (?:module|package) |not found in module |no such file or directory, \w+ )'([^']+)'/g;

/**
 * FR223 (c): the error line when the run shows the test file failed before any assertion ran (a load, syntax or reference error,
 * `0 pass` with an error) and the error is the test file's own code; null otherwise, and null whenever the output names a
 * missing or broken module that is in `jobFiles` (that is the worker's job to build).
 */
export function crashBeforeAssertion(output: string, jobFiles: readonly string[]): string | null {
  const crash = crashBeforeTests(output);
  if (crash === null) return null;
  const stem = (path: string): string => (path.split("/").pop() ?? path).replace(/\.[A-Za-z]+$/, "");
  const jobStems = new Set(jobFiles.map((f) => stem(f)));
  const named = [...output.matchAll(MODULE_ERROR_PATH)].map((m) => stem(m[1]));
  return named.some((name) => jobStems.has(name)) ? null : crash;
}

const EXPECT_LITERAL = /expect\(\s*([^\n]*?)\s*\)\s*\.(?:toBe|toEqual|toStrictEqual)\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|-?\d+(?:\.\d+)?|true|false|null)\s*\)/g;

function literalExpectations(source: string): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  for (const m of source.matchAll(EXPECT_LITERAL)) {
    const subject = m[1].replace(/\s+/g, " ").trim();
    const literal = /^['"]/.test(m[2]) ? JSON.stringify(m[2].slice(1, -1)) : m[2];
    const values = found.get(subject) ?? new Set<string>();
    values.add(literal);
    found.set(subject, values);
  }
  return found;
}

/**
 * FR223 (d): the first other locked test that asserts a different literal value for the same expression as this test
 * (`expect(<expr>).toBe|toEqual|toStrictEqual(<literal>)`), with the expression; else null.
 */
export function contradictsLockedTest(
  testContent: string,
  others: readonly { path: string; content: string }[],
): { path: string; expression: string } | null {
  const mine = literalExpectations(testContent);
  for (const other of others) {
    for (const [subject, theirs] of literalExpectations(other.content)) {
      const ours = mine.get(subject);
      if (ours === undefined) continue;
      const differs = [...theirs].some((t) => !ours.has(t)) && [...ours].every((o) => !theirs.has(o));
      if (differs) return { path: other.path, expression: subject };
    }
  }
  return null;
}
