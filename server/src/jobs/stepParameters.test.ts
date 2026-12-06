import { describe, expect, it } from "bun:test";
import { stepParameterProblems, stepParameterReason } from "./stepParameters";

const check = (code: string, features: string[] = [], language: "typescript" | "python" = "typescript") => stepParameterProblems([code], language, features);

describe("stepParameterProblems (M51zzd-AC2)", () => {
  it("refuses a function with a parameter for step text with no placeholder (M51zzc job 01)", () => {
    const p = check('Then("farewell returns Goodbye, Ken!", (expected: string) => {\n  assert.equal(result, expected);\n});');
    expect(p).toEqual([{ keyword: "Then", pattern: "farewell returns Goodbye, Ken!", declared: 1, supplied: 0 }]);
    expect(stepParameterReason(p)).toContain('Then("farewell returns Goodbye, Ken!"): its function declares 1 parameter but its Cucumber expression supplies 0');
  });
  it("refuses fewer placeholders than parameters, in each function form", () => {
    expect(check('When("I add {int}", (a: number, b: number) => {});')[0]).toMatchObject({ declared: 2, supplied: 1 });
    expect(check('Given("x", async function (a) {});')[0]).toMatchObject({ declared: 1, supplied: 0 });
    expect(check('Given("x", a => {});')[0]).toMatchObject({ declared: 1, supplied: 0 });
    expect(check('Given("x", async (a): Promise<void> => {});')[0]).toMatchObject({ declared: 1, supplied: 0 });
    expect(check('Given("x", { timeout: 1000 }, (a, b) => {});')[0]).toMatchObject({ declared: 2, supplied: 0 });
    expect(check('Given("x \\{y\\}", (a) => {});')[0]).toMatchObject({ declared: 1, supplied: 0, pattern: "x {y}" });
  });
  it("does not refuse parameters that match the expression", () => {
    expect(check('Then("no placeholder", () => {});')).toEqual([]);
    expect(check('Then("is {string}", (v: string) => {});')).toEqual([]);
    expect(check('Then("is {int} and {float} and {word} and {}", (a: number, b: number, c: string, d: string) => {});')).toEqual([]);
    expect(check('Then("is {color}", (c: Record<string, number>) => {});')).toEqual([]);
    expect(check('Then("is {string}", (v: [string, string], w = "a, b") => {});')).toEqual([{ keyword: "Then", pattern: "is {string}", declared: 2, supplied: 1 }]);
    // M51zzc job 01's steps rewritten without the parameter
    expect(check('Then("farewell returns Goodbye, Ken!", () => {\n  assert.equal(result, "Goodbye, Ken!");\n});')).toEqual([]);
  });
  it("leaves alone what it cannot model", () => {
    expect(check("Then(/^a (.*)$/, (a, b) => {});")).toEqual([]);
    expect(check("Then(pattern, (a, b) => {});")).toEqual([]);
    expect(check('Then("a (b) c", (a) => {});')).toEqual([]);
    expect(check('Then("a/b", (a) => {});')).toEqual([]);
    expect(check('Then("a", handler);')).toEqual([]);
    expect(check('Then("a", (...args) => {});')).toEqual([]);
    expect(check('Then("a", function (this: World) {});')).toEqual([]);
    expect(check('Then("a {string}", function (this: World, v: string) {});')).toEqual([]);
  });
  it("counts a `this` parameter as no parameter but still refuses the others", () => {
    expect(check('Then("a", function (this: World, v: string) {});')[0]).toMatchObject({ declared: 1, supplied: 0 });
  });
  it("allows one extra parameter for a data table or a doc string in the feature", () => {
    const table = ["Feature: f", "  Scenario: s", "    Given these users", "      | name |", "      | Ann  |"].join("\n");
    const doc = ["Feature: f", "  Scenario: s", "    Given a text", '      """', "      hello", '      """'].join("\n");
    const fence = ["Feature: f", "  Scenario: s", "    Given a code", "      ```", "      hello", "      ```"].join("\n");
    expect(check('Given("these users", (table) => {});', [table])).toEqual([]);
    expect(check('Given("a text", (text: string) => {});', [doc])).toEqual([]);
    expect(check('Given("a code", (text: string) => {});', [fence])).toEqual([]);
    expect(check('Given("a name {string}", (n: string, table) => {});', ["Feature: f\n  Scenario: s\n    Given a name \"Ann\"\n      | a |\n"])).toEqual([]);
    // only one extra, and only where a matching step has one
    expect(check('Given("these users", (a, b) => {});', [table])[0]).toMatchObject({ declared: 2, supplied: 0 });
    expect(check('Given("these users", (table) => {});', ["Feature: f\n  Scenario: s\n    Given these users\n    When x\n      | a |"])).toHaveLength(1);
    expect(check('Given("a text", (text: string) => {});', [table])).toHaveLength(1);
  });
  it("does not check Python (behave) step files", () => {
    expect(check('@then("farewell")\ndef step(context, expected):\n    pass\n', [], "python")).toEqual([]);
    expect(check('Then("x", (a) => {});', [], "python")).toEqual([]);
  });
});
