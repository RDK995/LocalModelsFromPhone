import { describe, expect, test } from "bun:test";
import { checkBlank, checkMenuProposal, type MenuEntry } from "./checkMenu";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };

describe("checkBlank for the selector blank (FR166 (3))", () => {
  test("accepts a one-line selector of at most 200 characters", () => {
    for (const value of ["input[type=text]", "form button.primary", "a".repeat(200)]) {
      expect({ value, rule: checkBlank("selector", value, commands) }).toEqual({ value, rule: undefined });
    }
  });

  test("refuses an empty, blank, too long or multi-line value with a plain-words rule", () => {
    for (const value of ["", "   ", "a".repeat(201), "a\nb", "a\rb"]) {
      const rule = checkBlank("selector", value, commands);
      expect(rule).toBeDefined();
      expect(rule!.startsWith("is not a CSS selector")).toBe(true);
      expect(rule).toContain("such as \"input[type=text]\"");
    }
  });
});

describe("checkMenuProposal refuses a bad selector, naming scenario, step and value", () => {
  const menu: MenuEntry[] = [
    { keyword: "Given", phrase: "the project folder has a package.json", meaning: "The project has a package.json.", example: "the project folder has a package.json", blanks: [] },
    { keyword: "When", phrase: "I click {string}", meaning: "Clicks the element matching this CSS selector.", example: 'I click "button"', blanks: ["selector"] },
    { keyword: "Then", phrase: "the project has a readme", meaning: "The project has a readme file.", example: "the project has a readme", blanks: [] },
  ];
  const opts = { menu, library: [] as string[], commands };

  test("reports the scenario, the step and the rule", () => {
    const proposal = {
      feature: "Selectors",
      scenarios: [
        {
          name: "Click check",
          label: "new",
          given: [{ phrase: "the project folder has a package.json", args: [] }],
          when: [{ phrase: "I click {string}", args: ["a\nb"] }],
          then: [{ phrase: "the project has a readme", args: [] }],
        },
      ],
    };
    const r = checkMenuProposal(proposal, opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toContain('Scenario "Click check"');
      expect(r.reason).toContain('step "When I click {string}"');
      expect(r.reason).toContain("is not a CSS selector");
    }
  });
});
