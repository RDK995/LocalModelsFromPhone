import { readFileSync } from "fs";
import { join } from "path";
import { patternRegex, type PlainStep } from "./scenarios";

/**
 * FR84: while writing step definitions the model may ask the owner to replace the definition of a library step the approved
 * scenarios use, replying `{"replace_library_step": {"step", "reason", "code"}}` instead of `{"files":[...]}`.
 */
export interface LibraryStepRequestInput {
  step: string;
  pattern: string;
  /** The library file that defines the step. */
  where: string;
  reason: string;
  old_code: string;
  new_code: string;
}

// The same notion of a step definition as stepDefinitions.ts / scenarios.ts, with positions.
const TS_CALL = /\b(Given|When|Then)\s*\(\s*(["'`])((?:\\.|(?!\2)[^\\])*)\2/g;
const PY_CALL = /^[ \t]*@(given|when|then|step)\s*\(\s*(["'])((?:\\.|(?!\2)[^\\])*)\2/gm;

/** True when the parsed reply is a replacement request (valid or not) rather than a files reply. */
export const isLibraryStepRequest = (value: unknown): boolean =>
  typeof value === "object" && value !== null && !Array.isArray(value) && "replace_library_step" in value;

const KEYWORD = /^(Given|When|Then|And|But|\*)\s+/i;
const KINDS: Record<string, PlainStep["kind"]> = { given: "given", when: "when", then: "then" };

/** The sentence form of the approved steps of the request's kind (all of them when the kind is unknown), without repeats. */
function usedStepsNote(steps: readonly PlainStep[], kind: PlainStep["kind"]): string {
  const same = kind === undefined ? [] : steps.filter((s) => s.kind === kind);
  const listed = same.length > 0 ? same : steps;
  const sentences = [...new Set(listed.map((s) => `${s.kind === undefined ? s.keyword : s.kind[0].toUpperCase() + s.kind.slice(1)} ${s.text}`))];
  if (sentences.length === 0) return " The approved scenarios use no steps.";
  return ` The approved scenarios use these ${same.length > 0 ? `${sentences[0].split(" ")[0]} ` : ""}steps: ${sentences.join("; ")}. Name one of them (in its sentence form or its library pattern form), or reply with your step files without replacing a library step.`;
}

/**
 * Checks a replacement request. The step must be used by the approved scenarios and match a definition in the job's pre-job step
 * library (TypeScript: keyword-free; Python: under the step's own keyword or @step). Reads files only.
 * old_code runs from the definition's first line to the next step definition in its file (or the end), trimmed.
 */
export function validateLibraryStepRequest(
  value: unknown,
  opts: { language: "typescript" | "python"; worktree: string; preJob: ReadonlySet<string>; steps: readonly PlainStep[] }
): { ok: true; request: LibraryStepRequestInput } | { ok: false; error: string; unused?: true; malformed?: true } {
  const body = (value as { replace_library_step?: unknown } | null)?.replace_library_step as Record<string, unknown> | null | undefined;
  const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
  if (typeof body !== "object" || body === null || !text(body.step) || !text(body.reason) || !text(body.code)) {
    return { ok: false, error: 'A replacement request must be {"replace_library_step":{"step":"...","reason":"...","code":"..."}} with all three non-empty strings.', malformed: true };
  }
  const step = text(body.step);
  const stepText = step.replace(KEYWORD, "").trim();
  const keywordKind = KINDS[(KEYWORD.exec(step)?.[1] ?? "").toLowerCase()];
  // The sentence form (`Then the greeting is "Hello, Ada"`) names a used step by its text; the pattern form
  // (`Then the greeting is "{expected}"`) names every used step of that kind the library pattern matches.
  const exact = opts.steps.filter((s) => s.text === stepText);
  const byPattern = /\{[^{}]*\}/.test(stepText)
    ? opts.steps.filter((s) => (keywordKind === undefined || s.kind === undefined || s.kind === keywordKind) && patternRegex(stepText).test(s.text))
    : [];
  const candidates = exact.length > 0 ? exact : byPattern;
  if (candidates.length === 0) {
    return { ok: false, unused: true, error: `The step "${step}" is not a step the approved scenarios use, so it cannot be replaced.${usedStepsNote(opts.steps, keywordKind)}` };
  }
  const ext = opts.language === "typescript" ? ".ts" : ".py";
  for (const used of candidates) {
    for (const where of [...opts.preJob].sort()) {
      if (!where.endsWith(ext)) continue;
      const source = readFileSync(join(opts.worktree, where), "utf8");
      const calls = [...source.matchAll(opts.language === "typescript" ? TS_CALL : PY_CALL)];
      for (let i = 0; i < calls.length; i++) {
        const m = calls[i];
        const pattern = m[3].replace(/\\(.)/g, "$1");
        if (!patternRegex(pattern).test(used.text)) continue;
        const keyword = m[1].toLowerCase();
        if (opts.language === "python" && used.kind !== undefined && keyword !== used.kind && keyword !== "step") continue;
        const start = opts.language === "typescript" ? (m.index ?? 0) : source.lastIndexOf("\n", (m.index ?? 0) - 1) + 1;
        const next = calls[i + 1];
        const end = next ? (opts.language === "typescript" ? (next.index ?? 0) : source.lastIndexOf("\n", (next.index ?? 0) - 1) + 1) : source.length;
        // A pattern-form request is stored as the sentence of the step it matched, under the keyword the request gave.
        const shown = exact.length > 0 ? step : `${KEYWORD.exec(step)?.[1] ?? ""}${KEYWORD.test(step) ? " " : ""}${used.text}`;
        return { ok: true, request: { step: shown, pattern, where, reason: text(body.reason), old_code: source.slice(start, end).trim(), new_code: text(body.code) } };
      }
    }
  }
  return { ok: false, error: `The step "${step}" is not defined in the project's step library, so it cannot be replaced.` };
}
