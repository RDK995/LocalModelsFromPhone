import { describe, it, expect } from "bun:test";
import { browserPartOf, citesOnlyRuleSeven } from "./interactionDeps";

/** M63zzzzzzi-T1 (FR246 (1)): a review reason is split into sentences; only the browser sentences are set aside. */

const FIRST = "The scenario tests the UI by opening a component and interacting with it, which requires a browser or a rendered environment, violating rule (7).";
const SECOND = "Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists.";

describe("browserPartOf", () => {
  it("this run's reason: the first sentence is set aside, the contradiction stays", () => {
    expect(browserPartOf(`${FIRST} ${SECOND}`)).toEqual({ aside: [FIRST], rest: SECOND });
  });
  it("a reason that is only a browser sentence has nothing left", () => {
    expect(browserPartOf("(7) the page needs a real browser to be proven")).toEqual({ aside: ["(7) the page needs a real browser to be proven"], rest: "" });
    expect(browserPartOf("needs a browser")).toEqual({ aside: ["needs a browser"], rest: "" });
  });
  it("a reason citing another rule has no browser part", () => {
    const reason = "(3) the steps are in the wrong order";
    expect(browserPartOf(reason)).toEqual({ aside: [], rest: reason });
  });
  it("a sentence citing (7) and (3) is not a browser sentence", () => {
    const reason = "(7) is mentioned and (3) is also broken";
    expect(browserPartOf(reason)).toEqual({ aside: [], rest: reason });
  });
  it("(7) alone, without a browser word, is a browser sentence", () => {
    expect(browserPartOf("This breaks rule (7). The steps are out of order.")).toEqual({ aside: ["This breaks rule (7)."], rest: "The steps are out of order." });
  });
  it("citesOnlyRuleSeven is unchanged", () => {
    expect(citesOnlyRuleSeven("(7) only")).toBe(true);
    expect(citesOnlyRuleSeven("(7) and (3)")).toBe(false);
  });
});
