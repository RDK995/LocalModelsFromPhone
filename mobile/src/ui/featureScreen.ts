/**
 * Feature screen (FR100, FR101, FR102, FR108): pure view logic and send
 * helpers. No native-UI import; the screen in app/feature/[id].tsx uses these.
 */

import type { FeatureQuestionView, FeatureView } from "@shared/api";
import type { APIClient } from "@/api/client";
import { describeError } from "@/api/errorMessages";
import { createJobPoller, type PendingQuestion, type PollUpdate, type Result } from "@/ui/jobsScreen";
import { answersToSend, type QuestionFlow } from "@/ui/jobQuestionFlow";

export function featureStateLabel(f: FeatureView): string {
  switch (f.state) {
    case "asking":
      return "Asking questions";
    case "waiting_for_you":
      return "Waiting for you";
    case "planning":
      return "Planning";
    case "waiting_for_plan_approval":
      return "Waiting for plan approval";
    case "running":
      return f.progress !== undefined && f.progress !== "" ? `Running, ${f.progress}` : "Running";
    case "paused":
      return "Paused";
    case "done":
      return "Done";
    case "stopped":
      return "Stopped";
    case "not_agreed":
      return "Not agreed";
  }
}

export interface WaitingQuestion {
  question: string;
  options: { label: string; suggested: boolean }[];
}

/** The last question without an answer, only while the feature is waiting for the owner. */
export function waitingQuestion(f: FeatureView): WaitingQuestion | null {
  if (f.state !== "waiting_for_you") return null;
  const last = f.questions?.[f.questions.length - 1];
  if (last === undefined || last.answer !== undefined) return null;
  return {
    question: last.question,
    options: last.options.map((o) => ({ label: o.label, suggested: o.suggested })),
  };
}

function toPending(questions: FeatureQuestionView[]): PendingQuestion[] {
  return questions.map((q, index) => ({
    index,
    text: q.question,
    options: q.options.map((o, i) => ({ index: i, label: o.label, suggested: o.suggested })),
  }));
}

/**
 * FR115: the round waiting for the owner, only while the feature is waiting for
 * them. A legacy feature (no waiting_round) is a round of its last unanswered
 * question.
 */
export function waitingRound(f: FeatureView): { round: number; questions: PendingQuestion[] } | null {
  if (f.state !== "waiting_for_you") return null;
  if (f.waiting_round !== undefined) {
    return { round: f.waiting_round.round, questions: toPending(f.waiting_round.questions) };
  }
  const last = f.questions?.[f.questions.length - 1];
  if (last === undefined || last.answer !== undefined) return null;
  return { round: 1, questions: toPending([last]) };
}

/** The flow's answers as the strings to send, in round order (option label or typed text). */
export function roundAnswersToSend(questions: PendingQuestion[], flow: QuestionFlow): string[] {
  return answersToSend(questions, flow).map((a) => {
    if (a.text !== undefined) return a.text;
    return questions.find((q) => q.index === a.question)?.options.find((o) => o.index === a.option)?.label ?? "";
  });
}

export function featureNotice(f: FeatureView): string | null {
  if (f.state === "paused") {
    return f.pause_reason !== undefined && f.pause_reason !== "" ? `Paused: ${f.pause_reason}` : "Paused.";
  }
  if (f.waiting_for_mac === true) return "Waiting for the Mac: a job is running.";
  return null;
}

export const FEATURE_NO_ANSWER_MESSAGE = "Write an answer, or tap one of the options.";

export async function toResult(call: () => Promise<FeatureView>): Promise<Result<{ feature: FeatureView }>> {
  try {
    return { ok: true, feature: await call() };
  } catch (e) {
    return { ok: false, message: describeError(e) };
  }
}

export async function sendFeatureAnswer(
  client: Pick<APIClient, "answerFeature">,
  id: string,
  answer: string
): Promise<Result<{ feature: FeatureView }>> {
  const text = answer.trim();
  if (text === "") return { ok: false, message: FEATURE_NO_ANSWER_MESSAGE };
  return toResult(() => client.answerFeature(id, text));
}

/** FR115: all of a round's answers in one call; nothing is sent unless every question has one. */
export async function sendFeatureRound(
  client: Pick<APIClient, "answerFeatureRound">,
  id: string,
  answers: string[],
  questionCount: number
): Promise<Result<{ feature: FeatureView }>> {
  const trimmed = answers.map((a) => a.trim());
  if (trimmed.length !== questionCount || trimmed.some((a) => a === "")) {
    return { ok: false, message: FEATURE_NO_ANSWER_MESSAGE };
  }
  return toResult(() => client.answerFeatureRound(id, trimmed));
}

export function sendFeatureEnough(
  client: Pick<APIClient, "featureEnough">,
  id: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.featureEnough(id));
}

export function createFeaturePoller(
  client: Pick<APIClient, "getFeature">,
  id: string,
  onUpdate: (r: PollUpdate<FeatureView>) => void,
  opts: { intervalMs?: number; timers?: { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout } } = {}
): { start(): void; stop(): void } {
  return createJobPoller<FeatureView>({
    load: () => client.getFeature(id),
    onUpdate,
    intervalMs: opts.intervalMs,
    timers: opts.timers,
  });
}
