/**
 * M63za (FR123): pure helpers behind the one-tap feature card: the boxed arrow
 * and the open/close toggle that now belongs to the arrow alone.
 */

import { describe, it, expect } from "bun:test";
import { chatLook, codingLook, type Look } from "@/ui/look";
import { INITIAL_OPEN_CARDS, arrowBoxStyle, cardArrow, toggleOpenCard } from "./featureCards";

const looks: [string, Look][] = [
  ["chatLook", chatLook],
  ["codingLook(ios)", codingLook("ios")],
];

describe("M63za-AC3: the boxed arrow", () => {
  for (const [name, look] of looks) {
    it(`M63za-AC3: arrowBoxStyle has a visible border in a ${name} colour`, () => {
      const s = arrowBoxStyle(look);
      expect(s.borderWidth).toBeGreaterThanOrEqual(1);
      expect(s.borderRadius).toBeGreaterThan(0);
      expect(Object.values(look)).toContain(s.borderColor);
    });
  }

  it("M63za-AC3: the arrow is right-pointing closed, down-pointing open", () => {
    expect(cardArrow(false)).toBe("▸");
    expect(cardArrow(true)).toBe("▾");
  });

  it("M63za-AC3: toggleOpenCard opens then closes", () => {
    const opened = toggleOpenCard(INITIAL_OPEN_CARDS, "f1");
    expect(opened.has("f1")).toBe(true);
    expect(toggleOpenCard(opened, "f1").has("f1")).toBe(false);
  });
});
