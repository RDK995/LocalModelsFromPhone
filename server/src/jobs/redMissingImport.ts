/**
 * FR211 (2), (3): a red-stage test that imports a module that does not exist, where exactly one existing project file exports
 * every name the test takes from it, is rewritten to import that file; otherwise (under certain_only) it is turned down with
 * a reason that names where the names are exported. Pure: the project's files are seen only through the injected maps.
 */

import { posix } from "path";
import { pathKey } from "./projectPath";
import { IMPORT_EXTENSIONS } from "./redTestShape";
import { isTestFile } from "./taskGuards";

export interface ImportCorrection {
  before: string;
  after: string;
}

const NAME = "[A-Za-z_$][\\w$]*";
const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Occurrence {
  start: number;
  end: number;
  quote: string;
  /** The names taken from the module here ("default" for a default import), or null when they cannot be read. */
  names: string[] | null;
}

/** Names in `{ a, b as c, d: e = 1 }`: the imported (or destructured) key, not the local name. */
function braceNames(body: string, separator: "as" | ":"): string[] | null {
  const names: string[] = [];
  for (const raw of body.split(",")) {
    const item = raw.trim().replace(/^type\s+/, "");
    if (item === "") continue;
    const m = new RegExp(`^(${NAME})\\s*(?:(?:${separator === "as" ? "\\bas\\b" : ":"})\\s*[\\w$]+\\s*)?(?:=.*)?$`, "s").exec(item);
    if (m === null) return null;
    names.push(m[1]);
  }
  return names.length === 0 ? null : names;
}

/** The names an import clause (the text between `import` and `from`) takes, or null when unreadable (namespace, side effect). */
function clauseNames(clause: string): string[] | null {
  const text = clause.trim().replace(/^type\s+(?=[\w${*])/, "");
  const named = /^(?:([\w$]+)\s*,\s*)?\{([^}]*)\}$/.exec(text);
  if (named !== null) {
    const list = braceNames(named[2], "as");
    if (list === null) return null;
    return named[1] === undefined ? list : ["default", ...list];
  }
  if (new RegExp(`^${NAME}$`).test(text)) return ["default"];
  return null;
}

/** Every place `specifier` is written as an import, export, require or import() specifier, with the names read there. */
export function occurrences(source: string, specifier: string): Occurrence[] {
  const found: Occurrence[] = [];
  for (const m of source.matchAll(new RegExp(`(["'\`])${escapeRegex(specifier)}\\1`, "g"))) {
    const start = m.index ?? 0;
    const before = source.slice(0, start);
    let names: string[] | null;
    if (/\bfrom\s*$/.test(before)) {
      const importAt = Math.max(before.lastIndexOf("import"), before.lastIndexOf("export"));
      const clause = importAt === -1 ? "" : before.slice(importAt + "import".length).replace(/\s*\bfrom\s*$/, "");
      names = importAt === -1 ? null : clauseNames(clause);
    } else if (/(?:\bimport|\brequire)\s*\(\s*$/.test(before)) {
      const d = /\{([^{}]*)\}\s*=\s*(?:await\s+)?(?:import|require)\s*\(\s*$/.exec(before);
      names = d === null ? null : braceNames(d[1], ":");
    } else if (/\bimport\s*$/.test(before)) {
      names = null;
    } else {
      continue;
    }
    found.push({ start, end: start + m[0].length, quote: m[1], names });
  }
  return found;
}

/** The names the test takes from `specifier` (every occurrence unioned), or null when any occurrence is unreadable. */
export function importedNames(source: string, specifier: string): string[] | null {
  const all = occurrences(source, specifier);
  if (all.length === 0) return null;
  const names: string[] = [];
  for (const o of all) {
    if (o.names === null) return null;
    for (const n of o.names) if (!names.includes(n)) names.push(n);
  }
  return names;
}

/** True when the file text exports `name` (`default` for a default export). */
function exportsName(text: string, name: string): boolean {
  if (name === "default") {
    if (/\bexport\s+default\b/.test(text)) return true;
  } else if (new RegExp(`\\bexport\\s+(?:declare\\s+)?(?:async\\s+)?(?:function\\s*\\*?|const|let|var|class)\\s+${escapeRegex(name)}(?![\\w$])`).test(text)) {
    return true;
  }
  for (const m of text.matchAll(/\bexport\s*(?:type\s*)?\{([^}]*)\}/g)) {
    for (const item of m[1].split(",")) {
      const parts = item.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
      if (parts[parts.length - 1].trim() === name) return true;
    }
  }
  return false;
}

/** The existing code files (not tests, not the test itself) that export every one of `names`, in sorted path order. */
export function exportingFiles(testFile: string, names: readonly string[], existingFiles: ReadonlyMap<string, string>): string[] {
  const test = pathKey(testFile);
  return [...existingFiles.keys()]
    .filter((p) => IMPORT_EXTENSIONS.includes(posix.extname(p)) && !isTestFile(p) && pathKey(p) !== test)
    .filter((p) => names.every((n) => exportsName(existingFiles.get(p) ?? "", n)))
    .sort();
}

/** The specifier from the test's folder to `file`, with the original's ending style (none when it had none). */
export function rewrittenSpecifier(testFile: string, file: string, original: string): string {
  const relative = posix.relative(posix.dirname(pathKey(testFile)), file);
  const ending = posix.extname(file);
  const target = IMPORT_EXTENSIONS.includes(posix.extname(original)) ? relative : relative.slice(0, relative.length - ending.length);
  return target.startsWith("../") ? target : `./${target}`;
}

/**
 * FR211 (2): rewrites each flagged relative import specifier whose names are readable and exported by exactly one existing
 * file. `corrected` holds the project-root-relative paths the rewritten specifiers name. Never mutates its inputs.
 */
export function correctMissingImports(input: {
  testFile: string;
  source: string;
  flagged: readonly { specifier: string; path: string }[];
  existingFiles?: ReadonlyMap<string, string>;
}): { source: string; corrections: ImportCorrection[]; corrected: string[] } {
  const { testFile, flagged, existingFiles } = input;
  let source = input.source;
  const corrections: ImportCorrection[] = [];
  const corrected: string[] = [];
  if (existingFiles === undefined) return { source, corrections, corrected };
  for (const { specifier } of flagged) {
    const names = importedNames(source, specifier);
    if (names === null) continue;
    const files = exportingFiles(testFile, names, existingFiles);
    if (files.length !== 1) continue;
    const after = rewrittenSpecifier(testFile, files[0], specifier);
    // Replace from the end so earlier positions stay valid.
    for (const o of occurrences(source, specifier).reverse()) {
      source = source.slice(0, o.start) + o.quote + after + o.quote + source.slice(o.end);
    }
    corrections.push({ before: specifier, after });
    corrected.push(files[0]);
  }
  return { source, corrections, corrected };
}

/**
 * FR211 (3): the reason for imports of modules that do not exist and that this task may not create: what is imported, then
 * (when the names are known and existing files export them) where they are exported, then the task's files.
 */
export function missingImportReason(input: {
  testFile: string;
  source: string;
  specifiers: readonly string[];
  taskFiles: readonly string[];
  existingFiles?: ReadonlyMap<string, string>;
}): string {
  const { testFile, source, specifiers, taskFiles, existingFiles } = input;
  const test = pathKey(testFile);
  const files = taskFiles.filter((f) => pathKey(f) !== test);
  const many = specifiers.length > 1;
  let reason = `Red stage: ${testFile} imports ${specifiers.join(", ")}, which ${many ? "do" : "does"} not exist and which this task may not create.`;
  for (const specifier of specifiers) {
    const names = existingFiles === undefined ? null : importedNames(source, specifier);
    const where = names === null || existingFiles === undefined ? [] : exportingFiles(testFile, names, existingFiles);
    if (names !== null && where.length > 0) reason += ` ${names.join(", ")} are exported by ${where.join(", ")}; import from there.`;
  }
  return `${reason} Test only this task's files: ${files.join(", ")}.`;
}

/** Event detail for red_test_paths_corrected when an import of a missing module was corrected (FR211 (2)). taskNumber is 1-based. */
export function importsCorrectedDetail(taskNumber: number, testFile: string, corrections: readonly ImportCorrection[]): string {
  return `task ${taskNumber}: ${testFile}: ${corrections.map((c) => `"${c.before}" -> "${c.after}"`).join("; ")}`;
}

/** The plain sentence the model is told when the server changed a missing import in its test (FR211 (2)). */
export function importsCorrectedFeedback(testFile: string, corrections: readonly ImportCorrection[]): string {
  return `The server changed ${testFile}: ${corrections.map((c) => `"${c.before}" now reads "${c.after}"`).join("; ")}, because the module it imported does not exist.`;
}
