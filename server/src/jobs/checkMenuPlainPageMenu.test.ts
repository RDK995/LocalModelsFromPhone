/** FR172 (1), (2), (3), AC171 (a) menu half, (c): the plain-page menu entries and the empty-allowed "value" blank. */
import { describe, expect, test } from "bun:test";
import { TYPESCRIPT_MENU, checkBlank, checkMenuProposal } from "./checkMenu";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };
const step = (phrase: string, ...args: string[]) => ({ phrase, args });
const one = (given: unknown[], when: unknown[], then: unknown[]) => ({ feature: "Page", scenarios: [{ name: "Page", label: "new", given, when, then }] });
const entry = (phrase: string) => TYPESCRIPT_MENU.find((e) => e.phrase === phrase);

describe("plain page menu entries", () => {
  test("I open the page {string} is a When entry with a path blank", () => {
    const e = entry("I open the page {string}");
    expect(e?.keyword).toBe("When");
    expect(e?.blanks).toEqual(["path"]);
    expect(e?.example).toBe('I open the page "src/index.html"');
    expect(e?.meaning).toContain("type=\"module\"");
    expect(e?.meaning).toContain("inline");
    expect(TYPESCRIPT_MENU.indexOf(e!)).toBeGreaterThan(TYPESCRIPT_MENU.findIndex((m) => m.phrase === "I open the component {string} in {string}"));
  });

  test("the element {string} has the text {string} is a Then entry", () => {
    const e = entry("the element {string} has the text {string}");
    expect(e?.keyword).toBe("Then");
    expect(e?.blanks).toEqual(["selector", "text"]);
    expect(e?.example).toBe('the element "p#result" has the text "Ada"');
  });

  test("the field value entry takes a selector and a value blank", () => {
    expect(entry("the field {string} has the value {string}")?.blanks).toEqual(["selector", "value"]);
  });

  test("the value blank may be empty but not long or multi-line; text and tag are unchanged", () => {
    expect(checkBlank("value", "", commands)).toBeUndefined();
    expect(checkBlank("value", "Ada", commands)).toBeUndefined();
    expect(checkBlank("value", "x".repeat(200), commands)).toBeUndefined();
    expect(checkBlank("value", "x".repeat(201), commands)).toBeDefined();
    expect(checkBlank("value", "a\nb", commands)).toBeDefined();
    expect(checkBlank("text", "  ", commands)).toBeDefined();
    expect(checkBlank("tag", "", commands)).toBeDefined();
  });

  test("checkMenuProposal accepts an empty field value and the element text step", () => {
    const a = checkMenuProposal(one([step("the project folder has a package.json")], [step("I open the page {string}", "src/index.html")], [step("the field {string} has the value {string}", "input", "")]), opts);
    expect(a.ok).toBe(true);
    const b = checkMenuProposal(one([step("the project folder has a package.json")], [step("I open the page {string}", "src/index.html")], [step("the element {string} has the text {string}", "p#result", "Ada")]), opts);
    expect(b.ok).toBe(true);
  });

  test("the element text step still refuses empty text", () => {
    const r = checkMenuProposal(one([step("the project folder has a package.json")], [step("I open the page {string}", "src/index.html")], [step("the element {string} has the text {string}", "p", "")]), opts);
    expect(r.ok).toBe(false);
  });
});
