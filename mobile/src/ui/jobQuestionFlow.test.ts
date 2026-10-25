/**
 * M51zzze-T1: the job screen's one-question-at-a-time flow (FR92), as pure logic.
 */

import { describe, it, expect } from "bun:test";
import type { JobAnswerInput, JobView } from "@shared/api";
import { ServerError } from "@/api/client";
import { describeError } from "@/api/errorMessages";
import { answerFromTap, answerFromText, submitAnswers, type PendingQuestion } from "./jobsScreen";
import {
  answersToSend,
  backQuestion,
  editAnswer,
  nextFromTyped,
  questionFlowView,
  recordAnswer,
  sendFailed,
  startQuestionFlow,
  typeAnswer,
  type QuestionFlow,
} from "./jobQuestionFlow";

const q = (index: number, text: string): PendingQuestion => ({
  index,
  text,
  options: [
    { index: 0, label: `${text}-a`, suggested: false },
    { index: 1, label: `${text}-b`, suggested: true },
  ],
});
const three = [q(0, "Q0"), q(1, "Q1"), q(2, "Q2")];

/** Verbatim copy of today's screen loop (job/[id].tsx handleSend before FR92). */
function oldScreenAnswers(
  questions: PendingQuestion[],
  taps: Record<number, JobAnswerInput>,
  typed: Record<number, string>
): JobAnswerInput[] {
  const answers: JobAnswerInput[] = [];
  for (const qq of questions) {
    const text = answerFromText(qq.index, typed[qq.index] ?? "");
    const given = text ?? taps[qq.index];
    if (given) answers.push(given);
  }
  return answers;
}

function fakeClient(fail = false) {
  const calls: unknown[][] = [];
  return {
    calls,
    client: {
      answerJob: async (...a: unknown[]) => {
        calls.push(a);
        if (fail) throw new ServerError("invalid_answers");
        return { id: "j1" } as unknown as JobView;
      },
    },
  };
}

/** An option tap, built the way the screen builds it. */
function tapOption(questions: PendingQuestion[], flow: QuestionFlow, optionIndex: number): QuestionFlow {
  return recordAnswer(questions, flow, answerFromTap(questions[flow.step].index, optionIndex));
}

/** Next on the typed box, built the way the screen builds it. */
function next(questions: PendingQuestion[], flow: QuestionFlow): QuestionFlow {
  const index = questions[flow.step].index;
  return nextFromTyped(questions, flow, answerFromText(index, flow.typed[index] ?? ""));
}

/** Send, driven the way the screen's Send handler drives it. */
async function send(
  client: { answerJob: (...a: never[]) => Promise<JobView> },
  jobId: string,
  questions: PendingQuestion[],
  flow: QuestionFlow
) {
  const result = await submitAnswers(
    client as never,
    jobId,
    answersToSend(questions, flow),
    questions.map((qq) => qq.index)
  );
  return { result, flow: result.ok ? startQuestionFlow() : sendFailed(flow, result.message) };
}

function viewQ(questions: PendingQuestion[], flow: QuestionFlow) {
  const v = questionFlowView(questions, flow);
  if (v.kind !== "question") throw new Error("expected a question");
  return v;
}

describe("M51zzze-AC1 one question at a time", () => {
  it("shows only question 1 first, with Question 1 of N", () => {
    const v = viewQ(three, startQuestionFlow());
    expect(v.position).toBe("Question 1 of 3");
    expect(v.question.text).toBe("Q0");
    expect(v.canBack).toBe(false);
  });

  it("tapping an option records it and moves to the next question", () => {
    const f = tapOption(three, startQuestionFlow(), 1);
    expect(f.taps[0]).toEqual(answerFromTap(0, 1));
    const v = viewQ(three, f);
    expect(v.position).toBe("Question 2 of 3");
    expect(v.question.text).toBe("Q1");
  });

  it("typing an answer and tapping Next records it and moves on", () => {
    let f = typeAnswer(startQuestionFlow(), 0, "  my own ");
    expect(viewQ(three, f).nextEnabled).toBe(true);
    expect(viewQ(three, f).position).toBe("Question 1 of 3");
    f = next(three, f);
    expect(viewQ(three, f).position).toBe("Question 2 of 3");
    expect(answersToSend(three, f)).toEqual([answerFromText(0, "my own")!]);
  });

  it("Next is not usable while the box is empty or blank", () => {
    const start = startQuestionFlow();
    expect(viewQ(three, start).nextEnabled).toBe(false);
    expect(next(three, start)).toEqual(start);
    const blank = typeAnswer(start, 0, "   ");
    expect(viewQ(three, blank).nextEnabled).toBe(false);
    expect(next(three, blank)).toEqual(blank);
  });
});

describe("M51zzze-AC2 Back", () => {
  it("Back from question 2 shows the earlier tapped answer selected", () => {
    const f = backQuestion(tapOption(three, startQuestionFlow(), 1));
    const v = viewQ(three, f);
    expect(v.position).toBe("Question 1 of 3");
    expect(v.options.map((o) => o.selected)).toEqual([false, true]);
  });

  it("Back shows an earlier typed answer in the box", () => {
    let f = next(three, typeAnswer(startQuestionFlow(), 0, "hello"));
    f = backQuestion(f);
    expect(viewQ(three, f).typed).toBe("hello");
    expect(viewQ(three, f).options.every((o) => !o.selected)).toBe(true);
  });

  it("Back is not below question 1", () => {
    expect(backQuestion(startQuestionFlow()).step).toBe(0);
  });

  it("Back from the check page returns to the last question with its answer", () => {
    let f = startQuestionFlow();
    for (let i = 0; i < 3; i++) f = tapOption(three, f, 0);
    expect(questionFlowView(three, f).kind).toBe("check");
    f = backQuestion(f);
    const v = viewQ(three, f);
    expect(v.position).toBe("Question 3 of 3");
    expect(v.options[0].selected).toBe(true);
    expect(v.canBack).toBe(true);
  });

  it("answering again moves forward again and the changed answer is the one sent", () => {
    let f = tapOption(three, startQuestionFlow(), 0);
    f = backQuestion(f);
    f = tapOption(three, f, 1);
    expect(viewQ(three, f).position).toBe("Question 2 of 3");
    f = tapOption(three, f, 0);
    f = tapOption(three, f, 0);
    expect(answersToSend(three, f)).toEqual([answerFromTap(0, 1), answerFromTap(1, 0), answerFromTap(2, 0)]);
  });

  it("a typed answer replaces an earlier tap and a tap replaces earlier typed text", () => {
    let f = tapOption(three, startQuestionFlow(), 0);
    f = next(three, typeAnswer(backQuestion(f), 0, "typed"));
    expect(answersToSend(three, f)[0]).toEqual({ question: 0, text: "typed" });
    f = tapOption(three, backQuestion(f), 1);
    expect(answersToSend(three, f)[0]).toEqual(answerFromTap(0, 1));
    expect(f.typed[0] ?? "").toBe("");
  });
});

describe("M51zzze-AC3 check page", () => {
  it("lists every question with its answer after the last question", () => {
    let f = tapOption(three, startQuestionFlow(), 1);
    f = next(three, typeAnswer(f, 1, "free text"));
    f = tapOption(three, f, 0);
    const v = questionFlowView(three, f);
    if (v.kind !== "check") throw new Error("expected check page");
    expect(v.rows.map((r) => [r.position, r.questionText, r.answerLabel, r.step])).toEqual([
      ["Question 1 of 3", "Q0", "Q0-b (suggested)", 0],
      ["Question 2 of 3", "Q1", "free text", 1],
      ["Question 3 of 3", "Q2", "Q2-a", 2],
    ]);
    expect(v.canBack).toBe(true);
    expect(v.sendError).toBeNull();
  });

  it("a single-question job also goes to the check page", () => {
    const one = [q(4, "Only")];
    expect(viewQ(one, startQuestionFlow()).position).toBe("Question 1 of 1");
    const f = tapOption(one, startQuestionFlow(), 0);
    const v = questionFlowView(one, f);
    if (v.kind !== "check") throw new Error("expected check page");
    expect(v.rows.length).toBe(1);
    expect(v.rows[0].answerLabel).toBe("Only-a");
  });

  it("a way back changes any answer from the check page", () => {
    let f = startQuestionFlow();
    for (let i = 0; i < 3; i++) f = tapOption(three, f, 0);
    f = editAnswer(f, 1);
    const v = viewQ(three, f);
    expect(v.position).toBe("Question 2 of 3");
    expect(v.options[0].selected).toBe(true);
  });

  it("nothing is sent to the Mac before Send", async () => {
    const { calls, client } = fakeClient();
    let f = startQuestionFlow();
    f = typeAnswer(f, 0, "x");
    f = next(three, f);
    f = backQuestion(f);
    f = tapOption(three, f, 1);
    f = tapOption(three, f, 0);
    f = tapOption(three, f, 0);
    questionFlowView(three, f);
    f = editAnswer(f, 0);
    f = tapOption(three, f, 0);
    expect(calls.length).toBe(0);
    const sent = await send(client, "j1", three, f);
    expect(sent.result.ok).toBe(true);
    expect(calls.length).toBe(1);
  });
});

describe("M51zzze-AC4 Send", () => {
  it("submits all answers in one request, the same content as today's screen", async () => {
    const { calls, client } = fakeClient();
    let f = tapOption(three, startQuestionFlow(), 1);
    f = next(three, typeAnswer(f, 1, " typed "));
    f = tapOption(three, f, 0);
    const sent = await send(client, "j1", three, f);
    expect(calls).toEqual([["j1", oldScreenAnswers(three, f.taps, f.typed)]]);
    expect(calls[0][1]).toEqual([answerFromTap(0, 1), answerFromText(1, "typed")!, answerFromTap(2, 0)]);
    expect(sent.flow).toEqual(startQuestionFlow());
  });

  it("answersToSend equals today's loop for mixed tap / typed / tap-then-typed choices", () => {
    const taps: Record<number, JobAnswerInput> = { 0: answerFromTap(0, 1), 1: answerFromTap(1, 0) };
    const typed: Record<number, string> = { 1: "override", 2: "only typed" };
    const flow: QuestionFlow = { step: 3, taps, typed, sendError: null };
    expect(answersToSend(three, flow)).toEqual(oldScreenAnswers(three, taps, typed));
    expect(answersToSend(three, flow)).toEqual([
      answerFromTap(0, 1),
      { question: 1, text: "override" },
      { question: 2, text: "only typed" },
    ]);
  });

  it("a failed Send keeps the answers and the check page and shows the error", async () => {
    const { calls, client } = fakeClient(true);
    let f = startQuestionFlow();
    for (let i = 0; i < 3; i++) f = tapOption(three, f, 1);
    const sent = await send(client, "j1", three, f);
    expect(sent.result.ok).toBe(false);
    expect(calls.length).toBe(1);
    expect(sent.flow.step).toBe(3);
    expect(sent.flow.taps).toEqual(f.taps);
    const expected = describeError(new ServerError("invalid_answers"));
    const v = questionFlowView(three, sent.flow);
    if (v.kind !== "check") throw new Error("expected check page");
    expect(v.sendError).toBe(expected);
    expect(answersToSend(three, sent.flow)).toEqual(answersToSend(three, f));
  });
});

describe("M51zzze-AC1/AC4 answers belong to the question on screen", () => {
  it("an answer for a different question is ignored", () => {
    const start = startQuestionFlow();
    expect(recordAnswer(three, start, answerFromTap(2, 0))).toEqual(start);
    expect(nextFromTyped(three, start, answerFromText(1, "x"))).toEqual(start);
    expect(nextFromTyped(three, start, null)).toEqual(start);
  });

  it("after a failed Send, changing an answer clears the error", () => {
    let f = startQuestionFlow();
    for (let i = 0; i < 3; i++) f = tapOption(three, f, 0);
    f = sendFailed(f, "nope");
    expect(f.step).toBe(3);
    f = tapOption(three, editAnswer(f, 0), 1);
    expect(f.sendError).toBeNull();
    expect(answersToSend(three, f)[0]).toEqual(answerFromTap(0, 1));
  });
});
