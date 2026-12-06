import { describe, it, expect } from "bun:test";
import { parseDisputeVerdict, disputeReviewDecidedDetail, disputeDecidedDetail, redRule, ruleFeedback, ruleReason } from "./redRules";

// FR223 (second part): the review model's dispute verdict, its three event details and its row in the rules table.

describe("parseDisputeVerdict", () => {
  it("reads a wrong and a right verdict with its reason", () => {
    expect(parseDisputeVerdict('{"verdict":"wrong","reason":"it reads a file nobody makes"}')).toEqual({ verdict: "wrong", reason: "it reads a file nobody makes" });
    expect(parseDisputeVerdict('  {"verdict": "right", "reason": "a correct greet passes"}\n')).toEqual({ verdict: "right", reason: "a correct greet passes" });
  });
  it("returns null for text that is not JSON, another verdict, or a missing or empty reason", () => {
    expect(parseDisputeVerdict("not json")).toBeNull();
    expect(parseDisputeVerdict("")).toBeNull();
    expect(parseDisputeVerdict('["wrong"]')).toBeNull();
    expect(parseDisputeVerdict('{"verdict":"maybe","reason":"x"}')).toBeNull();
    expect(parseDisputeVerdict('{"reason":"x"}')).toBeNull();
    expect(parseDisputeVerdict('{"verdict":"wrong"}')).toBeNull();
    expect(parseDisputeVerdict('{"verdict":"wrong","reason":"   "}')).toBeNull();
    expect(parseDisputeVerdict('{"verdict":"wrong","reason":7}')).toBeNull();
  });
});

describe("disputeReviewDecidedDetail", () => {
  it("writes the three exact formats", () => {
    const wrongText = "wrong: the test is unlocked and a new red test is written for the same scenario";
    expect(disputeReviewDecidedDetail(2, "src/a.test.ts", { verdict: "wrong", reason: "r1" })).toBe(`task 2: the dispute of the locked test src/a.test.ts was decided by review model (${wrongText}): r1`);
    expect(disputeReviewDecidedDetail(2, "src/a.test.ts", { verdict: "right", reason: "r2" })).toBe("task 2: the dispute of the locked test src/a.test.ts was decided by review model (right: the test stays locked): r2");
    expect(disputeReviewDecidedDetail(2, "src/a.test.ts", "unreadable")).toBe("task 2: the dispute of the locked test src/a.test.ts was decided by review model (unreadable verdict: the test stays locked)");
  });
  it("leaves disputeDecidedDetail as it was", () => {
    expect(disputeDecidedDetail(1, "p.ts", null)).toBe("task 1: the dispute of the locked test p.ts was decided by none (undecided: the test stays locked)");
    expect(disputeDecidedDetail(1, "p.ts", { rule: "dispute-reads-outside", reason: "x" })).toContain("decided by dispute-reads-outside (wrong: the test is unlocked");
  });
});

describe("the dispute-review-model row", () => {
  it("exists with a plain reason and a feedback builder", () => {
    const row = redRule("dispute-review-model");
    expect(row).toBeDefined();
    expect(row!.module).toBe("redDispute");
    expect(row!.detects.trim()).not.toBe("");
    expect(typeof row!.reason).toBe("function");
    expect(ruleReason("dispute-review-model", "src/a.test.ts", "it asks too much")).toContain("src/a.test.ts");
    expect(ruleFeedback("dispute-review-model", "src/a.test.ts", "review model", "it asks too much.")).toBe(
      "The locked test src/a.test.ts was found wrong (review model): it asks too much. Write a new red test for the same scenario that avoids this."
    );
  });
});
