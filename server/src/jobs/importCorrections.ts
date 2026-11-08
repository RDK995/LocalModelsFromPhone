export type ImportCorrectionKind = "assert_default_import" | "cucumber_import_added";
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

export function correctStepFileImports<T extends { path: string; content: string }>(
  files: ReadonlyArray<T>,
): { files: T[]; corrections: ImportCorrection[] } {
  const corrections: ImportCorrection[] = [];
  const out = files.map((file) => {
    if (!file.path.endsWith(".ts")) return file;
    const withAssert = fixAssertImport(file.path, file.content, corrections);
    const content = fixCucumberImport(file.path, withAssert, corrections);
    return content === file.content ? file : { ...file, content };
  });
  return { files: out, corrections };
}

// ---------------------------------------------------------------- M63zzi (FR155 part 3): world values nothing sets

export type WorldValueCorrection = { file: string; kind: "world_value_to_cwd"; detail: string };

const PARAM_PATH = /this\s*\.\s*parameters\s*(?:\?\.|\.)\s*paths\s*(?:\?\.\s*)?\[\s*0\s*\]/g;
const PROJECT_ROOT = /this\s*\.\s*projectRoot(?![\w$])/g;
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
 * Correction: `this.projectRoot` and `this.parameters?.paths?.[0]` read in a TypeScript step file that nothing among the project's
 * step files (`existing`) or these files sets become `process.cwd()`. One record per corrected file and expression. A file with
 * nothing to correct is returned as the same object; Python files are left alone.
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
    const swap = (re: RegExp, label: string, unset: boolean) => {
      if (!unset) return;
      const code = maskCode(content);
      const hits = [...code.matchAll(re)];
      if (!hits.length) return;
      let next = "";
      let at = 0;
      for (const m of hits) {
        next += content.slice(at, m.index) + "process.cwd()";
        at = m.index! + m[0].length;
      }
      content = next + content.slice(at);
      corrections.push({ file: file.path, kind: "world_value_to_cwd", detail: `${label} is never set, so it is now process.cwd()` });
    };
    swap(PROJECT_ROOT, "this.projectRoot", !set.has("projectRoot"));
    swap(PARAM_PATH, "this.parameters?.paths?.[0]", !set.has("parameters") && !set.has("parameters.paths") && !set.has("paths"));
    return content === file.content ? file : { ...file, content };
  });
  return { files: out, corrections };
}
