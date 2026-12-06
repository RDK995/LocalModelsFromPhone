import { describe, it, expect } from "bun:test";
import type { FeatureQuestionView, FeatureView } from "@shared/api";
import { answerFromTap, answerFromText } from "./jobsScreen";
import {
  backQuestion,
  questionFlowView,
  recordAnswer,
  startQuestionFlow,
  typeAnswer,
  nextFromTyped,
} from "./jobQuestionFlow";
import { roundAnswersToSend, sendFeatureRound, waitingRound } from "./featureScreen";

function feat(over: Partial<FeatureView> = {}): FeatureView {
  return {
    id: "f1",
    project: "p",
    language: "typescript",
    description: "d",
    title: "t",
    state: "waiting_for_you",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const Q = (text: string, answer?: string): FeatureQuestionView => ({
  question: text,
  options: [
    { label: `${text}-A`, suggested: true },
    { label: `${text}-B`, suggested: false },
  ],
  ...(answer !== undefined ? { answer } : {}),
});

const round3 = () => feat({ waiting_round: { round: 2, questions: [Q("one"), Q("two"), Q("three")] } });

describe("M63s-AC1: waitingRound", () => {
  it("maps a 3-question round in order with suggested flags", () => {
    const r = waitingRound(round3());
    expect(r?.round).toBe(2);
    expect(r?.questions.map((q) => q.text)).toEqual(["one", "two", "three"]);
    expect(r?.questions.map((q) => q.index)).toEqual([0, 1, 2]);
    expect(r?.questions[1].options).toEqual([
      { index: 0, label: "two-A", suggested: true },
      { index: 1, label: "two-B", suggested: false },
    ]);
  });
  it("is null unless waiting_for_you", () => {
    expect(waitingRound({ ...round3(), state: "asking" })).toBeNull();
    expect(waitingRound({ ...round3(), state: "planning" })).toBeNull();
    expect(waitingRound(feat({}))).toBeNull();
  });
  it("a legacy feature gives a round of one from the last unanswered question", () => {
    const r = waitingRound(feat({ questions: [Q("old", "x"), Q("last")] }));
    expect(r?.questions.length).toBe(1);
    expect(r?.questions[0]).toEqual({
      index: 0,
      text: "last",
      options: [
        { index: 0, label: "last-A", suggested: true },
        { index: 1, label: "last-B", suggested: false },
      ],
    });
    expect(waitingRound(feat({ questions: [Q("old", "x")] }))).toBeNull();
    expect(waitingRound(feat({ questions: [] }))).toBeNull();
  });
  it("driving jobQuestionFlow gives Question 1 of 3, Back, and a check page", () => {
    const qs = waitingRound(round3())!.questions;
    let flow = startQuestionFlow();
    let v = questionFlowView(qs, flow);
    expect(v.kind === "question" && v.position).toBe("Question 1 of 3");
    flow = recordAnswer(qs, flow, answerFromTap(0, 1));
    v = questionFlowView(qs, flow);
    expect(v.kind === "question" && v.position).toBe("Question 2 of 3");
    flow = backQuestion(flow);
    v = questionFlowView(qs, flow);
    expect(v.kind === "question" && v.position).toBe("Question 1 of 3");
    flow = recordAnswer(qs, flow, answerFromTap(0, 1));
    flow = recordAnswer(qs, flow, answerFromTap(1, 0));
    flow = typeAnswer(flow, 2, "my own");
    flow = nextFromTyped(qs, flow, answerFromText(2, "my own"));
    v = questionFlowView(qs, flow);
    expect(v.kind).toBe("check");
    if (v.kind === "check") {
      expect(v.rows.length).toBe(3);
      expect(v.rows.map((r) => r.questionText)).toEqual(["one", "two", "three"]);
      expect(v.rows[2].answerLabel).toBe("my own");
    }
    expect(roundAnswersToSend(qs, flow)).toEqual(["one-B", "two-A", "my own"]);
  });
  it("roundAnswersToSend leaves out unanswered questions", () => {
    const qs = waitingRound(round3())!.questions;
    const flow = recordAnswer(qs, startQuestionFlow(), answerFromTap(0, 0));
    expect(roundAnswersToSend(qs, flow)).toEqual(["one-A"]);
  });
});

describe("M63s-AC2: sendFeatureRound", () => {
  it("refuses a missing or empty answer without a call", async () => {
    let n = 0;
    const client = { answerFeatureRound: async () => (n++, feat()) };
    expect((await sendFeatureRound(client as never, "f1", ["a", "b"], 3)).ok).toBe(false);
    expect((await sendFeatureRound(client as never, "f1", ["a", "  ", "c"], 3)).ok).toBe(false);
    expect((await sendFeatureRound(client as never, "f1", ["a", "b", "c", "d"], 3)).ok).toBe(false);
    expect(n).toBe(0);
  });
  it("calls once with every answer in order when complete", async () => {
    const calls: unknown[][] = [];
    const returned = feat({ state: "asking" });
    const client = { answerFeatureRound: async (...a: unknown[]) => (calls.push(a), returned) };
    const r = await sendFeatureRound(client as never, "f1", ["one-B", " my own ", "three-A"], 3);
    expect(r).toEqual({ ok: true, feature: returned });
    expect(calls).toEqual([["f1", ["one-B", "my own", "three-A"]]]);
  });
  it("maps a thrown error to a message", async () => {
    const client = {
      answerFeatureRound: async () => {
        throw new Error("boom");
      },
    };
    const r = await sendFeatureRound(client as never, "f1", ["a"], 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message.length).toBeGreaterThan(0);
  });
});
