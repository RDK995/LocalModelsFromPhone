/**
 * FR65: the clarifying questions the job model may ask. At most 3, each multiple choice with
 * 2-4 options, exactly one of them suggested. The validator never throws.
 */

export interface QuestionOption {
  label: string;
  suggested: boolean;
}

export interface Question {
  text: string;
  options: QuestionOption[];
}

export const MAX_QUESTIONS = 3;

/** Sent to Ollama as `format`. */
export const QUESTIONS_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      maxItems: MAX_QUESTIONS,
      items: {
        type: "object",
        properties: {
          text: { type: "string", minLength: 1 },
          options: {
            type: "array",
            minItems: 2,
            maxItems: 4,
            items: {
              type: "object",
              properties: { label: { type: "string", minLength: 1 }, suggested: { type: "boolean" } },
              required: ["label", "suggested"],
            },
          },
        },
        required: ["text", "options"],
      },
    },
  },
  required: ["questions"],
} as const;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** The questions when the value is valid, otherwise null. */
export function validateQuestions(value: unknown): Question[] | null {
  try {
    if (!isObject(value) || !Array.isArray(value.questions) || value.questions.length > MAX_QUESTIONS) return null;
    const out: Question[] = [];
    for (const raw of value.questions) {
      if (!isObject(raw) || !nonEmpty(raw.text) || !Array.isArray(raw.options)) return null;
      if (raw.options.length < 2 || raw.options.length > 4) return null;
      const options: QuestionOption[] = [];
      for (const o of raw.options) {
        if (!isObject(o) || !nonEmpty(o.label) || typeof o.suggested !== "boolean") return null;
        options.push({ label: o.label, suggested: o.suggested });
      }
      if (options.filter((o) => o.suggested).length !== 1) return null;
      out.push({ text: raw.text, options });
    }
    return out;
  } catch {
    return null;
  }
}
