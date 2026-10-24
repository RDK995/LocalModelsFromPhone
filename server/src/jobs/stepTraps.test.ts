import { describe, it, expect } from "bun:test";
import { findStepTraps, stepTrapReason } from "./stepTraps";
import { stepParameterProblems, stepParameterReason } from "./stepParameters";

const FEATURE = `Feature: Greeting
  Scenario: Shout
    Given the name "Ann"
    When I greet them
    Then the greeting shouts "HELLO, ANN!"
    And the count is 3
`;
const py = (text: string, features: string[] = [FEATURE]) => findStepTraps({ language: "python", files: [{ path: "features/steps/s.py", text }], featureTexts: features });
const ts = (text: string, features: string[] = [FEATURE]) => findStepTraps({ language: "typescript", files: [{ path: "features/steps/s.steps.ts", text }], featureTexts: features });

describe("M51zzt: known-trap check, Python trap (1)", () => {
  it("flags more parameters than placeholders, naming file, step and trap", () => {
    const t = py('@then(\'the greeting shouts "{expected}"\')\ndef step(context, expected, extra):\n    pass\n');
    expect(t).toEqual([
      { trap: 1, file: "features/steps/s.py", step: "@then('the greeting shouts \"{expected}\"')", detail: "its function takes 2 parameters after context but the pattern supplies 1" },
    ]);
    const reason = stepTrapReason(t);
    expect(reason).toContain("features/steps/s.py");
    expect(reason).toContain("trap (1)");
    expect(reason).toContain("takes 2 parameters after context but the pattern supplies 1");
    expect(reason).toEndWith("The feature cannot change.");
  });
  it("leaves correct and unreadable shapes alone", () => {
    expect(py('@then(\'shouts "{expected}"\')\ndef step(context, expected: str) -> None:\n    pass\n')).toEqual([]);
    expect(py('@when("I greet")\ndef step(context):\n    pass\n')).toEqual([]);
    expect(py('@then("x {n:d} y {m}")\ndef step(context, n: int,\n         m: str) -> None:\n    pass\n')).toEqual([]);
    expect(py('@then("x")\ndef step(context, *args):\n    pass\n')).toEqual([]);
    expect(py('@then("x")\ndef step(context, a=1):\n    pass\n')).toEqual([]);
    expect(py('use_step_matcher("re")\n@then("x")\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then(f"x {y}")\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then(PATTERN)\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then("x {a}")\n@then("y {a}")\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then("x {{y}}")\ndef step(context, a):\n    pass\n')).toEqual([]);
  });
});

describe("M51zzt: TypeScript trap (1) keeps M51zzd and now names the file", () => {
  it("the reason names the file when file names are given", () => {
    const p = stepParameterProblems(['Then("a", (x: string) => {});'], "typescript", [], ["features/steps/a.steps.ts"]);
    expect(p).toEqual([{ keyword: "Then", pattern: "a", declared: 1, supplied: 0, file: "features/steps/a.steps.ts" }]);
    expect(stepParameterReason(p)).toContain('in features/steps/a.steps.ts: Then("a"): its function declares 1 parameter but its Cucumber expression supplies 0');
  });
  it("findStepTraps does not repeat it", () => {
    expect(ts('Then("a", (x: string) => {});')).toEqual([]);
  });
});

describe("M51zzt: trap (2), a {string} where the scenarios have no quoted text", () => {
  it("flags it", () => {
    const t = ts('Then("the count is {string}", (n: string) => {});');
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ trap: 2, file: "features/steps/s.steps.ts", step: 'Then("the count is {string}")' });
    expect(t[0].detail).toContain("the count is 3");
    expect(stepTrapReason(t)).toContain("trap (2)");
  });
  it("leaves correct shapes alone", () => {
    expect(ts('Then("the greeting shouts {string}", (n: string) => {});')).toEqual([]);
    expect(ts('Then("the count is {int}", (n: number) => {});')).toEqual([]);
    expect(ts('Then("something else {string}", (n: string) => {});')).toEqual([]); // fits no approved sentence
    expect(ts('Then("the count is {string}", (n: string) => {});', [])).toEqual([]);
    expect(ts('Then("the count is (a|b) {string}", (n: string) => {});')).toEqual([]);
  });
  it("does not apply to Python", () => {
    expect(py('@then("the count is {string}")\ndef step(context, string):\n    pass\n')).toEqual([]);
  });
});

describe("M51zzt: trap (5), a pattern that fits every sentence", () => {
  it("flags a lone placeholder in both languages", () => {
    expect(py('@then("{step}")\ndef step(context, step):\n    pass\n').map((t) => t.trap)).toEqual([5]);
    expect(py('@given("{}")\ndef step(context, a):\n    pass\n').map((t) => t.trap)).toEqual([5]);
    expect(ts('Then("{string}", (s: string) => {});').map((t) => t.trap)).toEqual([5]);
    expect(ts('When("{}", (s: string) => {});').map((t) => t.trap)).toEqual([5]);
  });
  it("flags a catch-all regex", () => {
    expect(ts("Then(/^(.*)$/, (s: string) => {});").map((t) => t.trap)).toEqual([5]);
    expect(ts("Then(/.*/, (s: string) => {});").map((t) => t.trap)).toEqual([5]);
    expect(py('use_step_matcher("re")\n@then("(.*)")\ndef step(context, a):\n    pass\n').map((t) => t.trap)).toEqual([5]);
  });
  it("leaves real patterns alone", () => {
    expect(ts('Then("the farewell is {string}", (s: string) => {});')).toEqual([]);
    expect(ts("Then(/^the farewell is (.*)$/, (s: string) => {});")).toEqual([]);
    expect(py('@then("the farewell is {x}")\ndef step(context, x):\n    pass\n')).toEqual([]);
    expect(py('@then(".*")\ndef step(context):\n    pass\n')).toEqual([]); // literal text under the default matcher
  });
});
