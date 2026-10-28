import { describe, it, expect } from "bun:test";
import { featureQuestionRounds, validateFeatureReply, waitingFeatureRound } from "./featureQuestions";
import type { Feature, FeatureQuestion } from "./featureStore";

/** FR115: a round of questions per call; the record groups the flat question list back into rounds. */

const opts = (n = 2, suggested = 1) => Array.from({ length: n }, (_, i) => ({ label: `O${i}`, suggested: i < suggested }));
const q = (text = "Q?", options = opts()) => ({ question: text, options });
const reply = (questions: unknown[]) => ({ enough: false, questions });

const feature = (state: Feature["state"], questions: FeatureQuestion[]): Feature =>
  ({ id: "f", project: "p", language: "typescript", description: "d", title: "t", state, questions, created_at: "", updated_at: "" }) as Feature;
const fq = (text: string, round?: number, answer?: string): FeatureQuestion => ({ question: text, options: opts(), ...(round ? { round } : {}), ...(answer ? { answer } : {}) });

describe("validateFeatureReply rounds (FR115)", () => {
  it("M63m-AC1: enough is accepted", () => {
    expect(validateFeatureReply({ enough: true })).toEqual({ ok: true, enough: true });
  });
  it("M63m-AC1: rounds of 1 to 5 questions are accepted", () => {
    for (const n of [1, 2, 5]) {
      const r = validateFeatureReply(reply(Array.from({ length: n }, (_, i) => q(`Q${i}?`))));
      expect(r.ok && !r.enough && r.questions.length).toBe(n);
    }
  });
  it("M63m-AC1: 0 or 6 questions are refused with the count", () => {
    expect(validateFeatureReply(reply([]))).toEqual({ ok: false, detail: "there are 0 questions, not 1 to 5" });
    expect(validateFeatureReply(reply(Array.from({ length: 6 }, () => q())))).toEqual({ ok: false, detail: "there are 6 questions, not 1 to 5" });
  });
  it("M63m-AC1: a question failing the form is refused and names its number", () => {
    const one = validateFeatureReply(reply([q(), q("B?", opts(1))]));
    expect(one.ok).toBe(false);
    expect(!one.ok && one.detail).toContain("question 2");
    const none = validateFeatureReply(reply([q("A?", opts(2, 0))]));
    expect(!none.ok && none.detail).toBe("question 1: 0 options are suggested, not exactly one");
    const two = validateFeatureReply(reply([q(), q("B?", opts(3, 2))]));
    expect(!two.ok && two.detail).toBe("question 2: 2 options are suggested, not exactly one");
    expect(validateFeatureReply(reply([q(" ")])).ok).toBe(false);
    expect(validateFeatureReply(reply([q("A?", opts(5))])).ok).toBe(false);
  });
  it("M63m-AC1: the old single-question shape is refused, and nothing throws", () => {
    expect(validateFeatureReply({ enough: false, question: "Q?", options: opts() }).ok).toBe(false);
    for (const v of [null, undefined, 3, "x", [], { enough: false, questions: "no" }, reply([null]), reply([{ question: "Q?" }])]) {
      expect(validateFeatureReply(v).ok).toBe(false);
    }
  });
});

describe("featureQuestionRounds / waitingFeatureRound (FR115)", () => {
  it("M63m-AC4: groups by round value, and a question with no round is its own round", () => {
    const f = feature("waiting_for_you", [fq("a"), fq("b"), fq("c", 3, "x"), fq("d", 3), fq("e", 4)]);
    expect(featureQuestionRounds(f).map((g) => ({ round: g.round, indexes: g.indexes }))).toEqual([
      { round: 1, indexes: [0] },
      { round: 2, indexes: [1] },
      { round: 3, indexes: [2, 3] },
      { round: 4, indexes: [4] },
    ]);
    expect(featureQuestionRounds(feature("asking", [])).length).toBe(0);
  });
  it("M63m-AC4: the waiting round is the last group when it has an unanswered question and the state is waiting_for_you", () => {
    const f = feature("waiting_for_you", [fq("a", 1, "x"), fq("b", 2, "y"), fq("c", 2)]);
    const w = waitingFeatureRound(f);
    expect(w?.round).toBe(2);
    expect(w?.questions.map((x) => x.question)).toEqual(["b", "c"]);
    expect(waitingFeatureRound({ ...f, state: "asking" })).toBeUndefined();
    expect(waitingFeatureRound(feature("waiting_for_you", [fq("a", 1, "x")]))).toBeUndefined();
    expect(waitingFeatureRound(feature("waiting_for_you", [fq("a")]))?.round).toBe(1);
  });
});
