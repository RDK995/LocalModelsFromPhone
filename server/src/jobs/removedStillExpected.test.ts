import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { removedStillExpected } from "./interactionDeps";

/** M63zzzzzzi T2 (FR246 (2), AC245): a menu scenario that removes the one item it typed and still expects it is found by code. */

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const TYPE = "I type {string} into {string}";
const CLICK = "I click the button with the text {string}";
const ELEMENT = "the page has an element {string} with the text {string}";
const CONTAINS = "the page contains the text {string}";
const given = [pick("the project folder has a package.json")];

describe("removedStillExpected", () => {
  it("this run's 'Removing an item from the list' scenario is a hit naming a step", () => {
    const sc = {
      given,
      when: [pick(TYPE, "First Item", "input"), pick(CLICK, "Add"), pick(CLICK, "Delete")],
      then: [pick(ELEMENT, "button", "Delete"), pick(ELEMENT, "li", "First Item"), pick(ELEMENT, "div", "First Item")],
    };
    expect(removedStillExpected(sc)).toBe('the page has an element "button" with the text "Delete"');
  });

  it("an item text expected after the delete is a hit, rendered with its args", () => {
    const sc = { given, when: [pick(TYPE, "First Item", "input"), pick(CLICK, "Add"), pick(CLICK, "Remove item")], then: [pick(ELEMENT, "li", "First Item")] };
    expect(removedStillExpected(sc)).toBe('the page has an element "li" with the text "First Item"');
  });

  it("two typed items, delete one, expect the other: null", () => {
    const sc = {
      given,
      when: [pick(TYPE, "First Item", "input"), pick(CLICK, "Add"), pick(TYPE, "Second Item", "input"), pick(CLICK, "Add"), pick(CLICK, "Delete")],
      then: [pick(ELEMENT, "li", "Second Item")],
    };
    expect(removedStillExpected(sc)).toBeNull();
  });

  it("type one, add, delete, then the page contains 'No items yet': null", () => {
    const sc = { given, when: [pick(TYPE, "First Item", "input"), pick(CLICK, "Add"), pick(CLICK, "Delete")], then: [pick(CONTAINS, "No items yet")] };
    expect(removedStillExpected(sc)).toBeNull();
  });

  it("a page-contains step naming the typed text is a hit", () => {
    const sc = { given, when: [pick(TYPE, "Milk", "input"), pick(CLICK, "Add"), pick(CLICK, "Delete")], then: [pick(CONTAINS, "Milk")] };
    expect(removedStillExpected(sc)).toBe('the page contains the text "Milk"');
  });

  it("no remove click: null", () => {
    const sc = { given, when: [pick(TYPE, "Milk", "input"), pick(CLICK, "Add")], then: [pick(ELEMENT, "li", "Milk")] };
    expect(removedStillExpected(sc)).toBeNull();
  });

  it("the known-good list screen remove scenario: null", () => {
    // .harness/e2e/known-good/e2e-list-screen/07-scenario-proposal.json
    const file = join(import.meta.dir, "../../../.harness/e2e/known-good/e2e-list-screen/07-scenario-proposal.json");
    const scenarios = JSON.parse(readFileSync(file, "utf-8")).scenarios as any[];
    const remove = scenarios.find((s) => s.name === "Remove an item from the list");
    expect(remove).toBeDefined();
    expect(removedStillExpected(remove)).toBeNull();
    for (const s of scenarios) expect(removedStillExpected(s)).toBeNull();
  });
});
