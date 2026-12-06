import type { Look } from "./look";

export type StepKeyword = "Given" | "When" | "Then" | "And";

const KEYWORDS: StepKeyword[] = ["Given", "When", "Then", "And"];

export interface LineParts {
  keyword: StepKeyword | null;
  rest: string;
}

/** Splits a step line into its leading step word (if any) and the rest, so keyword + rest === line. */
export function stepLineParts(line: string): LineParts {
  for (const kw of KEYWORDS) {
    if (line.startsWith(`${kw} `)) return { keyword: kw, rest: line.slice(kw.length) };
  }
  return { keyword: null, rest: line };
}

/** Splits a check's text: the first line is the name, every later line is a step. */
export function checkLines(text: string): LineParts[] {
  return text.split("\n").map((line, i) => (i === 0 ? { keyword: null, rest: line } : stepLineParts(line)));
}

export function stepKeywordColour(keyword: StepKeyword, look: Look): string {
  switch (keyword) {
    case "Given":
      return look.accent;
    case "When":
      return look.warningText;
    case "Then":
      return look.danger;
    case "And":
      return look.stepAnd;
  }
}

export interface CheckStepRow {
  word: StepKeyword | null;
  text: string;
  colour: string | null;
}

/** A step line as a display row: the step word, its text without the one space after the word, and the word's colour. */
export function checkStepRow(line: string, look: Look): CheckStepRow {
  const p = stepLineParts(line);
  if (p.keyword === null) return { word: null, text: p.rest, colour: null };
  return { word: p.keyword, text: p.rest.slice(1), colour: stepKeywordColour(p.keyword, look) };
}
