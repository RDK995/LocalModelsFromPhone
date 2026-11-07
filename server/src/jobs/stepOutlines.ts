import type { PlainStep } from "./scenarios";

export type OutlineKeyword = "Given" | "When" | "Then";
export type StepOutline = {
  keyword: OutlineKeyword;
  expression: string;
  parameters: string[];
  line: string;
  outline: string;
};

const PLACEHOLDER = /<[^<>\s][^<>]*>/;

export function effectiveKeyword(steps: readonly PlainStep[], index: number): OutlineKeyword {
  const s = steps[index];
  if (s?.kind) return (s.kind.charAt(0).toUpperCase() + s.kind.slice(1)) as OutlineKeyword;
  if (s && (s.keyword === "Given" || s.keyword === "When" || s.keyword === "Then")) return s.keyword;
  return index > 0 ? effectiveKeyword(steps, index - 1) : "Given";
}

export function outlineExpression(text: string): { expression: string; strings: number } {
  const escape = (part: string) => part.replace(/[\\/({]/g, "\\$&");
  let expression = "";
  let strings = 0;
  let last = 0;
  for (const m of text.matchAll(/"[^"]*"/g)) {
    expression += escape(text.slice(last, m.index)) + "{string}";
    strings++;
    last = m.index + m[0].length;
  }
  return { expression: expression + escape(text.slice(last)), strings };
}

export function stepOutline(keyword: OutlineKeyword, text: string): StepOutline {
  const { expression, strings } = outlineExpression(text);
  const parameters = Array.from({ length: strings }, (_, i) => `value${i + 1}: string`);
  const line = `${keyword}(${JSON.stringify(expression)}, (${parameters.join(", ")}) => {`;
  return { keyword, expression, parameters, line, outline: `${line}\n});` };
}

export function stepOutlines(steps: readonly PlainStep[], defined: (step: PlainStep, index: number) => boolean = (s) => !s.new): StepOutline[] {
  const seen = new Set<string>();
  const result: StepOutline[] = [];
  steps.forEach((step, index) => {
    if (defined(step, index) || PLACEHOLDER.test(step.text)) return;
    const o = stepOutline(effectiveKeyword(steps, index), step.text);
    if (seen.has(o.outline)) return;
    seen.add(o.outline);
    result.push(o);
  });
  return result;
}
