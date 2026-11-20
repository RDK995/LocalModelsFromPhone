import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { checkBlank } from "./checkMenu";
import { nonCssSelectorReason } from "./cssSelector";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };

// AC1(c): values happy-dom's querySelector throws on. None has a ":" pseudo, so the pseudo-list rule
// cannot refuse them first; only the syntax refusal (the querySelector throw branch) can.
const SYNTAX_INVALID = ["div >", "a[", ">>", "div,", "#", "a(("];

function happyDomThrows(value: string): boolean {
  const window = new Window();
  try {
    window.document.querySelector(value);
    return false;
  } catch {
    return true;
  } finally {
    void window.happyDOM.close();
  }
}

describe("the CSS selector rule refuses syntax happy-dom rejects (FR261 AC1(c))", () => {
  test("each chosen value really makes happy-dom throw", () => {
    expect(SYNTAX_INVALID.length).toBeGreaterThanOrEqual(2);
    for (const value of SYNTAX_INVALID) {
      expect({ value, throws: happyDomThrows(value) }).toEqual({ value, throws: true });
    }
  });

  test("nonCssSelectorReason and checkBlank refuse each value with the 'is not a CSS selector' reason", () => {
    for (const value of SYNTAX_INVALID) {
      const rule = nonCssSelectorReason(value);
      expect(rule).toBeDefined();
      expect(rule!.startsWith("is not a CSS selector")).toBe(true);
      expect(rule).toContain("I click the button with the text {string}");
      expect(checkBlank("selector", value, commands)).toBe(rule);
    }
  });
});
