/**
 * M63za (FR123): the boxed arrow in a feature card's corner has a tap target of
 * at least 44 points in both directions, from its own minimum size plus its hit slop.
 */

import { describe, it, expect } from "bun:test";
import { chatLook, codingLook, type Look } from "@/ui/look";
import { ARROW_HIT_SLOP, arrowBoxStyle, cardOpenPartStyle, cardPressStyle, cardStyle } from "./featureCards";

const looks: [string, Look][] = [
  ["chatLook", chatLook],
  ["codingLook(ios)", codingLook("ios")],
];

describe("M63za-AC3: the arrow's tap target", () => {
  for (const [name, look] of looks) {
    it(`M63za-AC3: the arrow is at least 44 points tall as a tap target in a ${name} look`, () => {
      const s = arrowBoxStyle(look);
      expect(s.minHeight + ARROW_HIT_SLOP.top + ARROW_HIT_SLOP.bottom).toBeGreaterThanOrEqual(44);
    });

    it(`M63za-AC3: the arrow is at least 44 points wide as a tap target in a ${name} look`, () => {
      const s = arrowBoxStyle(look);
      expect(s.minWidth + ARROW_HIT_SLOP.left + ARROW_HIT_SLOP.right).toBeGreaterThanOrEqual(44);
    });
  }
});

describe("M63za-AC3: the card's padding sits on the press, not the frame", () => {
  for (const [name, look] of looks) {
    it(`M63za-AC3: the card frame has no padding in a ${name} look`, () => {
      const f = cardStyle(look) as Record<string, unknown>;
      for (const key of ["padding", "paddingTop", "paddingBottom", "paddingHorizontal", "paddingVertical", "paddingLeft", "paddingRight"]) {
        expect(f[key]).toBeUndefined();
      }
    });
  }

  it("M63za-AC3: the closed press keeps the card's 12-point padding on every side", () => {
    const p = cardPressStyle(false);
    expect(p.padding).toBe(12);
    expect(p.paddingBottom).toBe(12);
  });

  it("M63za-AC3: the open press gives up its bottom padding, and the open part keeps the card's sides and bottom", () => {
    expect(cardPressStyle(true).paddingBottom).toBe(0);
    expect(cardOpenPartStyle().paddingHorizontal).toBe(12);
    expect(cardOpenPartStyle().paddingBottom).toBe(12);
  });
});
