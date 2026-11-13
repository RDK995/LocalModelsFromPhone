/**
 * FR212 (1), (2): a red-stage test that imports the task's own new code file by a wrong path (or as the package root) is
 * rewritten to import that file when exactly one task code file matches; otherwise a test that uses no task file is turned
 * down with a reason that names the import to write. Pure: the project's files are seen only through the injected `exists`.
 */

import { posix } from "path";
import { pathKey } from "./projectPath";
import { occurrences, rewrittenSpecifier } from "./redMissingImport";
import type { ImportCorrection } from "./redMissingImport";
import { IMPORT_EXTENSIONS, IMPORTABLE_ENDINGS, importSpecifierLiterals, matchesCandidate, resolveSpecifier, taskCodeFiles } from "./redTestShape";
import { usesNoTaskFileReason } from "./redRules";

interface Input {
  testFile: string;
  source: string;
  taskFiles: readonly string[];
  exists: (path: string) => boolean;
  /** The project's package.json name; without it a bare package name is never matched. */
  packageName?: string;
}

const withoutEnding = (name: string): string => {
  const ending = posix.extname(name);
  return IMPORTABLE_ENDINGS.includes(ending) ? name.slice(0, name.length - ending.length) : name;
};

const isRelative = (s: string): boolean => s.startsWith("./") || s.startsWith("../");
const isDots = (s: string): boolean => s === "." || s === "..";

/** The task's importable code files (FR211 (1)'s endings), in input order. */
function candidates(testFile: string, taskFiles: readonly string[]): string[] {
  return taskCodeFiles(testFile, taskFiles).map((f) => pathKey(f)).filter((f) => IMPORTABLE_ENDINGS.includes(posix.extname(f)));
}

/** True when the specifier resolves to an existing file or a task file (the same reading as the import check). */
function resolves(testFile: string, specifier: string, tasks: readonly string[], exists: (path: string) => boolean): boolean {
  const path = isDots(specifier) ? posix.join(posix.dirname(pathKey(testFile)), specifier) : resolveSpecifier(testFile, specifier);
  if (path === null) return true; // not a path inside the project: leave it alone
  if (path === pathKey(testFile) || tasks.some((t) => matchesCandidate(path, t, true)) || exists(path)) return true;
  if (posix.extname(specifier) === "" && IMPORT_EXTENSIONS.some((e) => exists(path + e) || exists(`${path}/index${e}`))) return true;
  if (path.endsWith(".js")) {
    const base = path.slice(0, -".js".length);
    if ([".ts", ".tsx"].some((e) => tasks.includes(base + e) || exists(base + e))) return true;
  }
  return false;
}

/** Specifiers FR212 looks at: relative, "." / "..", or the package name (with or without "@"). */
function considered(specifier: string, packageName?: string): boolean {
  return isRelative(specifier) || isDots(specifier) || (packageName !== undefined && (specifier === packageName || specifier === `@${packageName}`));
}

/** The one task file the unresolved specifier stands for, or null when none or several do. */
function matchedFile(specifier: string, files: readonly string[], packageName?: string): string | null {
  if (isRelative(specifier)) {
    const last = withoutEnding(specifier.slice(specifier.lastIndexOf("/") + 1));
    const hits = files.filter((f) => withoutEnding(posix.basename(f)) === last);
    return hits.length === 1 ? hits[0] : null;
  }
  if (isDots(specifier) || (packageName !== undefined && (specifier === packageName || specifier === `@${packageName}`))) {
    return files.length === 1 && withoutEnding(posix.basename(files[0])) === "index" ? files[0] : null;
  }
  return null;
}

/**
 * FR212 (1): rewrites each unresolved specifier that names exactly one task code file. `corrected` holds the task files the
 * rewritten specifiers name. Never mutates its inputs.
 */
export function correctTaskFileImports(input: Input): { source: string; corrections: ImportCorrection[]; corrected: string[] } {
  const { testFile, taskFiles, exists, packageName } = input;
  let source = input.source;
  const corrections: ImportCorrection[] = [];
  const corrected: string[] = [];
  const files = candidates(testFile, taskFiles);
  const tasks = taskFiles.map((f) => pathKey(f));
  if (files.length === 0) return { source, corrections, corrected };
  for (const specifier of importSpecifierLiterals(source)) {
    if (!considered(specifier, packageName) || resolves(testFile, specifier, tasks, exists)) continue;
    const file = matchedFile(specifier, files, packageName);
    if (file === null) continue;
    const after = rewrittenSpecifier(testFile, file, specifier);
    for (const o of occurrences(source, specifier).reverse()) {
      source = source.slice(0, o.start) + o.quote + after + o.quote + source.slice(o.end);
    }
    corrections.push({ before: specifier, after });
    corrected.push(file);
  }
  return { source, corrections, corrected };
}

/**
 * FR212 (2): the reason when the test uses no task file and its first unresolved relative or package-name import could stand
 * for the task's one importable code file; null when this does not apply.
 */
export function taskFileImportReason(input: Input): string | null {
  const { testFile, source, taskFiles, exists, packageName } = input;
  const files = candidates(testFile, taskFiles);
  if (files.length !== 1) return null;
  const tasks = taskFiles.map((f) => pathKey(f));
  const specifier = importSpecifierLiterals(source).find((s) => considered(s, packageName) && !resolves(testFile, s, tasks, exists));
  if (specifier === undefined) return null;
  const right = rewrittenSpecifier(testFile, files[0], specifier);
  return `Red stage: ${testFile} imports "${specifier}", which is not ${files[0]}; import it as "${right}". ${usesNoTaskFileReason(testFile, taskCodeFiles(testFile, taskFiles))}`;
}
