/**
 * FR101 / FR102 / FR115: the feature model's clarifying questions, a round of 1 to 5 multiple-choice questions per call. The
 * validator never throws. `runFeatureQuestion` makes one round's calls (up to 3 attempts) and moves the feature on.
 */

import { buildCodeMap, listScenarioNames } from "./codeMap";
import { featureCallLogger, recordTurnedDown, thinkingCatcher, type Feature, type FeaturePlan, type FeatureQuestion, type FeatureStore } from "./featureStore";
import type { FeatureCheckRun } from "@shared/api";
import { readServerStepLibrary } from "./stepLibrary";
import { readStepLibrary } from "./scenarios";
import type { MenuCommands } from "./checkMenu";
import { FeatureCallLimitError } from "./featureCallLimit";
import { isFrameworkQuestion, needsScreen, SCREEN_KIT_FRAMEWORK_ANSWER, SCREEN_KIT_FRAMEWORK_QUESTION } from "./screenKit";

/** FR115: at most this many rounds of questions are asked; after the last round's answers the feature goes to planning. */
export const MAX_FEATURE_QUESTION_ROUNDS = 3;
/** FR115: a round holds at most this many questions. */
export const MAX_ROUND_QUESTIONS = 5;
/** FR101: a reply that fails the check is asked again; this many tries per call. */
export const MAX_FEATURE_QUESTION_ATTEMPTS = 3;

/** FR128: the line a model call of a step tried again with the owner's note carries, followed by the note. */
export const TRY_AGAIN_NOTE_PREFIX = "The owner's note for this try: ";

/** FR128: `content` with the owner's note for this try on a line of its own at the end; unchanged without a note. */
export const withTryAgainNote = (content: string, note?: string): string => (note ? `${content}\n\n${TRY_AGAIN_NOTE_PREFIX}${note}` : content);

/** Sent to Ollama as `format`. */
export const FEATURE_QUESTION_SCHEMA = {
  type: "object",
  properties: {
    enough: { type: "boolean" },
    questions: {
      type: "array",
      minItems: 1,
      maxItems: MAX_ROUND_QUESTIONS,
      items: {
        type: "object",
        properties: {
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
        required: ["question", "options"],
      },
    },
  },
  required: ["enough"],
} as const;

type ReplyQuestion = { question: string; options: { label: string; suggested: boolean }[] };

export type FeatureReply =
  | { ok: true; enough: true }
  | { ok: true; enough: false; questions: ReplyQuestion[] }
  | { ok: false; detail: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** One question of a round: text, 2-4 options, exactly one suggested. Returns the question or the reason it fails. */
function validateQuestion(value: unknown): ReplyQuestion | string {
  if (!isObject(value)) return "it is not an object";
  if (!nonEmpty(value.question)) return "the question is missing or empty";
  if (!Array.isArray(value.options)) return "the options are missing";
  if (value.options.length < 2 || value.options.length > 4) return `there are ${value.options.length} options, not 2 to 4`;
  const options: { label: string; suggested: boolean }[] = [];
  for (const o of value.options) {
    if (!isObject(o) || !nonEmpty(o.label) || typeof o.suggested !== "boolean") return "an option has no label or no true/false suggested";
    options.push({ label: o.label, suggested: o.suggested });
  }
  const suggested = options.filter((o) => o.suggested).length;
  if (suggested !== 1) return `${suggested} options are suggested, not exactly one`;
  return { question: value.question, options };
}

/** Valid when `enough` is true, or when it holds a round of 1 to 5 questions that each pass `validateQuestion`. */
export function validateFeatureReply(value: unknown): FeatureReply {
  try {
    if (!isObject(value)) return { ok: false, detail: "the reply was not a JSON object" };
    if (value.enough === true) return { ok: true, enough: true };
    if (value.enough !== false) return { ok: false, detail: 'the reply has no true or false "enough"' };
    if (!Array.isArray(value.questions)) return { ok: false, detail: "the questions are missing" };
    const n = value.questions.length;
    if (n < 1 || n > MAX_ROUND_QUESTIONS) return { ok: false, detail: `there are ${n} questions, not 1 to ${MAX_ROUND_QUESTIONS}` };
    const questions: ReplyQuestion[] = [];
    for (const [i, raw] of value.questions.entries()) {
      const checked = validateQuestion(raw);
      if (typeof checked === "string") return { ok: false, detail: `question ${i + 1}: ${checked}` };
      questions.push(checked);
    }
    return { ok: true, enough: false, questions };
  } catch {
    return { ok: false, detail: "the reply could not be read" };
  }
}

export const FEATURE_QUESTION_INSTRUCTION =
  "You are planning a feature for a software project. Ask the owner only what the code map, the step library and the scenario names " +
  "cannot answer. Ask a round of 1 to 5 multiple-choice questions per reply: everything you need to know now, back to back. " +
  'Give each question 2 to 4 options and exactly one option marked "suggested": true, ' +
  'as JSON {"enough": false, "questions": [{"question": "...", "options": [{"label": "...", "suggested": true}]}]}. ' +
  `You may ask at most ${MAX_FEATURE_QUESTION_ROUNDS} rounds in all. ` +
  'When you have enough to plan the feature, reply {"enough": true}. Reply with JSON only.';

/** FR115: the flat question list grouped into rounds. Consecutive questions with the same `round` form one group; one with no `round` is its own. */
export function featureQuestionRounds(feature: Feature): { round: number; questions: FeatureQuestion[]; indexes: number[] }[] {
  const groups: { round: number; questions: FeatureQuestion[]; indexes: number[]; tag: number | undefined }[] = [];
  for (const [i, q] of (feature.questions ?? []).entries()) {
    if (q.server_answer) continue; // FR242 (3): a recorded entry is never part of a round the owner answers
    const last = groups[groups.length - 1];
    if (last && q.round !== undefined && last.tag === q.round) {
      last.questions.push(q);
      last.indexes.push(i);
    } else {
      groups.push({ round: groups.length + 1, questions: [q], indexes: [i], tag: q.round });
    }
  }
  return groups.map(({ round, questions, indexes }) => ({ round, questions, indexes }));
}

/** FR115: the round waiting for the owner's answers (all its questions), or undefined. */
export function waitingFeatureRound(feature: Feature): { round: number; questions: FeatureQuestion[] } | undefined {
  if (feature.state !== "waiting_for_you") return undefined;
  const last = featureQuestionRounds(feature).pop();
  return last && last.questions.some((q) => q.answer === undefined) ? { round: last.round, questions: last.questions } : undefined;
}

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
  onLog?: (line: Record<string, unknown>) => void,
  /** FR117: the feature the call is for; its thinking and answer words are kept in memory under it. */
  featureId?: string,
  /** FR120: receives the call's full thinking text (empty when none) before the call resolves. */
  onThinking?: (thinking: string) => void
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
  /** FR164: the feature's checks calls pick from the check menu (for a language that has one). */
  checkMenu?: boolean;
  /** FR164: the project's own commands (a menu `command` blank may name them); undefined when the project is unknown. */
  projectCommands?: (name: string) => MenuCommands | undefined;
  /**
   * FR220 (2): with feature checks on, runs the first plan's planned checks once on the project's current commit (the commit the
   * feature branch will start from); a check that passes there turns the checks answer down. Absent: nothing runs. May throw: no run.
   */
  runBaseChecks?: (feature: Feature, plan: FeaturePlan) => Promise<FeatureCheckRun>;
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
  const askedRounds = featureQuestionRounds(feature)
    .map((g) => ({ round: g.round, questions: g.questions.filter((q) => q.answer !== undefined) }))
    .filter((g) => g.questions.length > 0);
  // FR242 (3): the recorded screen-kit entry is shown in its round (or in a round of its own when the whole round was dropped).
  const recorded = (feature.questions ?? []).filter((q) => q.server_answer && q.answer !== undefined);
  const shown = askedRounds.map((g) => ({ round: g.round, questions: [...recorded.filter((r) => r.round === g.round), ...g.questions] }));
  for (const r of recorded) if (!shown.some((g) => g.round === r.round)) shown.push({ round: r.round ?? shown.length + 1, questions: [r] });
  shown.sort((a, b) => a.round - b.round);
  let n = 0;
  const earlier = shown.map(
    (g) =>
      `Round ${g.round}:\n` +
      g.questions.map((q) => `${++n}. ${q.question}\nOptions: ${q.options.map((o) => o.label).join(" | ")}\nAnswer: ${q.answer}`).join("\n")
  );
  return [
    `Project: ${feature.project}\nLanguage: ${feature.language}`,
    `The owner's description of the feature:\n${feature.description}`,
    `Code map (files and the names in them):\n${await buildCodeMap(folder) || "(empty)"}`,
    `Step library phrases:\n${phrases.length > 0 ? phrases.join("\n") : "(none)"}`,
    `Scenario names:\n${scenarios.length > 0 ? scenarios.join("\n") : "(none)"}`,
    earlier.length > 0 ? `Questions asked so far and the owner's answers:\n${earlier.join("\n")}` : "No questions have been asked yet.",
  ].join("\n\n");
}

/**
 * Asks the feature model for the next round of questions of a feature in `asking`. A valid round puts the feature in `waiting_for_you`;
 * `enough` puts it in `planning`; three replies that fail the check, or an error, pause it with the reason. A reply that comes
 * after the feature has left `asking` is discarded. FR128: `note` (try again with a note) is given to every attempt of this round's call.
 */
export async function runFeatureQuestion(deps: FeatureQuestionDeps, id: string, note?: string): Promise<void> {
  const { store } = deps;
  const stillAsking = (): Feature | null => {
    const f = store.get(id);
    return f && f.state === "asking" ? f : null;
  };
  const pause = (reason: string) => {
    // FR116: the question step failed; the owner may try it again, carry on without it, or stop.
    if (stillAsking()) store.update(id, { state: "paused", pause_reason: reason, pause_step: "questions", pause_choices: ["try_again", "carry_on", "stop"], pause_suggested: "try_again" });
  };
  try {
    const feature = stillAsking();
    if (!feature) return;
    const folder = deps.projectFolder(feature.project);
    if (folder === null) return pause(`The project "${feature.project}" can no longer be found.`);
    const roundNumber = featureQuestionRounds(feature).length + 1;
    const prompt =
      (await buildFeatureQuestionPrompt(feature, folder, deps.jobsDir)) +
      `\n\nThis is round ${roundNumber} of at most ${MAX_FEATURE_QUESTION_ROUNDS} rounds of questions.`;
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: FEATURE_QUESTION_INSTRUCTION },
      { role: "user", content: withTryAgainNote(prompt, note) },
    ];
    let detail = "";
    let limitHit: string | null = null; // FR248: the plain reason when the last attempt hit the time limit or the length cap
    const logger = featureCallLogger(store, id);
    for (let attempt = 1; attempt <= MAX_FEATURE_QUESTION_ATTEMPTS; attempt++) {
      let call: Record<string, unknown> | null = null;
      const onLog = (line: Record<string, unknown>) => {
        call = line;
        logger(line);
      };
      const thought = thinkingCatcher();
      let content: string;
      try {
        content = await deps.chat(messages, FEATURE_QUESTION_SCHEMA as unknown as Record<string, unknown>, attempt, undefined, featureWaitSignal(deps, id, stillAsking), onLog, id, thought.onThinking);
      } catch (error) {
        if (!(error instanceof FeatureCallLimitError)) throw error;
        // FR248: a call that hit the time limit or the length cap is one turned-down attempt; the next attempt asks again.
        detail = limitHit = error.message;
        recordTurnedDown(store, id, { step: "questions", attempt, answer: "", thinking: thought.text(), reason: detail });
        continue;
      }
      limitHit = null;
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
        const at = new Date().toISOString();
        // FR242 (3): a screen feature's framework question is dropped by a fixed rule; the answer is recorded once instead.
        let kept = reply.enough ? [] : reply.questions;
        const screen = current.language === "typescript" && needsScreen(current.description);
        let recordedEntry: FeatureQuestion[] = [];
        if (screen && !reply.enough) {
          kept = reply.questions.filter((q) => !isFrameworkQuestion(q));
          if (kept.length < reply.questions.length && !(current.questions ?? []).some((q) => q.server_answer)) {
            recordedEntry = [{ question: SCREEN_KIT_FRAMEWORK_QUESTION, options: [{ label: SCREEN_KIT_FRAMEWORK_ANSWER, suggested: true }], answer: SCREEN_KIT_FRAMEWORK_ANSWER, round: roundNumber, server_answer: true }];
          }
        }
        if (reply.enough || kept.length === 0) {
          // Nothing left to ask: as if the model had said "enough".
          store.update(id, {
            state: "planning",
            ...(recordedEntry.length > 0 ? { questions: [...(current.questions ?? []), ...recordedEntry] } : {}),
            questions_ended: { at, by: "model", round: featureQuestionRounds(current).length },
          });
          deps.onPlanning?.(id);
        } else {
          const asked: FeatureQuestion[] = kept.map((q) => ({ ...q, round: roundNumber }));
          store.update(id, {
            state: "waiting_for_you",
            questions: [...(current.questions ?? []), ...recordedEntry, ...asked],
            question_rounds: [...(current.question_rounds ?? []), { round: roundNumber, at, call }],
          });
        }
        return;
      }
      detail = reply.detail;
      recordTurnedDown(store, id, { step: "questions", attempt, answer: content, thinking: thought.text(), reason: detail });
      messages.push(
        { role: "assistant", content },
        { role: "user", content: `That reply did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` },
      );
    }
    if (limitHit !== null) return pause(limitHit);
    pause(`The feature model's question did not fit the expected form ${MAX_FEATURE_QUESTION_ATTEMPTS} times: ${detail}.`);
  } catch (error) {
    pause(`The feature questions could not be asked: ${error instanceof Error ? error.message : String(error)}`);
  }
}
