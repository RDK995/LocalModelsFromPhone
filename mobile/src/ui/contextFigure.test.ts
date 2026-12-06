import { describe, it, expect } from "bun:test";
import { chatLook, codingLook } from "./look";
import { contextFigureColor, contextFigureForConversation, contextFigureText } from "./contextFigure";

describe("contextFigureText (M30-AC2)", () => {
  it("uses comma thousands separators", () => {
    expect(contextFigureText({ used: 2000, size: 144000 })).toBe("2,000 / 144,000");
    expect(contextFigureText({ used: 0, size: 32768 })).toBe("0 / 32,768");
    expect(contextFigureText({ used: 999, size: 1234567 })).toBe("999 / 1,234,567");
  });
  it("no figure when the conversation has no context", () => {
    expect(contextFigureForConversation({})).toBeUndefined();
    expect(contextFigureForConversation(null)).toBeUndefined();
    expect(contextFigureForConversation({ context: { used: 2000, size: 144000 } })).toBe(
      "2,000 / 144,000"
    );
  });
});

describe("contextFigureColor (M30-AC3)", () => {
  for (const [name, look] of [["chat", chatLook], ["coding", codingLook("ios")]] as const) {
    it(`${name}: below 80% is textSecondary, 80% and above is warningText`, () => {
      expect(look.warningText).not.toBe(look.textSecondary);
      expect(contextFigureColor({ used: 79.9, size: 100 }, look)).toBe(look.textSecondary);
      expect(contextFigureColor({ used: 80, size: 100 }, look)).toBe(look.warningText);
      expect(contextFigureColor({ used: 100, size: 100 }, look)).toBe(look.warningText);
      expect(contextFigureColor({ used: 120, size: 100 }, look)).toBe(look.warningText);
    });
  }
});
