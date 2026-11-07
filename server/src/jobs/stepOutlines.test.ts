import { describe, expect, it } from "bun:test";
import { effectiveKeyword, outlineExpression, stepOutline, stepOutlines } from "./stepOutlines";
import type { PlainStep } from "./scenarios";

const step = (keyword: string, text: string, extra: Partial<PlainStep> = {}): PlainStep => ({ keyword, text, new: true, ...extra });

describe("stepOutlines", () => {
  it("M63zze-AC1 a quoted value in an And step becomes {string} under the previous keyword", () => {
    const out = stepOutlines([step("Then", "the page loads"), step("And", 'index.html references "/src/main.tsx"')]);
    expect(out[1].line).toBe('Then("index.html references {string}", (value1: string) => {');
    expect(out[1].outline).toBe('Then("index.html references {string}", (value1: string) => {\n});');
    expect(out[0].outline).toBe('Then("the page loads", () => {\n});');
  });
  it("M63zze-AC1 two quoted values give two parameters", () => {
    const out = stepOutlines([step("Given", "a project"), step("But", 'no file "a.txt" or "b.txt"')]);
    expect(out[1].line).toBe('Given("no file {string} or {string}", (value1: string, value2: string) => {');
    expect(out[1].parameters).toEqual(["value1: string", "value2: string"]);
  });
  it("M63zze-AC1 a kind wins over position", () => {
    const steps = [step("Then", "x"), step("And", "y", { kind: "when" })];
    expect(effectiveKeyword(steps, 1)).toBe("When");
    expect(stepOutlines(steps)[1].keyword).toBe("When");
  });
  it("M63zze-AC1 a first And with no kind is Given", () => {
    expect(effectiveKeyword([step("And", "y")], 0)).toBe("Given");
  });
  it("M63zze-AC1 escapes backslash, slash, paren and brace outside quoted values", () => {
    const r = outlineExpression('the path a/b (c) {d} \\e is "x/y (z)"');
    expect(r.expression).toBe("the path a\\/b \\(c) \\{d} \\\\e is {string}");
    expect(r.strings).toBe(1);
    const o = stepOutline("Then", 'the path a/b (c) {d} \\e is "x/y (z)"');
    expect(o.line).toBe("Then(" + JSON.stringify(r.expression) + ", (value1: string) => {");
  });
  it("M63zze-AC1 numbers stay literal", () => {
    const r = outlineExpression("I wait 3 seconds and see 2.5");
    expect(r.expression).toBe("I wait 3 seconds and see 2.5");
    expect(stepOutline("When", "I wait 3 seconds and see 2.5").parameters).toEqual([]);
  });
  it("M63zze-AC1 a lone quote stays literal", () => {
    expect(outlineExpression('say " hi')).toEqual({ expression: 'say " hi', strings: 0 });
  });
  it("M63zze-AC1 duplicate outlines collapse to one", () => {
    expect(stepOutlines([step("Then", 'the name is "Ann"'), step("Then", 'the name is "Bob"')]).length).toBe(1);
  });
  it("M63zze-AC1 defined, placeholder and custom-defined steps give none", () => {
    expect(stepOutlines([step("Then", "a", { new: false })])).toEqual([]);
    expect(stepOutlines([step("When", "I enter <name>")])).toEqual([]);
    expect(stepOutlines([step("Then", "a"), step("Then", "b")], (s) => s.text === "a").map((o) => o.expression)).toEqual(["b"]);
  });
  it("M63zze-AC1 a skipped Then still sets the keyword for a following And", () => {
    const out = stepOutlines([step("Given", "g"), step("Then", "t", { new: false }), step("And", "u")]);
    expect(out.map((o) => o.keyword)).toEqual(["Given", "Then"]);
  });
});
