import { describe, it, expect } from "bun:test";
import { usesRedGreen, isKeepsWorkingOnlyTask } from "./taskRedGreen";
import type { PlannedTask } from "./taskPlan";

// FR199 (2): a task whose scenarios are all approved keeps-working scenarios is not a red/green task.
const task = (over: Partial<PlannedTask>): PlannedTask => ({ goal: "g", files: ["src/a.ts"], unit_test_command: "bun test src/a.test.ts", scenarios: ["A keeps"], test_file: "src/a.test.ts", ...over });
const keeps = new Set(["A keeps", "B keeps"]);

describe("usesRedGreen with the approved keeps-working names (FR199 (2))", () => {
  it("is false when every scenario the task names is a keeps-working one (set or array)", () => {
    expect(usesRedGreen("red_green", task({}), keeps)).toBe(false);
    expect(usesRedGreen("red_green", task({ scenarios: ["A keeps", "B keeps"] }), ["A keeps", "B keeps"])).toBe(false);
  });
  it("is today's value when no names are given", () => {
    expect(usesRedGreen("red_green", task({}))).toBe(true);
  });
  it("is today's value when the task also names a new scenario", () => {
    expect(usesRedGreen("red_green", task({ scenarios: ["A keeps", "New one"] }), keeps)).toBe(true);
  });
  it("is today's value when the task names no scenario", () => {
    expect(usesRedGreen("red_green", task({ scenarios: [] }), keeps)).toBe(true);
  });
  it("is false for a job without the red/green rule, as today", () => {
    expect(usesRedGreen(undefined, task({}), keeps)).toBe(false);
    expect(usesRedGreen(undefined, task({ scenarios: ["New one"] }), keeps)).toBe(false);
  });
});

describe("isKeepsWorkingOnlyTask", () => {
  it("needs at least one scenario and every one in the names", () => {
    expect(isKeepsWorkingOnlyTask(task({}), keeps)).toBe(true);
    expect(isKeepsWorkingOnlyTask(task({ scenarios: [] }), keeps)).toBe(false);
    expect(isKeepsWorkingOnlyTask(task({ scenarios: ["A keeps", "New one"] }), keeps)).toBe(false);
    expect(isKeepsWorkingOnlyTask(task({}), undefined)).toBe(false);
  });
});
