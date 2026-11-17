import { describe, it, expect } from "bun:test";
import { redTestIdClash, scenarioTestIds } from "./redTestIds";

/** M63zzzzzzl T4 (FR249 (4), AC248): a red test's hard-coded test id against the ids the approved scenarios name. */

const WANT = ["delete-button-item1"];
const test = (call: string): string => `import { test } from "bun:test";\ntest("x", () => {\n  ${call};\n});\n`;

describe("redTestIdClash (FR249 (4))", () => {
  it("names the scenario's value when the test's template shares only the first word", () => {
    expect(redTestIdClash(test("screen.getByTestId(`delete-item-${i}`)"), WANT)).toBe("delete-button-item1");
  });

  it("detects the other query spellings", () => {
    for (const q of ["queryByTestId", "findByTestId", "getAllByTestId", "queryAllByTestId", "findAllByTestId"]) {
      expect(redTestIdClash(test(`screen.${q}("delete-item-1")`), WANT)).toBe("delete-button-item1");
    }
  });

  it("detects a data-testid selector", () => {
    expect(redTestIdClash(test(`container.querySelector('[data-testid="delete-item-1"]')`), WANT)).toBe("delete-button-item1");
    expect(redTestIdClash(test('container.querySelector(`[data-testid=delete-item-${i}]`)'), WANT)).toBe("delete-button-item1");
  });

  it("keeps today's path for an id equal to a scenario value", () => {
    expect(redTestIdClash(test('screen.getByTestId("delete-button-item1")'), WANT)).toBeNull();
  });

  it("keeps today's path for a template whose form matches a scenario value", () => {
    expect(redTestIdClash(test("screen.getByTestId(`delete-button-item${n}`)"), WANT)).toBeNull();
  });

  it("keeps today's path when the first word differs", () => {
    expect(redTestIdClash(test('screen.getByTestId("remove-item-1")'), WANT)).toBeNull();
  });

  it("keeps today's path when the scenarios name no test id or the test uses none", () => {
    expect(redTestIdClash(test('screen.getByTestId("delete-item-1")'), [])).toBeNull();
    expect(redTestIdClash(test('screen.getByText("delete-item-1")'), WANT)).toBeNull();
  });
});

describe("scenarioTestIds (FR249 (4))", () => {
  const attr = (value: string) => ({ phrase: "the page has an element {string} with the attribute {string} set to {string}", args: ["button", "data-testid", value] });

  it("collects the third arg when the attribute is data-testid", () => {
    expect(scenarioTestIds([{ given: [], when: [], then: [attr("delete-button-item1")] }])).toEqual(["delete-button-item1"]);
  });

  it("skips another attribute", () => {
    const other = { phrase: "the page has an element {string} with the attribute {string} set to {string}", args: ["input", "type", "text"] };
    expect(scenarioTestIds([{ given: [], when: [], then: [other] }])).toEqual([]);
  });

  it("collects a data-testid inside any selector arg", () => {
    const click = { phrase: "I click the element {string}", args: ['[data-testid="add-button"]'] };
    expect(scenarioTestIds([{ given: [], when: [click], then: [attr("delete-button-item1")] }])).toEqual(["add-button", "delete-button-item1"]);
  });

  it("reads a new step written as text", () => {
    const text = { new_step: 'the page has an element "button" with the attribute "data-testid" set to "delete-button-item1"' };
    expect(scenarioTestIds([{ given: [], when: [], then: [text] }])).toEqual(["delete-button-item1"]);
  });

  it("lists a value once", () => {
    expect(scenarioTestIds([{ given: [], when: [], then: [attr("a-b"), attr("a-b")] }])).toEqual(["a-b"]);
  });
});
