import { describe, expect, test } from "bun:test";
import { checkBlank, checkMenuProposal, type MenuEntry } from "./checkMenu";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };

describe("checkBlank for the tag, attribute, keypath and function blanks (FR165 (1))", () => {
  const cases: [string, string, string[], string[]][] = [
    ["tag", "tag", ["header", "h1", "my-el"], ["Header", "1h", "", "a".repeat(33)]],
    ["attribute", "attribute", ["type", "data-x", "aria-label", "xml:lang"], ["1x", "a b", ""]],
    ["keypath", "keypath", ["compilerOptions.jsx", "scripts.build"], ["a..b", "", ".a", "a.b.c.d.e.f.g.h.i"]],
    ["function", "function", ["greet", "_x", "$y"], ["1f", "a-b", "a.b", ""]],
  ];

  for (const [label, type, good, bad] of cases) {
    test(`accepts valid ${label} values`, () => {
      for (const value of good) expect({ value, rule: checkBlank(type as never, value, commands) }).toEqual({ value, rule: undefined });
    });

    test(`refuses invalid ${label} values with a plain-words rule and an example`, () => {
      for (const value of bad) {
        const rule = checkBlank(type as never, value, commands);
        expect(rule).toBeDefined();
        expect(rule).toContain("such as \"");
      }
    });
  }

  test("tag accepts exactly 32 characters and refuses 33", () => {
    expect(checkBlank("tag", "a" + "b".repeat(31), commands)).toBeUndefined();
    expect(checkBlank("tag", "a" + "b".repeat(32), commands)).toBeDefined();
  });

  test("keypath accepts exactly 8 segments and refuses 9", () => {
    expect(checkBlank("keypath", "a.b.c.d.e.f.g.h", commands)).toBeUndefined();
    expect(checkBlank("keypath", "a.b.c.d.e.f.g.h.i", commands)).toBeDefined();
  });

  test("keypath refuses a total length over 200 characters", () => {
    const long = Array.from({ length: 8 }, () => "a".repeat(30)).join(".");
    expect(long.length).toBeGreaterThan(200);
    expect(checkBlank("keypath", long, commands)).toBeDefined();
  });
});

describe("checkMenuProposal refuses a bad value for each new blank, naming scenario, step and value", () => {
  const menu: MenuEntry[] = [
    { keyword: "Given", phrase: "the project folder has a package.json", meaning: "The project has a package.json.", example: "the project folder has a package.json", blanks: [] },
    { keyword: "When", phrase: "I look at the project files", meaning: "Looks at the project files.", example: "I look at the project files", blanks: [] },
    { keyword: "Then", phrase: "the page has an element {string}", meaning: "The page has an element with this tag.", example: 'the page has an element "header"', blanks: ["tag"] },
    { keyword: "Then", phrase: "the page element {string} has the attribute {string}", meaning: "The element has this attribute.", example: 'the page element "header" has the attribute "aria-label"', blanks: ["tag", "attribute"] },
    { keyword: "Then", phrase: "package.json sets the key {string}", meaning: "package.json has this key path.", example: 'package.json sets the key "compilerOptions.jsx"', blanks: ["keypath"] },
    { keyword: "Then", phrase: "the project defines the function {string}", meaning: "The project defines a function with this name.", example: 'the project defines the function "greet"', blanks: ["function"] },
  ];
  const opts = { menu, library: [] as string[], commands };
  const scenario = (then: unknown) => ({
    name: "Blank check",
    label: "new",
    given: [{ phrase: "the project folder has a package.json", args: [] }],
    when: [{ phrase: "I look at the project files", args: [] }],
    then: [then],
  });

  const badCases: [string, { phrase: string; args: string[] }, string][] = [
    ["tag", { phrase: "the page has an element {string}", args: ["Header"] }, "Header"],
    ["attribute", { phrase: "the page element {string} has the attribute {string}", args: ["header", "1x"] }, "1x"],
    ["keypath", { phrase: "package.json sets the key {string}", args: ["a..b"] }, "a..b"],
    ["function", { phrase: "the project defines the function {string}", args: ["1f"] }, "1f"],
  ];

  for (const [type, st, bad] of badCases) {
    test(`refuses a bad ${type} value`, () => {
      const r = checkMenuProposal({ feature: "Blanks", scenarios: [scenario(st)] }, opts);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toContain('Scenario "Blank check"');
        expect(r.reason).toContain(`step "Then ${st.phrase}"`);
        expect(r.reason).toContain(`"${bad}"`);
      }
    });
  }
});
