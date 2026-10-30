import { describe, it, expect } from "bun:test";
import { resultMark, signOffLabels, type SignOffModel } from "@/ui/jobsScreen";

function model(scenarios: boolean[], checks: number[]): SignOffModel {
  return {
    scenarios: scenarios.map((passed, i) => ({ name: `s${i}`, passed, line: `s${i}` })),
    checks: checks.map((exitStatus, i) => ({ command: `c${i}`, exitStatus, line: `c${i}` })),
    files: [],
  };
}

describe("M63zd-AC2: signOffLabels", () => {
  it("M63zd-AC2: all passed uses the short wording", () => {
    expect(signOffLabels(model([true, true], [0]))).toEqual({
      scenarios: "SCENARIOS · 2 PASSED",
      checks: "PROJECT CHECKS · 1 PASSED",
    });
  });
  it("M63zd-AC2: some failed uses the n OF m wording", () => {
    expect(signOffLabels(model([true, false, true], [0, 1]))).toEqual({
      scenarios: "SCENARIOS · 2 OF 3 PASSED",
      checks: "PROJECT CHECKS · 1 OF 2 PASSED",
    });
  });
  it("M63zd-AC2: zero-length lists give zero passed", () => {
    expect(signOffLabels(model([], []))).toEqual({
      scenarios: "SCENARIOS · 0 PASSED",
      checks: "PROJECT CHECKS · 0 PASSED",
    });
  });
  it("M63zd-AC2: resultMark is a tick or a cross", () => {
    expect(resultMark(true)).toBe("✓");
    expect(resultMark(false)).toBe("✕");
  });
});
