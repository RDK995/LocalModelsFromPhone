import { describe, it, expect } from "bun:test";
import { proposalLineBoxes } from "./jobsScreen";
import { checkStepRow } from "./stepKeywords";
import { chatLook, codingLook } from "./look";

const L = (text: string) => ({ text, isNew: false, label: "" });

describe("M63zd-AC1: proposalLineBoxes", () => {
  it("M63zd-AC1: two scenarios with steps give one box each", () => {
    const lines = [L("Scenario: a — new"), L("Given x"), L("Then y"), L("Scenario: b — new"), L("When z")];
    expect(proposalLineBoxes(lines)).toEqual([
      { kind: "scenario", first: true, last: false },
      { kind: "step", first: false, last: false },
      { kind: "step", first: false, last: true },
      { kind: "scenario", first: true, last: false },
      { kind: "step", first: false, last: true },
    ]);
  });
  it("M63zd-AC1: no headings make all lines one box", () => {
    expect(proposalLineBoxes([L("Given x"), L("Then y")])).toEqual([
      { kind: "step", first: true, last: false },
      { kind: "step", first: false, last: true },
    ]);
  });
  it("M63zd-AC1: fallback shape (headings then flat steps) gives a box per heading, the last holding the steps", () => {
    const lines = [L("Scenario: a — new"), L("Scenario: b — new"), L("Given x"), L("Then y")];
    expect(proposalLineBoxes(lines)).toEqual([
      { kind: "scenario", first: true, last: true },
      { kind: "scenario", first: true, last: false },
      { kind: "step", first: false, last: false },
      { kind: "step", first: false, last: true },
    ]);
  });
  it("M63zd-AC1: a single line is both first and last; no lines gives none", () => {
    expect(proposalLineBoxes([L("Given x")])).toEqual([{ kind: "step", first: true, last: true }]);
    expect(proposalLineBoxes([])).toEqual([]);
  });
});

describe("M63zd-AC1: step word colours in both looks", () => {
  for (const [name, look] of [["chat", chatLook], ["coding", codingLook("ios")]] as const) {
    it(`M63zd-AC1: ${name} look colours And/Given/When/Then`, () => {
      expect(checkStepRow("And x", look).colour).toBe(look.stepAnd);
      expect(checkStepRow("Given x", look).colour).toBe(look.accent);
      expect(checkStepRow("When x", look).colour).toBe(look.warningText);
      expect(checkStepRow("Then x", look).colour).toBe(look.danger);
    });
  }
});
