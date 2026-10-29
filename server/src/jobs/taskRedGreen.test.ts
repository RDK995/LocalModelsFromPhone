import { describe, it, expect } from "bun:test";
import { usesRedGreen } from "./taskRedGreen";
import type { PlannedTask } from "./taskPlan";

const task = (over: Partial<PlannedTask>): PlannedTask => ({ goal: "g", files: ["src/a.ts"], unit_test_command: "bun test src/a.test.ts", scenarios: [], test_file: "src/a.test.ts", ...over });

describe("usesRedGreen (FR118)", () => {
  it("is on for a source task with a test file in a red/green job", () => {
    expect(usesRedGreen("red_green", task({}))).toBe(true);
  });
  it("is off for a job without the rule", () => {
    expect(usesRedGreen(undefined, task({}))).toBe(false);
  });
  it("is off for a config-only task or one without a test file", () => {
    expect(usesRedGreen("red_green", task({ files: ["package.json"], test_file: "" }))).toBe(false);
    expect(usesRedGreen("red_green", task({ test_file: "" }))).toBe(false);
    expect(usesRedGreen("red_green", task({ test_file: undefined }))).toBe(false);
  });
});
