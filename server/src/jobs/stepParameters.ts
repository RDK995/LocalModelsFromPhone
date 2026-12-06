/**
 * M51zzd (FR67, "checks that cannot pass go back"): a TypeScript step definition whose function declares more parameters than
 * its Cucumber expression supplies can never pass - cucumber-js hands the extra parameter a callback. Pure and conservative,
 * like `unmatchedNewSteps`: anything this check cannot model is left alone. Python (behave) step files are not checked.
 */

import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { patternRegex, patternUnmodelled } from "./scenarios";

export type StepParameterProblem = { keyword: string; pattern: string; declared: number; supplied: number; file?: string };

// Same shape as scenarios.ts TS_STEP (not exported there), but the raw literal text is kept so escapes can be seen.
const TS_STEP_CALL = /\b(Given|When|Then)\s*\(\s*(["'`])((?:\\.|(?!\2)[^\\])*)\2/g;
const OPEN_FOR: Record<string, string> = { ")": "(", "]": "[", "}": "{", ">": "<" };
const LOW = "";
const HIGH = "";

const skipSpace = (s: string, i: number): number => {
  for (; i < s.length && /\s/.test(s[i]); i++);
  return i;
};

/** From the opener at `open`, the top-level comma-separated parts and the index of the closer; null when unbalanced. */
function readList(s: string, open: number, closer: string): { parts: string[]; end: number } | null {
  const stack: string[] = [];
  const parts: string[] = [];
  let start = open + 1;
  for (let i = open + 1; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < s.length && s[i] !== c; i++) if (s[i] === "\\") i++;
      continue;
    }
    if (c === "=" && s[i + 1] === ">") {
      i++;
      continue;
    }
    if (c === "(" || c === "[" || c === "{" || c === "<") stack.push(c);
    else if (c === ")" || c === "]" || c === "}" || c === ">") {
      if (stack.length === 0) {
        if (c !== closer) return null;
        parts.push(s.slice(start, i));
        return { parts, end: i };
      }
      if (stack[stack.length - 1] === OPEN_FOR[c]) stack.pop();
      else if (c !== ">") return null;
    } else if (c === "," && stack.length === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  return null;
}

/** The parameter count of the function written inline at `i`, or null when it is not a plain inline function or cannot be modelled. */
function declaredParameters(s: string, i: number): number | null {
  i = skipSpace(s, i);
  const async = /^async\b/.exec(s.slice(i));
  if (async) i = skipSpace(s, i + async[0].length);
  let list: string[] | null = null;
  const fn = /^function\b\s*\*?\s*(?:[A-Za-z_$][\w$]*)?\s*/.exec(s.slice(i));
  if (fn) {
    const open = i + fn[0].length;
    if (s[open] !== "(") return null;
    list = readList(s, open, ")")?.parts ?? null;
  } else if (s[i] === "(") {
    const read = readList(s, i, ")");
    if (!read) return null;
    const after = s.slice(skipSpace(s, read.end + 1)).slice(0, 2);
    if (after !== "=>" && after[0] !== ":") return null;
    list = read.parts;
  } else {
    const single = /^[A-Za-z_$][\w$]*\s*=>/.exec(s.slice(i));
    return single ? 1 : null;
  }
  if (list === null) return null;
  const params = list.map((p) => p.trim()).filter((p) => p !== "");
  if (params.some((p) => p.startsWith("..."))) return null;
  if (params.length > 0 && /^this\b(?!\s*=)/.test(params[0])) params.shift();
  return params.length;
}

/** The start of the inline function of a step call whose first argument ended at `i`: past an optional options object, or null. */
function functionStart(s: string, i: number): number | null {
  i = skipSpace(s, i);
  if (s[i] !== ",") return null;
  i = skipSpace(s, i + 1);
  if (s[i] === "{") {
    const options = readList(s, i, "}");
    if (!options) return null;
    i = skipSpace(s, options.end + 1);
    if (s[i] !== ",") return null;
    i = skipSpace(s, i + 1);
  }
  return i;
}

/** Whether a feature step line that fits `regex` is followed by a data table or a doc string. */
function takesExtraArgument(featureTexts: readonly string[], regex: RegExp): boolean {
  for (const text of featureTexts) {
    const lines = text.split(/\r?\n/).map((l) => l.trim());
    for (let n = 0; n < lines.length; n++) {
      const step = /^(?:Given|When|Then|And|But|\*)\s+(.*)$/.exec(lines[n]);
      if (!step || !regex.test(step[1].replace(/{/g, LOW).replace(/}/g, HIGH))) continue;
      let next = n + 1;
      for (; next < lines.length && lines[next] === ""; next++);
      const l = lines[next] ?? "";
      if (l.startsWith("|") || l.startsWith('"""') || l.startsWith("```")) return true;
    }
  }
  return false;
}

/**
 * The TypeScript step definitions among `stepTexts` whose function declares more parameters than the Cucumber expression
 * supplies. One extra parameter is allowed where a feature step the definition matches is followed by a data table or doc string.
 */
export function stepParameterProblems(stepTexts: readonly string[], language: "typescript" | "python", featureTexts: readonly string[], fileNames?: readonly string[]): StepParameterProblem[] {
  if (language !== "typescript") return [];
  const problems: StepParameterProblem[] = [];
  for (const [n, text] of stepTexts.entries()) {
    for (const m of text.matchAll(new RegExp(TS_STEP_CALL.source, "g"))) {
      const raw = m[3];
      // An escaped brace is literal text, not a placeholder: hide it from the placeholder count and from the matching.
      const pattern = raw.replace(/\\{/g, LOW).replace(/\\}/g, HIGH);
      if (/\\/.test(pattern) || patternUnmodelled(pattern, "typescript")) continue;
      const start = functionStart(text, m.index! + m[0].length);
      if (start === null) continue;
      const declared = declaredParameters(text, start);
      if (declared === null) continue;
      const supplied = (pattern.match(/\{[^{}]*\}/g) ?? []).length;
      if (declared <= supplied) continue;
      if (declared === supplied + 1 && takesExtraArgument(featureTexts, patternRegex(pattern))) continue;
      problems.push({ keyword: m[1], pattern: raw.replace(/\\{/g, "{").replace(/\\}/g, "}"), declared, supplied, ...(fileNames?.[n] !== undefined ? { file: fileNames[n] } : {}) });
    }
  }
  return problems;
}

/** The text of every `.feature` file under `dir`, for `stepParameterProblems`. Read-only. */
export function readFeatureTexts(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules") out.push(...readFeatureTexts(full));
    } else if (e.isFile() && e.name.endsWith(".feature")) out.push(readFileSync(full, "utf8"));
  }
  return out;
}

/** The reason sent back to the model for the refused definitions. */
export function stepParameterReason(problems: readonly StepParameterProblem[]): string {
  const plural = (n: number) => `${n} parameter${n === 1 ? "" : "s"}`;
  return (
    "Your step definitions were not run: these step definitions declare more parameters than their Cucumber expression supplies, " +
    "so the extra parameter would be a callback and the step could never pass.\n" +
    problems.map((p) => `- ${p.file ? `in ${p.file}: ` : ""}${p.keyword}("${p.pattern}"): its function declares ${plural(p.declared)} but its Cucumber expression supplies ${p.supplied}`).join("\n") +
    "\nGive each function one parameter per placeholder in its expression ({string}, {int}, {float}, {word}, {}) and none when the expression has no placeholder; " +
    "a step followed by a data table or doc string takes one more. Write the expected value inside the step definition. The feature cannot change."
  );
}
