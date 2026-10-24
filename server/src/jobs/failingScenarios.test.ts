import { describe, it, expect } from "bun:test";
import { failingScenarios } from "./failingScenarios";

/**
 * M51zzv-AC1 / FR71: the one shared parser for "which scenario failed" reads both cucumber-js's and behave's failure output.
 */

// Recorded cucumber-js output (shape of a real run): no "Scenario:" keyword in the failure list.
const CUCUMBER_ONE = [
  "$ bun --bun cucumber-js",
  ".....F",
  "",
  "Failed scenarios:",
  "  1) Greet a person with a title # features/greet.feature:7",
  '       Then the greeting is "Hello, Dr Ken!" # features/steps/greet.steps.ts:16',
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + 'Hello, Ken!'",
  "           - 'Hello, Dr Ken!'",
  "",
  "2 scenarios (1 failed, 1 passed)",
  "6 steps (1 failed, 5 passed)",
].join("\n");

const CUCUMBER_MANY = [
  "$ bun --bun cucumber-js --name ^Shout at Ann$ --name ^Shout again$ --name ^Whisper$",
  "F.F",
  "",
  "Failed scenarios:",
  "  1) Shout at Ann # features/job-1.feature:3",
  '       Then the greeting shouts "HELLO, ANN!" # features/steps/shout.steps.ts:4',
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + 'HELLO, Ann!'",
  "           - 'HELLO, ANN!'",
  "  2) Whisper # features/job-1.feature:11",
  '       Then the greeting whispers "hello, ann" # features/steps/shout.steps.ts:9',
  "           AssertionError [ERR_ASSERTION]: boom",
  "",
  "3 scenarios (2 failed, 1 passed)",
].join("\n");

const BEHAVE_MANY = [
  "Failing scenarios:",
  "  features/greet.feature:7  Greet with a title",
  "  features/greet.feature:12  Greet in a loud voice",
  "",
  "0 features passed, 1 failed, 0 skipped",
  "1 scenario passed, 2 failed, 0 skipped",
].join("\n");

describe("failingScenarios: the shared parser", () => {
  it("reads cucumber-js's `N) <name> # file:line` list", () => {
    expect(failingScenarios(CUCUMBER_ONE, ["Greet a person with a title", "Greet nobody"])).toEqual(["Greet a person with a title"]);
  });

  it("reads every failing scenario of a multi-scenario TypeScript failure, and only those", () => {
    const names = ["Shout at Ann", "Shout again", "Whisper"];
    expect(failingScenarios(CUCUMBER_MANY, names)).toEqual(["Shout at Ann", "Whisper"]);
  });

  it("still reads the older `N) Scenario: <name> # file:line` form", () => {
    expect(failingScenarios("  1) Scenario: Shout at Ann # f.feature:3\n  2) Scenario Outline: Whisper # f.feature:9", ["Shout at Ann", "Whisper", "Other"])).toEqual(["Shout at Ann", "Whisper"]);
  });

  it("reads behave's Failing scenarios block", () => {
    expect(failingScenarios(BEHAVE_MANY, ["Greet with a title", "Greet in a loud voice", "Greet nobody"])).toEqual(["Greet with a title", "Greet in a loud voice"]);
  });

  it("ignores names that are not among the task's scenarios", () => {
    expect(failingScenarios(CUCUMBER_MANY, ["Shout again", "Another"])).toEqual([]);
  });

  it("falls back to the one scenario of a single-scenario task, and is empty when several are unknown", () => {
    expect(failingScenarios("something broke", ["Only one"])).toEqual(["Only one"]);
    expect(failingScenarios("something broke", ["A", "B"])).toEqual([]);
  });
});
