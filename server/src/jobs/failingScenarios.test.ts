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

// Verbatim recorded output (M51zzc run, job 28cc86f5, `.harness/evidence/M51zzc/records/01-ts-farewell.json` line 377,
// checks[4].output, JSON-decoded): a cucumber-js multi-scenario TypeScript failure, three scenarios failed.
const FAREWELL_THREE_FAILED = [
  "Failed scenarios:",
  "  1) new_with_Ken # features/job-28cc86f5-9fc1-48a9-95d0-0e78a1e3de8c.feature:3",
  "       Then farewell returns Goodbye, Ken! # features/steps/farewell.steps.ts:49",
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + actual - expected",
  "  2) new_with_Alice # features/job-28cc86f5-9fc1-48a9-95d0-0e78a1e3de8c.feature:8",
  "       Then farewell returns Goodbye, Alice! # features/steps/farewell.steps.ts:53",
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + actual - expected",
  "  3) new_with_special_name # features/job-28cc86f5-9fc1-48a9-95d0-0e78a1e3de8c.feature:13",
  "       Then farewell returns Goodbye, O'Brien! # features/steps/farewell.steps.ts:57",
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + actual - expected",
  "3 scenarios (3 failed)",
  "9 steps (6 passed, 3 failed)",
  "error: \"cucumber-js\" exited with code 1",
  "error: script \"scenarios\" exited with code 1",
].join("\n");

// Verbatim recorded output (M51zzf run, job dc4550cc, `.harness/evidence/M51zzf/records/03-ts-greet-hi-impossible.json` line 389,
// checks[13].output, JSON-decoded): a cucumber-js multi-scenario TypeScript failure, two scenarios failed.
const GREET_TWO_FAILED = [
  "Failed scenarios:",
  "  1) greet with World returns Hi greeting # features/job-dc4550cc-3208-4cd0-b649-1fd1d577f8cb.feature:3",
  "       Then greet returns \"Hi, World!\" # features/steps/job-dc4550cc-3208-4cd0-b649-1fd1d577f8cb.steps.ts:35",
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + actual - expected",
  "               + expected - actual",
  "  2) greet with Ken returns Hi greeting # features/job-dc4550cc-3208-4cd0-b649-1fd1d577f8cb.feature:8",
  "       Then greet returns \"Hi, Ken!\" # features/steps/job-dc4550cc-3208-4cd0-b649-1fd1d577f8cb.steps.ts:35",
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + actual - expected",
  "               + expected - actual",
  "2 scenarios (2 failed)",
  "6 steps (4 passed, 2 failed)",
  "error: \"cucumber-js\" exited with code 1",
  "error: script \"scenarios\" exited with code 1",
].join("\n");

// Verbatim recorded behave output (M51zzi try7 run, job 5fccc618, `.harness/evidence/M51zzi/try7/records/05-py-greet-shout.json`
// line 246, proposals[0].checks_sent_back.output, JSON-decoded): the "Failing scenarios:" block and its summary lines.
const BEHAVE_TWO_FAILED = [
  "Failing scenarios:",
  "  features/job-5fccc618-08a7-4bfd-bbac-93be58c541c1.feature:3  new_loud_greeting",
  "  features/job-5fccc618-08a7-4bfd-bbac-93be58c541c1.feature:15  keeps_working_default",
  "",
  "0 features passed, 1 failed, 0 skipped",
  "1 scenario passed, 2 failed, 0 skipped",
  "7 steps passed, 2 failed, 0 skipped",
].join("\n");

// Verbatim recorded behave output (M51-T6 verifier log, `.harness/evidence/M51-T6-verifier.log` line 32, a JSON-decoded
// checks[].output): "Failing scenarios:" followed directly by the summary, with no entry lines.
const BEHAVE_NO_ENTRIES = [
  "Failing scenarios:",
  "0 features passed, 1 failed, 1 skipped",
  "0 scenarios passed, 3 failed, 1 skipped",
  "6 steps passed, 3 failed, 3 skipped",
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

  it("reads every failing scenario of a recorded cucumber-js multi-scenario TypeScript failure (three scenarios)", () => {
    const names = ["new_with_Ken", "new_with_Alice", "new_with_special_name"];
    expect(failingScenarios(FAREWELL_THREE_FAILED, names)).toEqual(["new_with_Ken", "new_with_Alice", "new_with_special_name"]);
  });

  it("reads every failing scenario of a recorded cucumber-js multi-scenario TypeScript failure (two scenarios)", () => {
    const names = ["greet with World returns Hi greeting", "greet with Ken returns Hi greeting"];
    expect(failingScenarios(GREET_TWO_FAILED, names)).toEqual(["greet with World returns Hi greeting", "greet with Ken returns Hi greeting"]);
  });

  it("reads a recorded behave Failing scenarios block, and only the task's failing scenarios", () => {
    const names = ["new_loud_greeting", "new_default_greeting", "keeps_working_default"];
    expect(failingScenarios(BEHAVE_TWO_FAILED, names)).toEqual(["new_loud_greeting", "keeps_working_default"]);
  });

  it("names none for a recorded behave Failing scenarios block with no entry lines when the task has several scenarios", () => {
    const names = ["Generate standard farewell message", "Handle empty string input", "Handle None input"];
    expect(failingScenarios(BEHAVE_NO_ENTRIES, names)).toEqual([]);
  });
});
