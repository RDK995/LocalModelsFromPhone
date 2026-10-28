/**
 * FR101 / FR102: the feature model's clarifying questions, one multiple-choice question per call. The validator never throws.
 * `runFeatureQuestion` makes one question's calls (up to 3 attempts) and moves the feature on.
 */

import { buildCodeMap, listScenarioNames } from "./codeMap";
import { featureCallLogger, type Feature, type FeatureQuestion, type FeatureStore } from "./featureStore";
import { readServerStepLibrary } from "./stepLibrary";
import { readStepLibrary } from "./scenarios";

/** FR101: at most this many questions are asked. */
export const MAX_FEATURE_QUESTIONS = 8;
/** FR101: a reply that fails the check is asked again; this many tries per question. */
export const MAX_FEATURE_QUESTION_ATTEMPTS = 3;

/** Sent to Ollama as `format`. */
export const FEATURE_QUESTION_SCHEMA = {
  type: "object",
  properties: {
    enough: { type: "boolean" },
    question: { type: "string" },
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
  required: ["enough"],
} as const;

export type FeatureReply =
  | { ok: true; enough: true }
  | { ok: true; enough: false; question: string; options: { label: string; suggested: boolean }[] }
  | { ok: false; detail: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Valid when `enough` is true, or when it holds a question with 2-4 options of which exactly one is suggested. */
export function validateFeatureReply(value: unknown): FeatureReply {
  try {
    if (!isObject(value)) return { ok: false, detail: "the reply was not a JSON object" };
    if (value.enough === true) return { ok: true, enough: true };
    if (value.enough !== false) return { ok: false, detail: 'the reply has no true or false "enough"' };
    if (!nonEmpty(value.question)) return { ok: false, detail: "the question is missing or empty" };
    if (!Array.isArray(value.options)) return { ok: false, detail: "the options are missing" };
    if (value.options.length < 2 || value.options.length > 4) return { ok: false, detail: `there are ${value.options.length} options, not 2 to 4` };
    const options: { label: string; suggested: boolean }[] = [];
    for (const o of value.options) {
      if (!isObject(o) || !nonEmpty(o.label) || typeof o.suggested !== "boolean") return { ok: false, detail: "an option has no label or no true/false suggested" };
      options.push({ label: o.label, suggested: o.suggested });
    }
    const suggested = options.filter((o) => o.suggested).length;
    if (suggested !== 1) return { ok: false, detail: `${suggested} options are suggested, not exactly one` };
    return { ok: true, enough: false, question: value.question, options };
  } catch {
    return { ok: false, detail: "the reply could not be read" };
  }
}

export const FEATURE_QUESTION_INSTRUCTION =
  "You are planning a feature for a software project. Ask the owner only what the code map, the step library and the scenario names " +
  "cannot answer. Ask one multiple-choice question per reply, with 2 to 4 options and exactly one option marked \"suggested\": true, " +
  'as JSON {"enough": false, "question": "...", "options": [{"label": "...", "suggested": true}]}. ' +
  'When you have enough to plan the feature, reply {"enough": true}. Reply with JSON only.';

/**
 * The call a question makes: the feature model's chat, supplied by the job service. FR101: `onWait(true)` when the call has to
 * wait for the Mac (a running job or another feature's call), `onWait(false)` once it starts after waiting.
 */
export type FeatureModelChat = (
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  format: Record<string, unknown>,
  attempt: number,
  step?: "feature_question" | "feature_plan" | "feature_checks" | "feature_rewrite",
  onWait?: (waiting: boolean) => void,
  /** FR108: receives the call's FR41 log line (the same object that is logged). */
  onLog?: (line: Record<string, unknown>) => void
) => Promise<string>;

export interface FeatureQuestionDeps {
  store: FeatureStore;
  chat: FeatureModelChat;
  jobsDir: string;
  /** The project's folder, or null when it can no longer be found. */
  projectFolder: (name: string) => string | null;
  /** FR103: called when the model's "enough" reply has put the feature in `planning`. */
  onPlanning?: (id: string) => void;
  /** FR101: the feature's model call waits for the Mac (true) or has started after waiting (false). */
  onWait?: (id: string, waiting: boolean) => void;
}

/**
 * FR101: the `onWait` a feature's call passes on: the waiting flag is set only while the feature is still in the call's state
 * (`still`), and cleared in any state, so a late signal never marks a feature that has moved on.
 */
export function featureWaitSignal(deps: FeatureQuestionDeps, id: string, still: () => unknown): (waiting: boolean) => void {
  return (waiting) => {
    if (!waiting || still()) deps.onWait?.(id, waiting);
  };
}

/** The user message: the description, the code map, the step library, the scenario names and every earlier question with its answer. */
export async function buildFeatureQuestionPrompt(feature: Feature, folder: string, jobsDir: string): Promise<string> {
  const language = feature.language === "python" ? "python" : "typescript";
  const serverPhrases = readServerStepLibrary(jobsDir, feature.project).map((e) => e.phrase);
  let folderPhrases: string[] = [];
  try {
    folderPhrases = await readStepLibrary(folder, language);
  } catch {
    folderPhrases = [];
  }
  const phrases = [...new Set([...folderPhrases, ...serverPhrases])];
  const scenarios = await listScenarioNames(folder);
  const earlier = (feature.questions ?? []).filter((q) => q.answer !== undefined);
  return [
    `Project: ${feature.project}\nLanguage: ${feature.language}`,
    `The owner's description of the feature:\n${feature.description}`,
    `Code map (files and the names in them):\n${await buildCodeMap(folder) || "(empty)"}`,
    `Step library phrases:\n${phrases.length > 0 ? phrases.join("\n") : "(none)"}`,
    `Scenario names:\n${scenarios.length > 0 ? scenarios.join("\n") : "(none)"}`,
    earlier.length > 0
      ? `Questions asked so far and the owner's answers:\n${earlier.map((q, i) => `${i + 1}. ${q.question}\nOptions: ${q.options.map((o) => o.label).join(" | ")}\nAnswer: ${q.answer}`).join("\n")}`
      : "No questions have been asked yet.",
  ].join("\n\n");
}

/**
 * Asks the feature model for the next question of a feature in `asking`. A valid question puts the feature in `waiting_for_you`;
 * `enough` puts it in `planning`; three replies that fail the check, or an error, pause it with the reason. A reply that comes
 * after the feature has left `asking` is discarded.
 */
export async function runFeatureQuestion(deps: FeatureQuestionDeps, id: string): Promise<void> {
  const { store } = deps;
  const stillAsking = (): Feature | null => {
    const f = store.get(id);
    return f && f.state === "asking" ? f : null;
  };
  const pause = (reason: string) => {
    if (stillAsking()) store.update(id, { state: "paused", pause_reason: reason });
  };
  try {
    const feature = stillAsking();
    if (!feature) return;
    const folder = deps.projectFolder(feature.project);
    if (folder === null) return pause(`The project "${feature.project}" can no longer be found.`);
    const prompt = await buildFeatureQuestionPrompt(feature, folder, deps.jobsDir);
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: FEATURE_QUESTION_INSTRUCTION },
      { role: "user", content: prompt },
    ];
    let detail = "";
    for (let attempt = 1; attempt <= MAX_FEATURE_QUESTION_ATTEMPTS; attempt++) {
      const content = await deps.chat(messages, FEATURE_QUESTION_SCHEMA as unknown as Record<string, unknown>, attempt, undefined, featureWaitSignal(deps, id, stillAsking), featureCallLogger(store, id));
      let parsed: unknown;
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = undefined;
      }
      const reply = validateFeatureReply(parsed);
      if (reply.ok) {
        const current = stillAsking();
        if (!current) return; // late reply: the feature has moved on
        if (reply.enough) {
          store.update(id, { state: "planning" });
          deps.onPlanning?.(id);
        } else {
          const question: FeatureQuestion = { question: reply.question, options: reply.options };
          store.update(id, { state: "waiting_for_you", questions: [...(current.questions ?? []), question] });
        }
        return;
      }
      detail = reply.detail;
      messages.push(
        { role: "assistant", content },
        { role: "user", content: `That reply did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` },
      );
    }
    pause(`The feature model's question did not fit the expected form ${MAX_FEATURE_QUESTION_ATTEMPTS} times: ${detail}.`);
  } catch (error) {
    pause(`The feature model could not be asked: ${error instanceof Error ? error.message : String(error)}`);
  }
}
