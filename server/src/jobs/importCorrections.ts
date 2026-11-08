export type ImportCorrectionKind = "assert_default_import" | "cucumber_import_added" | "regex_escape_doubled";
export type ImportCorrection = { file: string; kind: ImportCorrectionKind; detail: string };

const NAMED_ASSERT = /import\s*\{([^}]*)\}\s*from\s*(["'])node:assert(?:\/strict)?\2;?/g;
const DEFAULT_ASSERT = /\bimport\s+assert\s*(?:,\s*\{[^}]*\}\s*)?from\s*["']node:assert/;
const CUKE_IMPORT = /import\s*\{([^}]*)\}\s*from\s*(["'])@cucumber\/cucumber\2/;
const CUKE_IMPORTS = /import\s*\{([^}]*)\}\s*from\s*(["'])@cucumber\/cucumber\2/g;
const CUKE_CALLS = /(?<![A-Za-z0-9_$.])(Given|When|Then|Before|After)\s*\(/g;
const CUKE_ORDER = ["Given", "When", "Then", "Before", "After"];

/** Copy of the source with string literal contents and comments blanked out (newlines kept), so offsets still line up. */
function maskCode(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    let end = -1;
    if (c === '"' || c === "'" || c === "`") {
      end = literalEnd(src, i);
    } else if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      end = nl < 0 ? src.length : nl;
    } else if (c === "/" && src[i + 1] === "*") {
      const close = src.indexOf("*/", i + 2);
      end = close < 0 ? src.length : close + 2;
    }
    if (end > i) {
      out += src.slice(i, end).replace(/[^\n]/g, " ");
      i = end;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** End index (exclusive) of the string literal opening at `start`, or -1 when it never closes. */
function literalEnd(src: string, start: number): number {
  const quote = src[start];
  for (let i = start + 1; i < src.length; i++) {
    if (src[i] === "\\") i++;
    else if (src[i] === quote) return i + 1;
    else if (src[i] === "\n" && quote !== "`") return -1;
  }
  return -1;
}

function splitNames(list: string): string[] {
  return list
    .split(",")
    .map((n) => n.trim())
    .filter((n) => n);
}

/** Correction 1: `import { assert } from "node:assert..."` becomes the default import. Only the first such line is changed. */
function fixAssertImport(path: string, src: string, corrections: ImportCorrection[]): string {
  if (DEFAULT_ASSERT.test(src)) return src;
  for (const m of src.matchAll(NAMED_ASSERT)) {
    const names = splitNames(m[1]);
    if (!names.includes("assert")) continue;
    const others = names.filter((n) => n !== "assert");
    const lines = ['import assert from "node:assert/strict";'];
    if (others.length) lines.push(`import { ${others.join(", ")} } from "node:assert/strict";`);
    corrections.push({ file: path, kind: "assert_default_import", detail: "import { assert } from node:assert is now the default import" });
    return src.slice(0, m.index) + lines.join("\n") + src.slice(m.index + m[0].length);
  }
  return src;
}

/** Correction 2: adds Given/When/Then/Before/After that the file calls but does not import from @cucumber/cucumber. */
function fixCucumberImport(path: string, src: string, corrections: ImportCorrection[]): string {
  const called = new Set([...maskCode(src).matchAll(CUKE_CALLS)].map((m) => m[1]));
  const imported = new Set<string>();
  for (const m of src.matchAll(CUKE_IMPORTS)) {
    for (const entry of splitNames(m[1])) imported.add(entry.includes(" as ") ? entry.slice(entry.indexOf(" as ") + 4).trim() : entry);
  }
  const missing = CUKE_ORDER.filter((n) => called.has(n) && !imported.has(n));
  if (!missing.length) return src;

  const first = CUKE_IMPORT.exec(src);
  if (!first) {
    corrections.push({ file: path, kind: "cucumber_import_added", detail: `added an @cucumber/cucumber import of ${missing.join(", ")}` });
    return `import { ${missing.join(", ")} } from "@cucumber/cucumber";\n${src}`;
  }
  const inner = first[1];
  const lead = /^\s*/.exec(inner)?.[0] ?? "";
  const trail = /\s*$/.exec(inner)?.[0] ?? "";
  const core = inner.trim().replace(/,\s*$/, "");
  const names = core ? `${core}, ${missing.join(", ")}` : missing.join(", ");
  const innerStart = first.index + first[0].indexOf("{") + 1;
  corrections.push({ file: path, kind: "cucumber_import_added", detail: `added ${missing.join(", ")} to the @cucumber/cucumber import` });
  return src.slice(0, innerStart) + lead + names + trail + src.slice(innerStart + inner.length);
}

const NEW_REGEXP = /new\s+RegExp\s*\(/g;
const LOST_ESCAPES = new Set("sSdDwWbB./()[]{}+*?|^-");

/** End (exclusive) of the quote or template literal opening at `start`, skipping `${...}` substitutions; -1 when it never closes. */
function quotedEnd(src: string, start: number): number {
  const quote = src[start];
  for (let i = start + 1; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") i++;
    else if (c === quote) return i + 1;
    else if (quote === "`" && c === "$" && src[i + 1] === "{") {
      const end = substitutionEnd(src, i);
      if (end < 0) return -1;
      i = end - 1;
    }
  }
  return -1;
}

/** End (exclusive, after the closing `}`) of the `${...}` substitution at `start`, skipping nested literals and comments; -1 when it never closes. */
function substitutionEnd(src: string, start: number): number {
  let depth = 1;
  for (let i = start + 2; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const end = quotedEnd(src, i);
      if (end < 0) return -1;
      i = end - 1;
    } else if (c === "/" && (src[i + 1] === "/" || src[i + 1] === "*")) {
      i = skipComment(src, i) - 1;
    } else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  return -1;
}

/** End (exclusive) of the `//` or `/* *\/` comment at `start`. */
function skipComment(src: string, start: number): number {
  if (src[start + 1] === "/") {
    const nl = src.indexOf("\n", start);
    return nl < 0 ? src.length : nl;
  }
  const close = src.indexOf("*/", start + 2);
  return close < 0 ? src.length : close + 2;
}

/** Correction 3: a lost regex escape (`\s`, `\d`, ...) in the first-argument literal of `new RegExp(` is doubled. */
function fixRegexEscapes(path: string, src: string, corrections: ImportCorrection[]): string {
  if (!src.includes("RegExp")) return src;
  const code = maskCode(src);
  let out = "";
  let pos = 0;
  for (const m of code.matchAll(NEW_REGEXP)) {
    let start = m.index! + m[0].length;
    for (;;) {
      if (/\s/.test(src[start] ?? "")) start++;
      else if (src[start] === "/" && (src[start + 1] === "/" || src[start + 1] === "*")) start = skipComment(src, start);
      else break;
    }
    if (start < pos || !/["'`]/.test(src[start] ?? "")) continue;
    const end = quotedEnd(src, start);
    if (end < 0) continue;
    const quote = src[start];
    let lit = "";
    let count = 0;
    for (let i = start; i < end; i++) {
      const c = src[i];
      if (c === "\\") {
        const n = src[i + 1];
        if (LOST_ESCAPES.has(n)) {
          lit += "\\\\" + n;
          count++;
        } else lit += c + n;
        i++;
      } else if (quote === "`" && c === "$" && src[i + 1] === "{") {
        const j = substitutionEnd(src, i);
        lit += src.slice(i, j);
        i = j - 1;
      } else lit += c;
    }
    if (!count) continue;
    corrections.push({ file: path, kind: "regex_escape_doubled", detail: `new RegExp(${src.slice(start, end).slice(0, 60)}) lost ${count} regex escape(s); now doubled` });
    out += src.slice(pos, start) + lit;
    pos = end;
  }
  return pos ? out + src.slice(pos) : src;
}

export function correctStepFileImports<T extends { path: string; content: string }>(
  files: ReadonlyArray<T>,
): { files: T[]; corrections: ImportCorrection[] } {
  const corrections: ImportCorrection[] = [];
  const out = files.map((file) => {
    if (!file.path.endsWith(".ts")) return file;
    const withAssert = fixAssertImport(file.path, file.content, corrections);
    const withCucumber = fixCucumberImport(file.path, withAssert, corrections);
    const content = fixRegexEscapes(file.path, withCucumber, corrections);
    return content === file.content ? file : { ...file, content };
  });
  return { files: out, corrections };
}

// ---------------------------------------------------------------- M63zzi (FR155 part 3): world values nothing sets

export type WorldValueCorrection = { file: string; kind: "world_value_to_cwd"; detail: string };

const PARAM_PATH = /this\s*\.\s*parameters\s*(?:\?\.|\.)\s*paths\s*(?:\?\.\s*)?\[\s*0\s*\]/g;
const WORLD_READ = /(?<![\w$.])this\s*\.\s*([A-Za-z_$][\w$]*)/g;
const FOLDER_NAME = /(?:Dir|Root|Path|Cwd|Folder|Directory)$/i;
const ASSIGN_AFTER = /^\s*(?:=(?![=>])|(?:\+|-|\*|\/|\||&|\?\?|\|\||&&)=)/;

/** The `this.<name>` properties some code among the files assigns, plus class fields given an initial value (step, hook, world constructor or class body alike). */
export function worldValuesSet(texts: ReadonlyArray<string>): Set<string> {
  const set = new Set<string>();
  for (const text of texts) {
    const code = maskCode(text);
    for (const m of code.matchAll(/(?<![\w$.])this\s*\.\s*([A-Za-z_$][\w$]*)/g)) {
      if (ASSIGN_AFTER.test(code.slice(m.index! + m[0].length))) set.add(m[1]);
    }
    // `this.parameters.paths = ...` also sets what a paths read looks at.
    if (/this\s*\.\s*parameters\s*\.\s*paths\s*=(?![=>])/.test(code)) set.add("parameters.paths");
    for (const m of code.matchAll(/^[ \t]*(?:(?:public|private|protected|readonly|static)\s+)*([A-Za-z_$][\w$]*)\s*(?::[^=;\n]*)?=(?![=>])/gm)) set.add(m[1]);
  }
  return set;
}

/**
 * Correction: `this.<name>` read in a TypeScript step file, where `<name>` looks like a folder (ends in Dir, Root, Path, Cwd, Folder
 * or Directory, any case) and nothing among the project's step files (`existing`) or these files sets it, becomes `process.cwd()`;
 * so do `this.parameters?.paths?.[0]` reads that nothing sets. Method calls are left alone. One record per corrected file and name
 * (or expression). A file with nothing to correct is returned as the same object; Python files are left alone.
 */
export function correctStepFileWorldValues<T extends { path: string; content: string }>(
  files: ReadonlyArray<T>,
  existing: ReadonlyArray<{ path: string; content?: string; text?: string }> = [],
): { files: T[]; corrections: WorldValueCorrection[] } {
  const corrections: WorldValueCorrection[] = [];
  const set = worldValuesSet([...files.filter((f) => f.path.endsWith(".ts")).map((f) => f.content), ...existing.filter((f) => f.path.endsWith(".ts")).map((f) => f.content ?? f.text ?? "")]);
  const out = files.map((file) => {
    if (!file.path.endsWith(".ts")) return file;
    let content = file.content;
    const rewrite = (spans: ReadonlyArray<{ index: number; length: number }>) => {
      let next = "";
      let at = 0;
      for (const s of spans) {
        next += content.slice(at, s.index) + "process.cwd()";
        at = s.index + s.length;
      }
      content = next + content.slice(at);
    };
    // Folder-like `this.<name>` reads nothing sets, one record per name in order of first read.
    const code = maskCode(content);
    const spans: { index: number; length: number }[] = [];
    const names: string[] = [];
    for (const m of code.matchAll(WORLD_READ)) {
      const name = m[1];
      if (!FOLDER_NAME.test(name) || set.has(name)) continue;
      if (/^\s*\(/.test(code.slice(m.index! + m[0].length))) continue; // a method call, not a value
      spans.push({ index: m.index!, length: m[0].length });
      if (!names.includes(name)) names.push(name);
    }
    if (spans.length) {
      rewrite(spans);
      for (const name of names) corrections.push({ file: file.path, kind: "world_value_to_cwd", detail: `this.${name} is never set, so it is now process.cwd()` });
    }
    // `this.parameters?.paths?.[0]`, unset.
    if (!set.has("parameters") && !set.has("parameters.paths") && !set.has("paths")) {
      const paramSpans = [...maskCode(content).matchAll(PARAM_PATH)].map((m) => ({ index: m.index!, length: m[0].length }));
      if (paramSpans.length) {
        rewrite(paramSpans);
        corrections.push({ file: file.path, kind: "world_value_to_cwd", detail: "this.parameters?.paths?.[0] is never set, so it is now process.cwd()" });
      }
    }
    return content === file.content ? file : { ...file, content };
  });
  return { files: out, corrections };
}
