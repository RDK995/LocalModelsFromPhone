import { describe, expect, test } from "bun:test";
import { checkBlank, checkMenuProposal, menuProposalSchema, TYPESCRIPT_MENU } from "./checkMenu";

// FR217 (2): one-line values in a menu job. The reply form forbids a line break in each args item, and a refused line-break value is shown JSON-escaped.

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };
const TEXT_PHRASE = "the page has an element {string} with the text {string}";

const scenario = (then: unknown) => ({
  name: "Line break check",
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I read the project's package.json", args: [] }],
  then: [then],
});

describe("menuProposalSchema args pattern (FR217 (2))", () => {
  const schema = menuProposalSchema(["a", "b"]) as any;
  const argsItems = schema.properties.scenarios.items.properties.given.items.properties.args.items;

  test("each args item carries the one-line pattern", () => {
    expect(argsItems.pattern).toBe("^[^\\n\\r]*$");
    expect(argsItems.type).toBe("string");
  });

  test("the pattern rejects a line break and accepts a one-line value", () => {
    const re = new RegExp(argsItems.pattern);
    expect(re.test("a\nb")).toBe(false);
    expect(re.test("a\rb")).toBe(false);
    expect(re.test("a b")).toBe(true);
    expect(re.test("")).toBe(true);
  });

  test("the pattern is on the args items only, not on other string parts", () => {
    expect(schema.properties.feature.pattern).toBeUndefined();
    expect(schema.properties.scenarios.items.properties.name.pattern).toBeUndefined();
    expect(schema.properties.not_checked.items.pattern).toBeUndefined();
    expect(schema.properties.scenarios.items.properties.given.items.properties.phrase.pattern).toBeUndefined();
  });
});

describe("checkMenuProposal refusal of a line-break value (FR217 (2))", () => {
  test("a text value holding a line break is refused in one escaped line that says so", () => {
    const value = "line one\nline two";
    const rule = checkBlank("text", value, commands);
    expect(rule).toBeDefined();
    const r = checkMenuProposal({ feature: "Line break", scenarios: [scenario({ phrase: TEXT_PHRASE, args: ["h1", value] })] }, opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).not.toMatch(/[\n\r]/);
      expect(r.reason).toContain(JSON.stringify(value));
      expect(r.reason).toContain('"line one\\nline two"');
      expect(r.reason).toContain("line break");
      expect(r.reason).toContain(rule!);
      expect(r.reason).toContain('Scenario "Line break check"');
    }
  });

  test("a carriage return is also escaped and named as a line break", () => {
    const value = "a\rb";
    const r = checkMenuProposal({ feature: "Line break", scenarios: [scenario({ phrase: TEXT_PHRASE, args: ["h1", value] })] }, opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).not.toMatch(/[\n\r]/);
      expect(r.reason).toContain('"a\\rb"');
      expect(r.reason).toContain("line break");
    }
  });

  test("a refused value with no line break reads exactly as before", () => {
    const value = "bad name!";
    const rule = checkBlank("tag", value, commands);
    expect(rule).toBeDefined();
    const st = { phrase: "the page has an element {string}", args: [value] };
    const r = checkMenuProposal({ feature: "Line break", scenarios: [scenario(st)] }, opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe(`Scenario "Line break check", step "Then ${st.phrase}": "${value}" ${rule}`);
    }
  });

  test("a whitespace-only text value (no line break) reads exactly as before", () => {
    const value = "   ";
    const rule = checkBlank("text", value, commands);
    expect(rule).toBeDefined();
    const r = checkMenuProposal({ feature: "Line break", scenarios: [scenario({ phrase: TEXT_PHRASE, args: ["h1", value] })] }, opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe(`Scenario "Line break check", step "Then ${TEXT_PHRASE}": "${value}" ${rule}`);
    }
  });
});
