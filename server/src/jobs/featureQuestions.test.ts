import { describe, it, expect } from "bun:test";
import { validateFeatureReply } from "./featureQuestions";

const opts = (...suggested: boolean[]) => suggested.map((s, i) => ({ label: `Option ${i + 1}`, suggested: s }));

describe("validateFeatureReply (FR101)", () => {
  it("accepts enough: true", () => {
    expect(validateFeatureReply({ enough: true })).toEqual({ ok: true, enough: true });
  });

  it("accepts a question with 2 to 4 options and exactly one suggested", () => {
    for (const options of [opts(true, false), opts(false, true, false), opts(false, false, false, true)]) {
      expect(validateFeatureReply({ enough: false, questions: [{ question: "Which?", options }] })).toEqual({ ok: true, enough: false, questions: [{ question: "Which?", options }] });
    }
  });

  it("rejects the wrong number of options, suggested ones, and missing parts, without throwing", () => {
    const bad: unknown[] = [
      undefined,
      null,
      "text",
      [],
      {},
      { enough: "yes" },
      { enough: false },
      { enough: false, questions: [{ question: "  ", options: opts(true, false) }] },
      { enough: false, questions: [{ question: "Q?" }] },
      { enough: false, questions: [{ question: "Q?", options: opts(true) }] },
      { enough: false, questions: [{ question: "Q?", options: opts(true, false, false, false, false) }] },
      { enough: false, questions: [{ question: "Q?", options: opts(false, false) }] },
      { enough: false, questions: [{ question: "Q?", options: opts(true, true) }] },
      { enough: false, questions: [{ question: "Q?", options: [{ label: "", suggested: true }, { label: "B", suggested: false }] }] },
      { enough: false, questions: [{ question: "Q?", options: [{ label: "A" }, { label: "B", suggested: true }] }] },
      { enough: false, questions: [{ question: "Q?", options: [null, null] }] },
    ];
    for (const value of bad) {
      const result = validateFeatureReply(value);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.detail.length).toBeGreaterThan(0);
    }
  });
});
