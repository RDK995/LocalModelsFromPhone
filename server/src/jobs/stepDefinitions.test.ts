import { describe, expect, it } from "bun:test";
import { stepIsDefined } from "./stepDefinitions";

describe("stepIsDefined", () => {
  it("matches cucumber expressions", () => {
    const lib = ["the name {string}", "I add {int} and {float}", "I greet them"];
    expect(stepIsDefined('the name "Alice"', lib)).toBe(true);
    expect(stepIsDefined("the name Alice", lib)).toBe(false);
    expect(stepIsDefined("I add 2 and 3.5", lib)).toBe(true);
    expect(stepIsDefined("I greet them", lib)).toBe(true);
    expect(stepIsDefined("I greet them all", lib)).toBe(false);
  });
  it("matches behave parse patterns", () => {
    const lib = ['the name "{name}"', "I greet them"];
    expect(stepIsDefined('the name "Alice"', lib)).toBe(true);
    expect(stepIsDefined("I greet them", lib)).toBe(true);
    expect(stepIsDefined("I farewell them", lib)).toBe(false);
  });
  it("treats regex characters in a pattern literally", () => {
    expect(stepIsDefined("cost (usd)", ["cost (usd)"])).toBe(true);
    expect(stepIsDefined("cost usd", ["cost (usd)"])).toBe(false);
  });
});
