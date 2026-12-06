import { describe, it, expect } from "bun:test";
import { offLimitsAllowedFile, offLimitsDecisionDetail, offLimitsDecisionOpenedFor, parseOffLimitsVerdict } from "./offLimitsDecision";

// FR243 (4): the review model's allow/keep decision for an off-limits block the known repairs did not clear.

describe("parseOffLimitsVerdict", () => {
  it("reads allow and keep with a reason, plain", () => {
    expect(parseOffLimitsVerdict('{"verdict":"allow","reason":"the file is wrong"}')).toEqual({ verdict: "allow", reason: "the file is wrong" });
    expect(parseOffLimitsVerdict(' {"verdict": "keep", "reason": " the code is at fault "} ')).toEqual({ verdict: "keep", reason: "the code is at fault" });
  });
  it("reads a reply inside a json fence and a verdict in any case", () => {
    expect(parseOffLimitsVerdict('```json\n{"verdict":"allow","reason":"r"}\n```')).toEqual({ verdict: "allow", reason: "r" });
    expect(parseOffLimitsVerdict('```\n{"verdict":"KEEP","reason":"r"}\n```')).toEqual({ verdict: "keep", reason: "r" });
  });
  it("rejects a missing or empty reason, other verdicts, non-JSON and empty", () => {
    expect(parseOffLimitsVerdict('{"verdict":"allow"}')).toBeNull();
    expect(parseOffLimitsVerdict('{"verdict":"allow","reason":"  "}')).toBeNull();
    expect(parseOffLimitsVerdict('{"verdict":"maybe","reason":"r"}')).toBeNull();
    expect(parseOffLimitsVerdict('{"verdict":"wrong","reason":"r"}')).toBeNull();
    expect(parseOffLimitsVerdict("sure")).toBeNull();
    expect(parseOffLimitsVerdict('["allow"]')).toBeNull();
    expect(parseOffLimitsVerdict("")).toBeNull();
  });
});

describe("offLimitsDecisionDetail", () => {
  it("formats a readable decision", () => {
    expect(offLimitsDecisionDetail(2, "tsconfig.json", "green", { verdict: "allow", reason: "it is wrong" })).toBe(
      "task 2: decided by the review model on tsconfig.json (green check): allow: it is wrong",
    );
    expect(offLimitsDecisionDetail(1, "src/a.test.ts", "green", { verdict: "keep", reason: "fine" })).toBe(
      "task 1: decided by the review model on src/a.test.ts (green check): keep: fine",
    );
  });
  it("formats an unreadable answer as keep", () => {
    expect(offLimitsDecisionDetail(1, "tsconfig.json", "green", "unreadable", "the reply is not a readable verdict")).toBe(
      "task 1: decided by the review model on tsconfig.json (green check): keep (unreadable answer): the reply is not a readable verdict",
    );
  });
});

describe("offLimitsDecisionOpenedFor", () => {
  const dec = { kind: "off_limits_decision", detail: "task 2: decided by the review model on x (green check): keep: r" };
  const dispute = { kind: "red_test_dispute", detail: "task 3: green attempts 1 and 2 failed the same way against the locked test t: s" };
  it("is true for an off_limits_decision of the task", () => {
    expect(offLimitsDecisionOpenedFor([dec], 2)).toBe(true);
  });
  it("is true for a red_test_dispute of the task (shared budget)", () => {
    expect(offLimitsDecisionOpenedFor([dispute], 3)).toBe(true);
  });
  it("is false for other tasks, other kinds and no events", () => {
    expect(offLimitsDecisionOpenedFor([dec, dispute], 1)).toBe(false);
    expect(offLimitsDecisionOpenedFor([{ kind: "off_limits_block", detail: "task 2: x" }], 2)).toBe(false);
    expect(offLimitsDecisionOpenedFor([{ kind: "off_limits_decision", detail: "task 12: x" }], 2)).toBe(false);
    expect(offLimitsDecisionOpenedFor([], 1)).toBe(false);
  });
});

describe("offLimitsAllowedFile (FR243 (4))", () => {
  const allow = (n: number, file: string, reason = "the option is wrong") => ({ kind: "off_limits_decision", detail: offLimitsDecisionDetail(n, file, "green", { verdict: "allow", reason }) });
  it("is the file of the task's allow decision", () => {
    expect(offLimitsAllowedFile([allow(1, "tsconfig.json")], 1)).toBe("tsconfig.json");
    expect(offLimitsAllowedFile([{ kind: "task_retry", detail: "task 2: x" }, allow(2, "config/my app.json", "it (green check): allow: says so")], 2)).toBe("config/my app.json");
  });
  it("is null for the locked red test, a keep, an unreadable answer, another task, another kind and no events", () => {
    expect(offLimitsAllowedFile([allow(1, "src/loud.test.ts")], 1, "src/loud.test.ts")).toBeNull();
    expect(offLimitsAllowedFile([{ kind: "off_limits_decision", detail: offLimitsDecisionDetail(1, "tsconfig.json", "green", { verdict: "keep", reason: "r" }) }], 1)).toBeNull();
    expect(offLimitsAllowedFile([{ kind: "off_limits_decision", detail: offLimitsDecisionDetail(1, "tsconfig.json", "green", "unreadable") }], 1)).toBeNull();
    expect(offLimitsAllowedFile([allow(1, "tsconfig.json")], 2)).toBeNull();
    expect(offLimitsAllowedFile([allow(12, "tsconfig.json")], 1)).toBeNull();
    expect(offLimitsAllowedFile([{ kind: "off_limits_block", detail: "task 1: decided by the review model on tsconfig.json (green check): allow: r" }], 1)).toBeNull();
    expect(offLimitsAllowedFile([], 1)).toBeNull();
  });
});
