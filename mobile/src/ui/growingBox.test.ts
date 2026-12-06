/**
 * M63zb (FR124 "and what is typed"): when a multi-line box grows by a line
 * while the keyboard is open, the screen scrolls just far enough that the
 * box's bottom (the newest typed line) sits above the keyboard.
 */
import { describe, it, expect } from "bun:test";
import { GROWING_BOX_GAP, scrollToShowBoxBottom } from "./growingBox";

describe("M63zb-AC1: scrollToShowBoxBottom keeps a growing box's newest line above the keyboard", () => {
  it("does not scroll when the box's bottom is already above the keyboard", () => {
    expect(scrollToShowBoxBottom({ scrollY: 120, boxTop: 300, boxHeight: 60, keyboardTop: 500 })).toBeNull();
  });

  it("does not scroll when the bottom sits exactly the gap above the keyboard", () => {
    const keyboardTop = 500;
    const boxTop = 400;
    const boxHeight = keyboardTop - GROWING_BOX_GAP - boxTop;
    expect(scrollToShowBoxBottom({ scrollY: 0, boxTop, boxHeight, keyboardTop })).toBeNull();
  });

  it("scrolls down by exactly the part of the box that went under the keyboard, plus the gap", () => {
    // box grew from 40 to 62 high: its bottom is now 22 below the keyboard top
    const target = scrollToShowBoxBottom({ scrollY: 120, boxTop: 438, boxHeight: 62, keyboardTop: 478 });
    expect(target).toBe(120 + 22 + GROWING_BOX_GAP);
  });

  it("targets the box itself, not the end of the screen: the result depends only on the box and the keyboard", () => {
    // Same box, same keyboard: the answer is the same whether a little or a lot of
    // the screen lies below the box, because the screen's length is not an input.
    const a = scrollToShowBoxBottom({ scrollY: 900, boxTop: 450, boxHeight: 80, keyboardTop: 500 });
    expect(a).toBe(900 + 30 + GROWING_BOX_GAP);
  });

  it("keeps the bottom (newest line) in view even when the box is taller than the space above the keyboard", () => {
    const target = scrollToShowBoxBottom({ scrollY: 0, boxTop: 50, boxHeight: 600, keyboardTop: 400 });
    expect(target).toBe(650 - 400 + GROWING_BOX_GAP);
  });
});
