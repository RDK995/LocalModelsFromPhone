import { patternRegex, type PlainStep } from "./scenarios";
import { effectiveKeyword, stepOutline, type OutlineKeyword, type StepOutline } from "./stepOutlines";

export type OutlineRepairKind = "and_but_keyword" | "copied_quotes" | "dropped_quotes" | "unescaped" | "parameters";
export type OutlineRepair = { file: string; step: string; kind: OutlineRepairKind };

type NewStep = { text: string; outline: StepOutline };
type Call = { name: string; nameStart: number; nameEnd: number; litStart: number; litEnd: number; value: string; after: number };
type Edit = { start: number; end: number; text: string };

const PLACEHOLDER = /<[^<>\s][^<>]*>/;
const CALL_NAMES = new Set(["And", "But", "Given", "When", "Then"]);
const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", "0": "\0" };
const IDENT = /[A-Za-z0-9_$]/;

function newSteps(steps: readonly PlainStep[], defined: (step: PlainStep, index: number) => boolean): NewStep[] {
  const result: NewStep[] = [];
  steps.forEach((step, index) => {
    if (defined(step, index) || PLACEHOLDER.test(step.text)) return;
    result.push({ text: step.text, outline: stepOutline(effectiveKeyword(steps, index), step.text) });
  });
  return result;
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

function decodeLiteral(raw: string): string | undefined {
  const quote = raw[0];
  const body = raw.slice(1, -1);
  if (quote === "`" && body.includes("${")) return undefined;
  return body.replace(/\\(.)/gs, (_m, c: string) => ESCAPES[c] ?? c);
}

/** Every Given/When/Then/And/But call in the source whose first argument is a plain string literal. */
function findCalls(src: string): Call[] {
  const calls: Call[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const end = literalEnd(src, i);
      i = end < 0 ? i + 1 : end;
    } else if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl < 0 ? src.length : nl;
    } else if (c === "/" && src[i + 1] === "*") {
      const close = src.indexOf("*/", i + 2);
      i = close < 0 ? src.length : close + 2;
    } else if (IDENT.test(c) && (i === 0 || (!IDENT.test(src[i - 1]) && src[i - 1] !== "."))) {
      let j = i;
      while (j < src.length && IDENT.test(src[j])) j++;
      const name = src.slice(i, j);
      const open = /^\s*\(\s*/.exec(src.slice(j));
      if (CALL_NAMES.has(name) && open) {
        const litStart = j + open[0].length;
        if (/["'`]/.test(src[litStart] ?? "")) {
          const litEnd = literalEnd(src, litStart);
          const value = litEnd < 0 ? undefined : decodeLiteral(src.slice(litStart, litEnd));
          if (value !== undefined) calls.push({ name, nameStart: i, nameEnd: j, litStart, litEnd, value, after: litEnd });
        }
      }
      i = j;
    } else i++;
  }
  return calls;
}

function applyEdits(src: string, edits: Edit[]): string {
  let out = src;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}

function matchesExpression(value: string, step: NewStep): boolean {
  if (value === step.outline.expression) return true;
  try {
    return patternRegex(value).test(step.text);
  } catch {
    return false;
  }
}

function fixAndBut(path: string, src: string, news: readonly NewStep[], repairs: OutlineRepair[]): string {
  const edits: Edit[] = [];
  const used: OutlineKeyword[] = [];
  let last: OutlineKeyword | undefined;
  for (const call of findCalls(src)) {
    if (call.name !== "And" && call.name !== "But") {
      last = call.name as OutlineKeyword;
      continue;
    }
    const matched = news.find((n) => matchesExpression(call.value, n));
    const keyword: OutlineKeyword = matched?.outline.keyword ?? last ?? "Given";
    last = keyword;
    if (!used.includes(keyword)) used.push(keyword);
    edits.push({ start: call.nameStart, end: call.nameEnd, text: keyword });
    repairs.push({ file: path, step: matched?.text ?? call.value, kind: "and_but_keyword" });
  }
  if (edits.length === 0) return src;
  const rewritten = applyEdits(src, edits);
  return fixImports(rewritten, used);
}

function fixImports(src: string, used: readonly OutlineKeyword[]): string {
  const pattern = /(import\s*\{)(\s*)([^}]*?)(\s*)(\}\s*from\s*(["'])@cucumber\/cucumber\6)/g;
  const stillUsed = (name: string) => new RegExp(`(^|[^A-Za-z0-9_$.])${name}\\s*\\(`).test(src);
  const present = new Set<string>();
  for (const m of src.matchAll(pattern)) for (const n of m[3].split(",")) present.add(n.trim());
  let first = true;
  return src.replace(pattern, (_m, head: string, lead: string, names: string, trail: string, tail: string) => {
    const kept = names
      .split(",")
      .map((n) => n.trim())
      .filter((n) => n && !((n === "And" || n === "But") && !stillUsed(n)));
    if (first) {
      first = false;
      for (const k of used) if (!present.has(k)) kept.push(k);
    }
    return `${head}${lead}${kept.join(", ")}${trail}${tail}`;
  });
}

function literalMatchKind(value: string, step: NewStep): OutlineRepairKind | undefined {
  const { text, outline } = step;
  if (value === outline.expression) return undefined;
  if (text.includes('"')) {
    if (value === text) return "copied_quotes";
    if (value === text.replace(/"/g, "")) return "dropped_quotes";
  }
  if (value === outline.expression.replace(/\\(.)/gs, "$1")) return "unescaped";
  return undefined;
}

function fixExpressions(path: string, src: string, news: readonly NewStep[], repairs: OutlineRepair[]): string {
  const edits: Edit[] = [];
  for (const call of findCalls(src)) {
    if (call.name === "And" || call.name === "But") continue;
    const hits: Array<{ step: NewStep; kind: OutlineRepairKind }> = [];
    for (const step of news) {
      const kind = literalMatchKind(call.value, step);
      if (kind && !hits.some((h) => h.step.outline.expression === step.outline.expression)) hits.push({ step, kind });
    }
    if (hits.length !== 1) continue;
    const { step, kind } = hits[0];
    edits.push({ start: call.litStart, end: call.litEnd, text: JSON.stringify(step.outline.expression) });
    repairs.push({ file: path, step: step.text, kind });
    const params = step.outline.parameters;
    if (params.length === 0) continue;
    const callback = /^(\s*,\s*(?:async\s+)?(?:function\b[^(]*)?\()([^()]*)\)\s*(?:=>|\{|:)/.exec(src.slice(call.after));
    if (!callback || callback[2].trim() !== "") continue;
    const open = call.after + callback[1].length;
    edits.push({ start: open, end: open + callback[2].length, text: params.join(", ") });
    repairs.push({ file: path, step: step.text, kind: "parameters" });
  }
  return edits.length === 0 ? src : applyEdits(src, edits);
}

/**
 * Corrects the skeleton of TypeScript step files against the outlines the step-definitions request showed:
 * And/But calls take their effective keyword, copied/dropped quotes and unescaped expressions become the
 * outline expression, and an empty callback parameter list gains the typed parameters. Pure; touches only
 * `.ts` files and only the call keyword, the first-argument literal, an empty parameter list and the import line.
 */
export function repairStepFileSkeletons<T extends { path: string; content: string }>(
  files: ReadonlyArray<T>,
  steps: readonly PlainStep[],
  defined: (step: PlainStep, index: number) => boolean,
): { files: T[]; repairs: OutlineRepair[] } {
  const news = newSteps(steps, defined);
  const repairs: OutlineRepair[] = [];
  const out = files.map((file) => {
    if (!file.path.endsWith(".ts")) return file;
    const withKeywords = fixAndBut(file.path, file.content, news, repairs);
    const content = fixExpressions(file.path, withKeywords, news, repairs);
    return content === file.content ? file : { ...file, content };
  });
  return { files: out, repairs };
}
