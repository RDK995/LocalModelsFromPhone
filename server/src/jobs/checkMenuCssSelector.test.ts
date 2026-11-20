import { describe, expect, test } from "bun:test";
import { join } from "path";
import { checkBlank, checkMenuProposal, TYPESCRIPT_MENU } from "./checkMenu";
import { nonCssSelectorReason } from "./cssSelector";
import { loadPlanReplyFixtures } from "./planReplay";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };

const REFUSED: [string, string][] = [
  ["button:contains('Delete')", ":contains"],
  ["button:contains('Second Item')", ":contains"],
  ["button:has-text('Go')", ":has-text"],
  ["div:text('x')", ":text"],
  ["li:visible", ":visible"],
  ["li:hidden", ":hidden"],
  ["li:eq(2)", ":eq"],
  ["li:first", ":first"],
  ["li:last", ":last"],
  ["li:madeup", ":madeup"],
  ["p::madeup", "::madeup"],
];
const ACCEPTED = [
  "input[type=text]",
  "li:nth-child(2) button",
  "#x",
  "form button.primary",
  "ul > li:first-child",
  "ul > li:last-child",
  "li:first-of-type",
  "li:last-of-type",
  "a[href='http://x']",
  "a[title=\"x:contains(y)\"]",
  "input:not([disabled])",
  "p::before",
  "a:hover",
];

describe("the CSS selector rule (FR261)", () => {
  test("refuses non-CSS selectors, naming the pseudo and the button-text step", () => {
    for (const [value, pseudo] of REFUSED) {
      const rule = nonCssSelectorReason(value);
      expect(rule).toBeDefined();
      expect(rule!.startsWith("is not a CSS selector")).toBe(true);
      expect(rule).toContain(pseudo);
      expect(rule).toContain("I click the button with the text {string}");
      expect(checkBlank("selector", value, commands)).toBe(rule);
    }
  });

  test("accepts real CSS selectors", () => {
    for (const value of ACCEPTED) {
      expect({ value, rule: nonCssSelectorReason(value) }).toEqual({ value, rule: undefined });
      expect({ value, rule: checkBlank("selector", value, commands) }).toEqual({ value, rule: undefined });
    }
  });

  test("keeps the existing refusal text first for empty, long and multi-line values", () => {
    for (const value of ["", "a".repeat(201), "a\nb"]) {
      expect(checkBlank("selector", value, commands)).toBe('is not a CSS selector; use one line of at most 200 characters, such as "input[type=text]"');
    }
  });
});

describe("run 1ba3r7's job 3 proposal", () => {
  const fixture = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).find((f) => f.id.startsWith("2026-11-20T22-50-04-409Z-1ba3r7__95e1145b__plan-1"));
  test("is refused, naming the scenario, the step and the value", () => {
    if (fixture === undefined) throw new Error("fixture missing");
    const scenarios = fixture.context.approved_scenarios as { name: string }[];
    const r = checkMenuProposal({ feature: "Delete", scenarios }, { menu: TYPESCRIPT_MENU, library: [], commands });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toContain('Scenario "Verify clicking delete removes the item from the list"');
      expect(r.reason).toContain('step "When I click {string}"');
      expect(r.reason).toContain("button:contains('Delete')");
      expect(r.reason).toContain("I click the button with the text {string}");
    }
  });
});
