/**
 * Step definitions for a job (FR67, component C16): the schema the job model answers in, the
 * request that asks for them, validation of its reply (only NEW files under features/steps/),
 * and the hashes of the checks once the red gate has passed. No model is called here.
 */

import { createHash } from "crypto";
import { existsSync, readdirSync, readFileSync, rmSync } from "fs";
import { isAbsolute, join } from "path";
import type { OllamaChatRequest } from "../ollama/client";
import { JOB_MODEL, JOB_NUM_CTX } from "./jobModel";
import type { GateFailure } from "./redGate";
import type { Job } from "./jobStore";
import { repairStepFileSkeletons, type OutlineRepair } from "./outlineRepairs";
import { effectiveKeyword, stepOutline, stepOutlines } from "./stepOutlines";
import { extractStepDefinitions, extractStepPatterns, patternRegex, patternUnmodelled, type LibraryEntry, type PlainStep, type StepKind } from "./scenarios";

type Language = "typescript" | "python";
export type StepFile = { path: string; content: string };
export interface FrozenChecks {
  at: string;
  files: Array<{ path: string; sha256: string }>;
  /** The commit on the job branch that holds exactly these files (set once they are committed). */
  commit?: string;
}

const MAX_FILES = 5;
const FILE_LIMIT = 6000;

export const STEP_DEFINITIONS_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    files: {
      type: "array",
      minItems: 1,
      maxItems: MAX_FILES,
      items: {
        type: "object",
        properties: { path: { type: "string" }, content: { type: "string" } },
        required: ["path", "content"],
        additionalProperties: false,
      },
    },
    // FR84: instead of files, a request to replace the definition of a library step the scenarios use.
    replace_library_step: {
      type: "object",
      properties: { step: { type: "string" }, reason: { type: "string" }, code: { type: "string" } },
      required: ["step", "reason", "code"],
      additionalProperties: false,
    },
  },
  additionalProperties: false,
};

const extensionOf = (language: Language) => (language === "typescript" ? ".ts" : ".py");

/**
 * The files the reply names (M51d: minus any step definition already in the library, listed in `removed`), or the reason the whole attempt is rejected. Never throws, writes nothing.
 * `preJob` is the set of step files that existed before the job's first attempt: only those are refused as existing.
 * `library` maps each step pattern defined in those files to the file that defines it: a reply may not define one again.
 * M51e: `keyed` (Python) is the same library as (keyword, pattern) pairs: a definition under another keyword is then not a redefinition.
 */
export function validateStepFiles(
  value: unknown,
  language: Language,
  preJob: ReadonlySet<string>,
  library: ReadonlyMap<string, string> = new Map(),
  keyed?: readonly LibraryEntry[]
): { files: StepFile[]; removed?: Array<{ pattern: string; where: string }>; unusedImports?: Array<{ path: string; name: string }> } | { error: string } {
  const list = (value as { files?: unknown } | null)?.files;
  if (typeof value !== "object" || value === null || !Array.isArray(list) || list.length < 1 || list.length > MAX_FILES) {
    return { error: `The reply must be JSON with 1 to ${MAX_FILES} files: {"files":[{"path","content"}]}.` };
  }
  const files: StepFile[] = [];
  for (const f of list) {
    if (typeof f !== "object" || f === null || typeof f.path !== "string" || typeof f.content !== "string") {
      return { error: "Each file needs a string path and a string content." };
    }
    const path: string = f.path;
    const segments = path.split("/");
    if (isAbsolute(path) || path.includes("\\") || segments.some((s) => s === ".." || s === "." || s === "")) {
      return { error: `The path "${path}" is not allowed: use a relative path under features/steps/.` };
    }
    if (!path.startsWith("features/steps/") || segments.length < 3) {
      return { error: `The path "${path}" is outside features/steps/. Only new step-definition files may be written.` };
    }
    if (!path.endsWith(extensionOf(language))) {
      return { error: `The path "${path}" must end in ${extensionOf(language)}.` };
    }
    if (files.some((x) => x.path === path)) {
      return { error: `The reply names the file "${path}" more than once. Name each new file once.` };
    }
    if (preJob.has(path)) {
      return { error: `The file "${path}" already exists. Only new step-definition files may be written; do not rewrite existing ones. It is a frozen library step file; to replace a library step, ask with replace_library_step.` };
    }
    files.push({ path, content: f.content });
  }
  const removed: Array<{ pattern: string; where: string }> = [];
  const kept: StepFile[] = [];
  for (const f of files) {
    const out = removeLibraryRedefinitions(f.content, language, library, keyed);
    removed.push(...out.removed.map((pattern) => ({ pattern, where: library.get(pattern) ?? "" })));
    if (out.removed.length === 0) {
      kept.push(f);
      continue;
    }
    // A file whose every definition was a redefinition has nothing left to write.
    if (extractStepPatterns(out.content, language).length > 0) kept.push({ path: f.path, content: out.content });
  }
  if (removed.length > 0 && kept.length === 0) {
    // M51a: a reply that defines nothing but library steps is still rejected as a whole.
    const again = removed.map(
      (r) => `The step "${r.pattern}" is already defined in ${r.where}. Do not define it again; your feature steps can use it as it is.`
    );
    return { error: [...new Set(again)].join(" ") };
  }
  // M51k: a Python import nothing in the file uses is removed too (the strict typecheck rejects it).
  const unusedImports: Array<{ path: string; name: string }> = [];
  if (language === "python") {
    for (const f of kept) {
      const out = removeUnusedPythonImports(f.content);
      if (out.removed.length === 0) continue;
      f.content = out.content;
      unusedImports.push(...out.removed.map((name) => ({ path: f.path, name })));
    }
  }
  return {
    files: removed.length > 0 ? kept : files,
    ...(removed.length > 0 ? { removed } : {}),
    ...(unusedImports.length > 0 ? { unusedImports } : {}),
  };
}

const PY_IDENT = "[A-Za-z_]\\w*";
const PY_IMPORT_LINE = /^import[ \t]+([^#\n]+?)[ \t]*(#.*)?$/;
const PY_FROM_LINE = /^from[ \t]+([\w.]+)[ \t]+import[ \t]+([^#\n]+?)[ \t]*(#.*)?$/;
const PY_IMPORT_ITEM = new RegExp(`^(${PY_IDENT}(?:\\.${PY_IDENT})*)(?:[ \\t]+as[ \\t]+(${PY_IDENT}))?$`);
const PY_FROM_ITEM = new RegExp(`^(${PY_IDENT})(?:[ \\t]+as[ \\t]+(${PY_IDENT}))?$`);

/**
 * M51k: the Python file's text without top-level single-line imports whose bound name appears nowhere else in the file, and what was removed
 * (the module for `import a.b`, "name from module" for `from m import name`). Conservative: anything it cannot parse, an import carrying a
 * `# pyright: ignore` / `# noqa` / `# type: ignore` comment, `from __future__`, `*`, and parenthesised or indented imports stay as they are.
 */
export function removeUnusedPythonImports(content: string): { content: string; removed: string[] } {
  const lines = content.split("\n");
  const removed: string[] = [];
  const out: string[] = [];
  lines.forEach((line, i) => {
    const imp = PY_IMPORT_LINE.exec(line);
    const from = imp ? null : PY_FROM_LINE.exec(line);
    const m = imp ?? from;
    if (!m || (from && from[1] === "__future__") || /pyright:\s*ignore|noqa|type:\s*ignore/.test(m[3] ?? "")) return void out.push(line);
    const items = (imp ? m[1] : m[2]).split(",").map((t) => t.trim());
    const parsed = items.map((t) => (imp ? PY_IMPORT_ITEM : PY_FROM_ITEM).exec(t));
    if (parsed.some((p) => p === null)) return void out.push(line);
    const rest = lines.filter((_, j) => j !== i).join("\n");
    const keep: string[] = [];
    items.forEach((text, k) => {
      const p = parsed[k]!;
      const bound = p[2] ?? p[1].split(".")[0];
      if (new RegExp(`\\b${bound}\\b`).test(rest)) keep.push(text);
      else removed.push(imp ? p[1] : `${p[1]} from ${from![1]}`);
    });
    if (keep.length === items.length) return void out.push(line);
    if (keep.length === 0) return;
    const comment = m[3] ? `  ${m[3]}` : "";
    out.push(imp ? `import ${keep.join(", ")}${comment}` : `from ${from![1]} import ${keep.join(", ")}${comment}`);
  });
  if (removed.length === 0) return { content, removed };
  return { content: out.join("\n").replace(/^\n+/, "").replace(/\n{4,}/g, "\n\n\n"), removed };
}

// M51d: the same notion of a step definition as extractStepPatterns (scenarios.ts), but with positions.
const TS_CALL = /\b(Given|When|Then)\s*\(\s*(["'`])((?:\\.|(?!\2)[^\\])*)\2/g;
const PY_CALL = /^[ \t]*@(given|when|then|step)\s*\(\s*(["'])((?:\\.|(?!\2)[^\\])*)\2/gm;

/** Index just after the parenthesis that closes the one at `open`, skipping string literals and comments. */
function closingParen(text: string, open: number, language: Language): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < text.length && text[i] !== c; i++) if (text[i] === "\\") i++;
    } else if (language === "python" ? c === "#" : c === "/" && text[i + 1] === "/") {
      for (; i < text.length && text[i] !== "\n"; i++);
    } else if (language === "typescript" && c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? text.length : end + 1;
    } else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i + 1;
  }
  return text.length;
}

/**
 * Where the Python function decorated by the statement ending at `at` ends: after its body and the blank lines that follow.
 * Null when another decorator is stacked on the same function (only the decorator line is then removed).
 */
function pythonDefEnd(text: string, at: number): number | null {
  const lines = text.slice(at).split("\n");
  // lines[0] is the rest of the decorator's last line
  let i = 1;
  for (; i < lines.length && lines[i].trim() === ""; i++);
  if (i >= lines.length || !/^(async\s+def|def)\b/.test(lines[i])) return null;
  i++;
  // body: blank, indented, or closing-bracket continuation lines; the next top-level statement ends it
  for (; i < lines.length && (lines[i].trim() === "" || /^[ \t)\]]/.test(lines[i])); i++);
  return Math.min(at + lines.slice(0, i).join("\n").length + 1, text.length);
}

/** Drop the framework imports named in `names` that nothing else in the file uses any more. */
function dropUnusedImports(text: string, names: Set<string>, language: Language): string {
  const re =
    language === "typescript"
      ? /^import\s*\{([^}]*)\}\s*from\s*["']@cucumber\/cucumber["'];?[ \t]*\n/m
      : /^from\s+behave\s+import\s+([^#\n]+?)[ \t]*(#[^\n]*)?\n/m;
  const m = re.exec(text);
  if (!m) return text;
  const rest = text.slice(0, m.index) + text.slice(m.index + m[0].length);
  const listed = m[1].split(",").map((n) => n.trim()).filter((n) => n !== "");
  const keep = listed.filter((n) => !names.has(n) || new RegExp(`\\b${n}\\b`).test(rest));
  if (keep.length === listed.length) return text;
  if (keep.length === 0) return rest;
  const line =
    language === "typescript"
      ? `import { ${keep.join(", ")} } from "@cucumber/cucumber";\n`
      : `from behave import ${keep.join(", ")}${m[2] ? `  ${m[2]}` : ""}\n`;
  return text.slice(0, m.index) + line + text.slice(m.index + m[0].length);
}

/**
 * M51d: the file's text without any step definition whose pattern is already in the library, and the patterns removed.
 * An import of a framework name that only a removed definition used goes too (the strict typecheck rejects an unused import).
 */
export function removeLibraryRedefinitions(
  content: string,
  language: Language,
  library: ReadonlyMap<string, string>,
  keyed?: readonly LibraryEntry[]
): { content: string; removed: string[] } {
  const removed: string[] = [];
  const names = new Set<string>();
  let text = content;
  for (const m of [...content.matchAll(language === "typescript" ? TS_CALL : PY_CALL)].reverse()) {
    const pattern = m[3].replace(/\\(.)/g, "$1");
    if (!library.has(pattern)) continue;
    // M51e: behave matches a step only under its own keyword (or @step), so a Python definition under another keyword is new.
    if (language === "python" && keyed && !keyed.some((e) => e.pattern === pattern && (e.keyword === m[1] || e.keyword === "step" || m[1] === "step"))) continue;
    const start = m.index ?? 0;
    let from = start;
    let end = closingParen(text, text.indexOf("(", start), language);
    if (language === "typescript") {
      if (text[end] === ";") end++;
      for (; text[end] === " " || text[end] === "\t"; end++);
      if (text[end] === "\n") end++;
    } else {
      from = text.lastIndexOf("\n", start - 1) + 1;
      const defEnd = pythonDefEnd(text, end);
      if (defEnd !== null) end = defEnd;
      else end = text.indexOf("\n", end) < 0 ? text.length : text.indexOf("\n", end) + 1;
    }
    text = text.slice(0, from) + text.slice(end);
    removed.unshift(pattern);
    names.add(m[1]);
  }
  if (removed.length === 0) return { content, removed };
  text = dropUnusedImports(text, names, language).replace(/\n{4,}/g, "\n\n\n").replace(/\n+$/, "\n");
  return { content: text, removed };
}

/** Each step pattern defined in the given pre-job step files of the worktree, mapped to the first file that defines it. */
export function readStepLibraryFiles(worktree: string, language: Language, preJob: ReadonlySet<string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of [...preJob].sort()) {
    if (!p.endsWith(extensionOf(language))) continue;
    for (const pattern of extractStepPatterns(readFileSync(join(worktree, p), "utf8"), language)) if (!out.has(pattern)) out.set(pattern, p);
  }
  return out;
}

/** M51e: each step definition of the given pre-job step files as (keyword, pattern), in stable order. */
export function readStepLibraryDefinitions(worktree: string, language: Language, preJob: ReadonlySet<string>): LibraryEntry[] {
  const out: LibraryEntry[] = [];
  for (const p of [...preJob].sort()) {
    if (!p.endsWith(extensionOf(language))) continue;
    out.push(...extractStepDefinitions(readFileSync(join(worktree, p), "utf8"), language));
  }
  return out;
}

function walk(dir: string, rel: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "__pycache__" || e.name === "node_modules") continue;
    if (e.isDirectory()) walk(join(dir, e.name), `${rel}/${e.name}`, out);
    else if (e.isFile()) out.push(`${rel}/${e.name}`);
  }
}

/** The content of each given step file, for the frozen-file check. */
export function snapshotStepFiles(worktree: string, paths: Iterable<string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of paths) {
    try {
      out.set(p, readFileSync(join(worktree, p), "utf8"));
    } catch {
      // a file already missing is reported by the check itself
    }
  }
  return out;
}

/**
 * FR84 / FR67: the pre-job step files (in `snapshot`) whose content now differs from what it may be - the snapshot, or for a file
 * with an allowed replacement the content right after that replacement was written (`allowed`) - or that are missing. Reads only.
 */
export function frozenStepFileChanges(worktree: string, snapshot: ReadonlyMap<string, string>, allowed: ReadonlyMap<string, string> = new Map()): string[] {
  const changed: string[] = [];
  for (const [path, original] of snapshot) {
    const expected = allowed.get(path) ?? original;
    let current: string | null;
    try {
      current = readFileSync(join(worktree, path), "utf8");
    } catch {
      current = null;
    }
    if (current !== expected) changed.push(path);
  }
  return changed.sort();
}

/** Every file (any extension) under features/steps/, relative to the worktree. */
export function stepFilesOnDisk(worktree: string): string[] {
  const out: string[] = [];
  walk(join(worktree, "features/steps"), "features/steps", out);
  return out;
}

/** Remove every file under features/steps/ that is not in `keep`, so an attempt starts from the pre-job state. */
export function removeStepFilesExcept(worktree: string, keep: ReadonlySet<string>): void {
  for (const p of stepFilesOnDisk(worktree)) if (!keep.has(p)) rmSync(join(worktree, p), { force: true });
}

/** Every feature file and step-definition file under features/, relative to the worktree, sorted. */
export function checkFiles(worktree: string, language: Language): string[] {
  const all: string[] = [];
  walk(join(worktree, "features"), "features", all);
  const ext = extensionOf(language);
  return all
    .filter((p) => p.endsWith(".feature") || (p.startsWith("features/steps/") && p.endsWith(ext)))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function hashChecks(worktree: string, language: Language, at: string): FrozenChecks {
  return {
    at,
    files: checkFiles(worktree, language).map((path) => ({
      path,
      sha256: createHash("sha256").update(readFileSync(join(worktree, path))).digest("hex"),
    })),
  };
}

export function formatFailures(failures: GateFailure[], output: string, limit: number): string {
  const lines = failures.map((f) => `- ${f.kind}${f.file ? ` (${f.file})` : ""}: ${f.detail}`).join("\n");
  const text = output.trim() === "" ? lines : `${lines}\n\nRunner output:\n${output}`;
  return text.length <= limit ? text : `${text.slice(0, limit)}...`;
}

const clip = (s: string) => (s.length <= FILE_LIMIT ? s : `${s.slice(0, FILE_LIMIT)}\n...`);

/** True when the step text is matched by one of the library's step patterns. */
export function stepIsDefined(text: string, patterns: Iterable<string>): boolean {
  for (const p of patterns) if (patternRegex(p).test(text)) return true;
  return false;
}

/** M51e: true when a library entry matches the step text under the step's effective keyword (`step` and `any` entries match every keyword). */
export function stepIsDefinedAs(text: string, kind: StepKind, entries: readonly LibraryEntry[]): boolean {
  return entries.some((e) => (e.keyword === kind || e.keyword === "step" || e.keyword === "any") && patternRegex(e.pattern).test(text));
}

/** The one decision of whether an approved step counts as defined, shared by the marked list and the step outlines. */
function definedDecider(language: Language, worktree: string, preJob: ReadonlySet<string>): (s: PlainStep) => boolean {
  const patterns = [...readStepLibraryFiles(worktree, language, preJob).keys()];
  const entries = language === "python" ? readStepLibraryDefinitions(worktree, language, preJob) : [];
  return (s) => {
    // M51e (Python): the step's effective keyword decides, since behave matches only under the same keyword (records without it fall back to the text).
    const keyed = language === "python" && s.kind !== undefined;
    return keyed
      ? stepIsDefinedAs(s.text, s.kind!, entries) || !s.new
      : // The library decides; the `new` flag is only the fallback when no pattern matches.
        stepIsDefined(s.text, patterns) || !s.new;
  };
}

/** M63zzf (FR152 (1)-(3)): correct the skeletons of the new TypeScript steps in a reply against their outlines, deciding "defined" as the request and the marked list do. */
export function repairNewStepSkeletons<T extends StepFile>(job: Job, language: Language, worktree: string, preJob: ReadonlySet<string>, files: T[]): { files: T[]; repairs: OutlineRepair[] } {
  if (language !== "typescript") return { files, repairs: [] };
  return repairStepFileSkeletons(files, job.approved_scenarios?.plain_text.steps ?? [], definedDecider(language, worktree, preJob));
}

/** The approved steps as the writer is shown them: deduplicated lines, each defined by the library already or new. */
function markedSteps(job: Job, language: Language, worktree: string, preJob: ReadonlySet<string>): Array<{ line: string; defined: boolean; step: PlainStep; keyword: string }> {
  const steps = job.approved_scenarios?.plain_text.steps ?? [];
  const isDefined = definedDecider(language, worktree, preJob);
  const seen = new Set<string>();
  const marked: Array<{ line: string; defined: boolean; step: PlainStep; keyword: string }> = [];
  steps.forEach((s, index) => {
    const defined = isDefined(s);
    const keyed = language === "python" && s.kind !== undefined;
    // A new Python step shows its effective keyword, so the model knows which decorator to use (And/But carry none).
    // M63zze (FR151 (2)): so does a new TypeScript step (an And after a Then is listed as Then).
    const keyword = keyed && !defined ? s.kind!.charAt(0).toUpperCase() + s.kind!.slice(1) : language === "typescript" && !defined ? effectiveKeyword(steps, index) : s.keyword;
    const line = `${keyword} ${s.text}`;
    if (seen.has(line)) return;
    seen.add(line);
    marked.push({ line, defined, step: s, keyword });
  });
  return marked;
}

const TS_ANY_CALL = /\b(?:Given|When|Then|defineStep)\s*\(/g;
const PY_ANY_CALL = /^[ \t]*@(?:given|when|then|step)\b/gm;

/**
 * M51za: the NEW feature steps (those the writer is told are "[new]") that none of the written step files defines, and the
 * expressions they were compared against. Conservative: a definition the regex conversion does not model (a regex-literal or
 * computed first argument, cucumber optional text, a behave regex matcher) counts as matching every step, so the red gate
 * decides. M63zz (FR146): a TypeScript expression unmodelled only because of `/` is never a wildcard: if its literal reading
 * fits a line it is flagged as a copied slash (no match), otherwise it matches only what Cucumber's alternation reading
 * (`cucumber/cuke` = cucumber or cuke) covers, and matches nothing when that reading cannot be built. Feedback only: nothing
 * is written or escaped.
 */
export function unmatchedNewSteps(
  job: Job,
  language: Language,
  worktree: string,
  preJob: ReadonlySet<string>,
  writtenTexts: readonly string[]
): { unmatched: string[]; compared: string[]; literalSlash: string[]; droppedQuotes: string[]; outlines: string[] } {
  const defs: LibraryEntry[] = [];
  let wildcardAll = false;
  for (const text of writtenTexts) {
    const found = extractStepDefinitions(text, language);
    defs.push(...found);
    const raw = (text.match(language === "typescript" ? TS_ANY_CALL : PY_ANY_CALL) ?? []).length;
    if (raw > found.length || (language === "python" && /use_step_matcher/.test(text))) wildcardAll = true;
  }
  const compared = defs.map((d) => (language === "python" ? `@${d.keyword}: ${d.pattern}` : `${d.keyword.charAt(0).toUpperCase()}${d.keyword.slice(1)}: ${d.pattern}`));
  if (wildcardAll) return { unmatched: [], compared, literalSlash: [], droppedQuotes: [], outlines: [] };
  const unmatched: string[] = [];
  const literalSlash: string[] = [];
  const droppedQuotes: string[] = [];
  const outlines: string[] = [];
  for (const m of markedSteps(job, language, worktree, preJob)) {
    if (m.defined) continue;
    // An outline placeholder is only replaced by an example value when the scenario runs.
    if (/<[^<>\s][^<>]*>/.test(m.step.text)) continue;
    const kind = language === "python" ? m.step.kind : undefined;
    let slashCopied = false;
    const matched = defs.some((d) => {
      if (!(kind === undefined || d.keyword === kind || d.keyword === "step" || d.keyword === "any")) return false;
      if (!patternUnmodelled(d.pattern, language)) return patternRegex(d.pattern).test(m.step.text);
      // M63zr (FR140 (1)): read a slash-only expression's `/` literally; if that reading fits the line, the slash was copied
      // from it and Cucumber's "or" cannot match it (neither side holds a slash). M63zz (FR146): otherwise such an expression
      // matches the line only through Cucumber's alternation reading (never unconditionally); if that cannot be built it does
      // not match. Every other unmodelled expression is treated as today (counts as matching).
      if (slashOnlyUnmodelled(d.pattern, language)) {
        if (patternRegex(d.pattern).test(m.step.text)) {
          slashCopied = true;
          return false;
        }
        return alternationRegex(d.pattern)?.test(m.step.text) ?? false;
      }
      return true;
    });
    if (matched) continue;
    const effective = language === "python" && m.step.kind && m.step.keyword !== m.line.split(" ")[0] ? m.line.split(" ")[0] : null;
    const reported = effective ? `${m.step.keyword} ${m.step.text} (a ${effective} step)` : m.line;
    unmatched.push(reported);
    // M63zze (FR151 (4)): the outline's first line for the unmatched TypeScript step, once.
    if (language === "typescript") {
      const outline = stepOutline(m.keyword as "Given" | "When" | "Then", m.step.text).line;
      if (!outlines.includes(outline)) outlines.push(outline);
    }
    if (slashCopied) literalSlash.push(reported);
    // M63zzc (FR149 (3)): the line fits a written (modelled) expression once its double quotes are removed: the quotes were dropped.
    if (m.step.text.includes('"')) {
      const bare = m.step.text.replace(/"/g, "");
      const dropped = defs.some(
        (d) =>
          (kind === undefined || d.keyword === kind || d.keyword === "step" || d.keyword === "any") &&
          !patternUnmodelled(d.pattern, language) &&
          patternRegex(d.pattern).test(bare)
      );
      if (dropped) droppedQuotes.push(reported);
    }
  }
  return { unmatched, compared, literalSlash, droppedQuotes, outlines };
}

/**
 * M63zz (FR146): Cucumber's alternation reading of a slash-only expression as a whole-line regex, or null when it cannot be
 * built (an empty alternative, an alternative holding a brace). In a whitespace-separated token holding `/`, the `/` separates
 * alternatives, each matched as literal text; other tokens convert as patternRegex does.
 */
function alternationRegex(pattern: string): RegExp | null {
  try {
    const tokens = pattern.match(/(?:\{[^{}]*\}|\S)+|\s+/g) ?? [];
    const body = tokens
      .map((token) => {
        if (!token.includes("/")) {
          if (/^\s+$/.test(token)) return token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return patternRegex(token).source.slice(1, -1);
        }
        const alternatives = token.split("/");
        if (alternatives.some((a) => a === "" || /[{}]/.test(a))) throw new Error("alternation cannot be built");
        return `(?:${alternatives.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`;
      })
      .join("");
    return new RegExp(`^${body}$`);
  } catch {
    return null;
  }
}

/** M63zr: a TypeScript expression patternUnmodelled skips only because of `/` (no `\`, `(` or `)`, braces balanced). */
function slashOnlyUnmodelled(pattern: string, language: Language): boolean {
  return language === "typescript" && pattern.includes("/") && !patternUnmodelled(pattern.replace(/\//g, " "), language);
}

/** M63zz (FR146 (4)): whether any written step definition (TypeScript only) holds a slash-only expression. */
export function writtenSlashOnly(texts: readonly string[], language: Language): boolean {
  return texts.some((t) => extractStepDefinitions(t, language).some((d) => slashOnlyUnmodelled(d.pattern, language)));
}

/** M63zr (FR140 (2)): added to the "Unmatched feature steps" message when a line is unmatched because a slash was copied literally. */
export const LITERAL_SLASH_HINT =
  "In a step expression / means 'or' and ( ) mark optional text. For quoted text such as \"src/main.tsx\", write {string} and take it as a string parameter, or write the slash as \\/.";

/** M63zzc (FR149 (1)): the request rule for a double-quoted value in a feature step. */
export const QUOTED_VALUE_HINT =
  'Each double-quoted value in a feature step, such as "@vitejs/plugin-react" or "/src/main.tsx", must be written as {string} in the expression, with one string parameter per {string}. Never copy the quotes or the quoted text into the expression, and never remove them.';

const QUOTED_VALUE_EXAMPLE_TS =
  'TypeScript: for `Then index.html references "/src/main.tsx"`: `Then("index.html references {string}", (src: string) => ...)`';
const QUOTED_VALUE_EXAMPLE_PY =
  'Python (behave form): for `Then index.html references "/src/main.tsx"`: `@then(\'index.html references "{src}"\')` with `def step_impl(context, src: str)`.';

/** M63zze (FR151 (2)): introduces the app-written outlines of the new TypeScript step definitions. */
export const STEP_OUTLINES_INTRO =
  "Outlines of the new step definitions, written by the app. Copy each outline's first line unchanged (the keyword, the expression and the parameters), write only the body inside it, and end it with the closing line:";

function quotedValueRule(language: Language): string {
  return `${QUOTED_VALUE_HINT}\n${language === "python" ? QUOTED_VALUE_EXAMPLE_PY : QUOTED_VALUE_EXAMPLE_TS}`;
}

/** M63zzc (FR149 (3)): added to the "Unmatched feature steps" message when a line fits once its quotes are removed. */
export const DROPPED_QUOTES_HINT = "Your expression dropped the quotes; write {string} for each quoted value.";

/** M63zzc (FR149 (3)): the whole step-matching feedback, as jobs.ts sends it back to the model. */
export function unmatchedStepsReason(match: { unmatched: string[]; compared: string[]; literalSlash: string[]; droppedQuotes: string[]; outlines?: string[] }): string {
  return (
    "Your step definitions were not run: these new feature steps are matched by none of the step definitions you wrote. " +
    "A step is matched only when its feature text fits the definition's expression exactly (quotes included; under Python also the same keyword, or @step).\n" +
    `Unmatched feature steps:\n${match.unmatched.map((u) => `- ${u}`).join("\n")}\n` +
    `Step expressions they were compared against:\n${match.compared.length > 0 ? match.compared.map((c) => `- ${c}`).join("\n") : "- (none)"}\n` +
    ((match.outlines ?? []).length > 0
      ? `Outline lines for the unmatched steps (copy each unchanged and write only the body):\n${match.outlines!.map((o) => `- ${o}`).join("\n")}\n`
      : "") +
    (match.literalSlash.length > 0 ? `${LITERAL_SLASH_HINT}\n` : "") +
    (match.droppedQuotes.length > 0 ? `${DROPPED_QUOTES_HINT}\n` : "") +
    "Write an expression that matches each unmatched feature line exactly. The feature cannot change."
  );
}

const CHECK_FILE_EXT = "(?:tsx?|jsx?|mjs|cjs|py)";

/** M63zzc (FR149 (2)): every (file, line) a lint/typecheck output names: path:line:col, path(line,col), and eslint's stylish blocks. */
function namedLines(output: string): Array<{ file: string; line: number }> {
  const found: Array<{ file: string; line: number }> = [];
  let header: string | null = null;
  for (const raw of output.split("\n")) {
    const stylish = header ? raw.match(/^\s+(\d+):\d+\s/) : null;
    if (stylish && /^\s/.test(raw)) {
      found.push({ file: header!, line: Number(stylish[1]) });
      continue;
    }
    const head = raw.match(new RegExp(`^(\\S.*\\.${CHECK_FILE_EXT})\\s*$`));
    header = head ? head[1] : /^\s*$/.test(raw) ? header : /^\s/.test(raw) ? header : null;
    for (const m of raw.matchAll(new RegExp(`([^\\s:()'"]+\\.${CHECK_FILE_EXT}):(\\d+)(?::\\d+)?`, "g"))) found.push({ file: m[1], line: Number(m[2]) });
    for (const m of raw.matchAll(new RegExp(`([^\\s()'"]+\\.${CHECK_FILE_EXT})\\((\\d+),\\d+\\)`, "g"))) found.push({ file: m[1], line: Number(m[2]) });
  }
  return found;
}

/**
 * M63zzc (FR149 (2)): the quoted-value hint (rule and example) when a lint/typecheck output names a line of a written step file
 * that is a step-definition call whose sentence holds a double-quoted value taken from an approved step; otherwise null.
 */
export function quotedValueCheckHint(
  output: string,
  files: ReadonlyArray<{ path: string; text: string }>,
  approvedStepTexts: readonly string[],
  language: Language
): string | null {
  const callLine = language === "python" ? /^[ \t]*@(?:given|when|then|step)\b/ : /\b(?:Given|When|Then|defineStep)\s*\(/;
  const approvedQuoted = new Set(approvedStepTexts.flatMap((t) => (t.match(/"[^"]+"/g) ?? [])));
  if (approvedQuoted.size === 0) return null;
  for (const { file, line } of namedLines(output)) {
    const f = files.find((x) => file.endsWith(x.path) || x.path.endsWith(file));
    const text = f?.text.split("\n")[line - 1];
    if (text === undefined || !callLine.test(text)) continue;
    const sentence = text.replace(/\\"/g, '"');
    // Substring test: unescaped quotes inside the string literal break any pairing of the quote marks.
    if ([...approvedQuoted].some((q) => sentence.includes(q))) return quotedValueRule(language);
  }
  return null;
}

/** M63zzc (FR149 (2)): the feedback for a failed lint/typecheck, as jobs.ts sends it back to the model (hint before the raw output). */
export function stepFileChecksReason(
  check: string,
  output: string,
  files: ReadonlyArray<{ path: string; text: string }>,
  approvedStepTexts: readonly string[],
  language: Language
): string {
  const hint = quotedValueCheckHint(output, files, approvedStepTexts, language);
  return `The step definitions failed the project's ${check} after the automatic fixes.\n${hint ? `${hint}\n` : ""}${output}`;
}

const NOT_WRITTEN_YET =
  "The code these new steps exercise does not exist yet, or does not yet have the new behaviour: it is written later, " +
  "after these checks are frozen. Your step definitions must still pass the typecheck. Every new scenario (one with no " +
  "@keeps_working tag) must fail on a Then assertion - not when the step file is loaded, and not in a Given or When step " +
  "(an error there is rejected, and so is a Then step that fails with an error that is not an assertion). A scenario " +
  "tagged @keeps_working describes behaviour the project already has: it must PASS now, every step of it, so its step " +
  "definitions must use the existing code as it is today.";

// M51c: how a step definition reaches not-yet-written code so the strict typecheck passes and a Then assertion fails.
const PYTHON_EXAMPLE = `import importlib
from typing import Any

from behave import then, when  # pyright: ignore[reportUnknownVariableType]


@when("I say farewell to them")
def step_farewell(context: Any) -> None:
    name = context.name  # read what this scenario's own Given steps set, outside the try
    try:
        farewell = getattr(importlib.import_module("kit.farewell"), "farewell")
        context.result = farewell(name)
    except Exception as error:  # only the new code's error is kept for the Then step
        context.result = error


@then('the farewell is "{expected}"')
def step_check(context: Any, expected: str) -> None:
    assert context.result == expected, f"expected {expected!r}, got {context.result!r}"
`;

const TYPESCRIPT_EXAMPLE = `import assert from "node:assert/strict";
import { Before, Then, When } from "@cucumber/cucumber";

let result: unknown;

Before(() => {
  result = undefined; // every scenario starts with nothing kept
});

When("I say farewell to {string}", async (name: string) => {
  const modulePath: string = "../../src/farewell.ts";
  try {
    const mod = await import(modulePath);
    result = mod.farewell(name);
  } catch (error) {
    result = error; // only the new code's error is kept for the Then step
  }
});

Then("the farewell is {string}", (expected: string) => {
  assert.equal(result, expected);
});
`;

// M63zw (FR143 (1), (2)): how a When step runs a project command so the strict typecheck passes, and the Then asserts on what was kept.
export const TYPESCRIPT_COMMAND_EXAMPLE = `import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { Before, Then, When } from "@cucumber/cucumber";

let kept: { exitCode: number; stdout: string; stderr: string } | undefined;

Before(() => {
  kept = undefined; // every scenario starts with nothing kept
});

When("I run the build", () => {
  const r = spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" });
  kept = { exitCode: r.status ?? -1, stdout: r.stdout, stderr: r.stderr }; // run once, keep all of it
});

Then("the build succeeds", () => {
  assert.ok(kept, "the When step did not run the command");
  assert.equal(kept.exitCode, 0, kept.stderr);
});
`;

export const PYTHON_COMMAND_EXAMPLE = `import subprocess
from typing import Any

from behave import then, when  # pyright: ignore[reportUnknownVariableType]


@when("I run the tests")
def step_run_tests(context: Any) -> None:
    r = subprocess.run(["uv", "run", "pytest"], capture_output=True, text=True, check=False)
    context.exit_code = r.returncode  # run once, keep the return code and the output
    context.output = r.stdout + r.stderr


@then("the tests pass")
def step_tests_pass(context: Any) -> None:
    assert context.exit_code == 0, context.output
`;

/** M63zw (FR143 (3)): in both languages' requests. */
export const GIVEN_NO_SOURCE_FILES =
  "Given steps must not create or write the project's source files (for example src/... or index.html): that code is " +
  "written later, and a Given that writes it stops the scenario from failing on a Then.";

function notWrittenYet(language: Language): string {
  const how =
    language === "python"
      ? "The typecheck is pyright in strict mode (uv run pyright). It fails on an import of a module that does not exist " +
        "yet, on a call that does not match a function's current signature, and on an unused import (import only the " +
        "names your file uses: leave out of the behave import line any of given/when/then that your file does not use). " +
        "So do not import the new code at the top of the file. In the When step, look it up at run time with " +
        "importlib.import_module and getattr, call it inside try/except Exception, and keep the result (or the error) on " +
        "context; the Then step only asserts on what was kept. Each When reads only what its own scenario set (its own Given " +
        "steps), read outside the try, never a value left over from an earlier scenario. Only the lookup of the new code and the call to it go " +
        "inside the try: an error from the step file itself (such as a missing context attribute) must not be caught and kept for the Then. Example for a new function farewell in src/kit/farewell.py " +
        "(use your job's own module, function and steps):\n```python\n" +
        PYTHON_EXAMPLE +
        "```\n\n" +
        "If a When step runs a project command (such as uv run pytest) rather than calling new code, import subprocess at " +
        "the top, run the command once in the When step with subprocess.run([...], capture_output=True, text=True, " +
        "check=False), keep its return code and output on context, and let the Then step assert on what was kept. " +
        "Example (use your job's own command and steps):\n```python\n" +
        PYTHON_COMMAND_EXAMPLE +
        "```"
      : "The typecheck is tsc in strict mode (bun run typecheck). It fails on a static import of a file or an export that " +
        "does not exist yet, and on a call that does not match a function's current signature. So do not import the new " +
        "code at the top of the file. In the When step, load it with a dynamic import of a path held in a string variable " +
        "(await import(modulePath), which the typecheck does not resolve), call it inside try/catch, and keep the result " +
        "(or the error) in a variable; the Then step only asserts on what was kept. Reset that variable before each scenario " +
        "(a Before hook), so each When reads only what its own scenario set (its own Given steps), never a value left over from an earlier " +
        "scenario. Only the import of the new code and the call to it go inside the try: an error from the step file itself must not be " +
        "caught and kept for the Then. Example for a new function farewell in " +
        "src/farewell.ts (use your job's own module, function and steps):\n```typescript\n" +
        TYPESCRIPT_EXAMPLE +
        "```\n\n" +
        "If a When step runs a project command (such as bun run build or bun run typecheck) rather than calling new code, " +
        'import spawnSync at the top with import { spawnSync } from "node:child_process" (it is typed), run the command once ' +
        'in the When step with spawnSync and encoding "utf8", keep its exit code and output in a variable reset in the Before ' +
        "hook, and let the Then step assert on what was kept. Never use require(...): strict tsc treats what it returns as " +
        "untyped, so its callback parameters fail the typecheck. Give every callback parameter a type. Example (use your " +
        "job's own command and steps):\n```typescript\n" +
        TYPESCRIPT_COMMAND_EXAMPLE +
        "```";
  return `${NOT_WRITTEN_YET} ${GIVEN_NO_SOURCE_FILES}\n\n${how}`;
}

export function stepDefinitionsRequest(
  job: Job,
  language: Language,
  worktree: string,
  featurePath: string,
  previous: string | null,
  config: { model: string; numCtx: number } = { model: JOB_MODEL, numCtx: JOB_NUM_CTX },
  preJob: ReadonlySet<string> = new Set(stepFilesOnDisk(worktree)),
  /** The model's earlier reply, verbatim: with `previous`, it goes back as an assistant message followed by the reason. */
  previousReply: string | null = null
): OllamaChatRequest {
  const marked = markedSteps(job, language, worktree, preJob).map((m) => `- ${m.defined ? "[already defined - do not define again]" : "[new]"} ${m.line}`);
  const patternFile = [...preJob].filter((p) => p.endsWith(extensionOf(language))).sort()[0];
  const parts = [
    `Language: ${language}\n\nThe approved feature (${featurePath}):\n${job.approved_scenarios?.feature ?? ""}`,
    `The approved steps, each marked new (needs a definition) or already defined in the project's step library:\n${marked.join("\n") || "(none)"}`,
  ];
  // M63zzc (FR149 (1)): the same on every attempt (it depends only on the approved steps), so the first user message never changes.
  if ((job.approved_scenarios?.plain_text.steps ?? []).some((s) => /"[^"]*"/.test(s.text))) parts.push(quotedValueRule(language));
  // M63zze (FR151 (2)): likewise the same on every attempt (approved steps and the pre-job library only).
  if (language === "typescript") {
    const isDefined = definedDecider(language, worktree, preJob);
    const outlines = stepOutlines(job.approved_scenarios?.plain_text.steps ?? [], (s) => isDefined(s));
    if (outlines.length > 0) parts.push(`${STEP_OUTLINES_INTRO}\n${outlines.map((o) => o.outline).join("\n\n")}`);
  }
  if (patternFile) {
    const text = readFileSync(join(worktree, patternFile), "utf8");
    const imports = text.split("\n").filter((l) => /^(import|from)\s/.test(l));
    const framework = imports.filter((l) => /cucumber|behave/.test(l));
    parts.push(
      `Pattern to follow (an existing step file of this project; import from the same module with the same names and case as its import line, keeping only the names your file uses, and write step functions the same way; do not change this file):\n--- ${patternFile}\n${clip(text)}`,
      (framework.length > 0 ? framework : imports).map((l) => `Take your import from this line, keeping only the names your file uses (the strict typecheck rejects an unused import): ${l}`).join("\n") || "(the pattern file has no import line)"
    );
  }
  parts.push(notWrittenYet(language));
  const retry = previous ? `Your previous attempt was rejected. What went wrong:\n${previous}\n\nFix it and answer again.` : null;
  // Without an earlier reply to show (none was received), the reason stays in the single user message as before.
  if (retry && previousReply === null) parts.push(retry);
  return {
    model: config.model,
    messages: [
      {
        role: "system",
        content:
          "You write step definitions for a behaviour-driven coding job. Write definitions for the NEW steps only, in NEW files " +
          "under features/steps/ (never change existing files, never write outside features/steps/). Every Then step must " +
          "assert something about the result. " +
          // M63zzb / FR148: a Then step that checks markup must not reject a correct result (see reason (5) in jobs.ts).
          "A Then step that checks file text or markup must accept every ordinary way of writing what the step's words say: any attribute order, and for a label associated with an input both a label wrapping the input and a label whose for matches the input's id; never demand a layout the step's words do not name. For markup prefer tag and attribute lookups over one long regex. " +
          "The new behaviour is not implemented yet, so every new scenario must fail on an " +
          "assertion for now; a scenario tagged @keeps_working describes behaviour that already exists and must pass now. Import the decorators/functions from the same module with the same names and case as the pattern file, leaving out any your file does not use. " +
          'Reply with JSON only: {"files":[{"path":"...","content":"..."}]}. ' +
          "If a library step the scenarios use cannot work with your new code (for example a library Then reads state a new When cannot set), you may instead reply with " +
          '{"replace_library_step":{"step":"<the step sentence as written in the scenarios>","reason":"<plain words>","code":"<the complete new definition code for that step>"}} to ask the owner to replace it; ' +
          "at most 2 such requests per job; otherwise do not redefine library steps.",
      },
      { role: "user", content: parts.join("\n\n") },
      ...(retry && previousReply !== null ? [{ role: "assistant" as const, content: previousReply }, { role: "user" as const, content: retry }] : []),
    ],
    format: STEP_DEFINITIONS_SCHEMA,
    options: { num_ctx: config.numCtx },
    think: false,
  };
}
