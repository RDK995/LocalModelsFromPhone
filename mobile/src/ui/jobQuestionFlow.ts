/**
 * Pure step logic of the Job screen's questions (FR92): one question at a time,
 * a check page after the last one, and a single Send. No React and no storage:
 * unsent answers live only in the screen's memory. Nothing here talks to the
 * Mac: the screen builds each answer with answerFromTap / answerFromText and
 * sends answersToSend(...) through submitAnswers itself, in one request.
 */

import type { JobAnswerInput } from "@shared/api";
import { answerFromText, type PendingQuestion } from "./jobsScreen";

export interface QuestionFlow {
  /** 0..N-1 is a position in the pending question list; N is the check page. */
  step: number;
  taps: Record<number, JobAnswerInput>;
  typed: Record<number, string>;
  sendError: string | null;
}

export interface QuestionStepView {
  kind: "question";
  question: PendingQuestion;
  position: string;
  options: Array<{ index: number; label: string; suggested: boolean; selected: boolean }>;
  typed: string;
  canBack: boolean;
  nextEnabled: boolean;
}

export interface CheckPageView {
  kind: "check";
  rows: Array<{ position: string; questionText: string; answerLabel: string; step: number }>;
  canBack: true;
  sendError: string | null;
}

export function startQuestionFlow(): QuestionFlow {
  return { step: 0, taps: {}, typed: {}, sendError: null };
}

const positionText = (step: number, total: number) => `Question ${step + 1} of ${total}`;

function answerLabel(q: PendingQuestion, flow: QuestionFlow): string {
  const text = answerFromText(q.index, flow.typed[q.index] ?? "");
  if (text !== null) return text.text ?? "";
  const tap = flow.taps[q.index];
  const option = tap === undefined ? undefined : q.options.find((o) => o.index === tap.option);
  if (option === undefined) return "";
  return option.suggested ? `${option.label} (suggested)` : option.label;
}

export function questionFlowView(
  questions: PendingQuestion[],
  flow: QuestionFlow
): QuestionStepView | CheckPageView {
  if (flow.step >= questions.length) {
    return {
      kind: "check",
      rows: questions.map((q, step) => ({
        position: positionText(step, questions.length),
        questionText: q.text,
        answerLabel: answerLabel(q, flow),
        step,
      })),
      canBack: true,
      sendError: flow.sendError,
    };
  }
  const question = questions[flow.step];
  const typed = flow.typed[question.index] ?? "";
  return {
    kind: "question",
    question,
    position: positionText(flow.step, questions.length),
    options: question.options.map((o) => ({
      ...o,
      selected: flow.taps[question.index]?.option === o.index && typed.trim() === "",
    })),
    typed,
    canBack: flow.step >= 1,
    nextEnabled: typed.trim() !== "",
  };
}

/**
 * Records an option tap for the current question (built by the screen with
 * answerFromTap), clears that question's typed text and moves on; after the
 * last question that is the check page.
 */
export function recordAnswer(
  questions: PendingQuestion[],
  flow: QuestionFlow,
  answer: JobAnswerInput
): QuestionFlow {
  const q = questions[flow.step];
  if (q === undefined || answer.question !== q.index) return flow;
  return {
    ...flow,
    step: flow.step + 1,
    taps: { ...flow.taps, [q.index]: answer },
    typed: { ...flow.typed, [q.index]: "" },
    sendError: null,
  };
}

export function typeAnswer(flow: QuestionFlow, questionIndex: number, text: string): QuestionFlow {
  return { ...flow, typed: { ...flow.typed, [questionIndex]: text } };
}

/**
 * Next on the typed box. `answer` is answerFromText(...) of the box: null (an
 * empty or blank box) leaves the flow unchanged, so Next does nothing. Otherwise
 * the typed answer wins over any earlier tap and the flow moves on; the text
 * stays in the box so Back shows it.
 */
export function nextFromTyped(
  questions: PendingQuestion[],
  flow: QuestionFlow,
  answer: JobAnswerInput | null
): QuestionFlow {
  const q = questions[flow.step];
  if (q === undefined || answer === null || answer.question !== q.index) return flow;
  const taps = { ...flow.taps };
  delete taps[q.index];
  return { ...flow, step: flow.step + 1, taps, sendError: null };
}

export function backQuestion(flow: QuestionFlow): QuestionFlow {
  return { ...flow, step: Math.max(0, flow.step - 1) };
}

/** From the check page, jump to the question at `step` to change its answer. */
export function editAnswer(flow: QuestionFlow, step: number): QuestionFlow {
  return { ...flow, step: Math.max(0, step) };
}

/** The same list today's Send builds: typed text wins over a tap, in question order. */
export function answersToSend(questions: PendingQuestion[], flow: QuestionFlow): JobAnswerInput[] {
  const answers: JobAnswerInput[] = [];
  for (const q of questions) {
    const text = answerFromText(q.index, flow.typed[q.index] ?? "");
    const given = text ?? flow.taps[q.index];
    if (given) answers.push(given);
  }
  return answers;
}

/** A failed Send: the answers and the check page stay, with the error shown. */
export function sendFailed(flow: QuestionFlow, message: string): QuestionFlow {
  return { ...flow, sendError: message };
}
