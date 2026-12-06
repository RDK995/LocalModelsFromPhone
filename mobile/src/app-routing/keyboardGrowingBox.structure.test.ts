/**
 * M63zb (FR124 "and what is typed"): a multi-line box that grows while the
 * owner types keeps its newest line above the keyboard.
 *
 * automaticallyAdjustKeyboardInsets (keyboardAboveBox.structure.test.ts) only
 * scrolls the focused box into view when the keyboard opens or changes size,
 * not when a multi-line box grows by a line. So every multi-line box inside a
 * screen's ScrollView must, on onContentSizeChange, ask
 * useGrowingBoxAboveKeyboard to measure *that box* and scroll the ScrollView
 * only as far as needed (growingBox.test.ts pins the arithmetic).
 *
 * scrollToEnd is ruled out: on the job and feature screens a lot of the
 * screen lies below these boxes, so scrolling to the end would throw the box
 * being typed into off the top of the screen.
 *
 * Screens are read as text (see keyboardHandling.test.ts for why they cannot
 * be imported).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const appDir = join(import.meta.dir, "..", "app");
const hookFile = join(import.meta.dir, "..", "ui", "useGrowingBoxAboveKeyboard.ts");

function stripComments(raw: string): string {
  return raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function readScreen(name: string): string {
  return stripComments(readFileSync(join(appDir, name), "utf-8"));
}

/** End of a JSX opening tag starting at `start` (index just after its closing ">"), skipping {...}. */
function tagEnd(source: string, start: number): number {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const c = source[i];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0 && source[i - 1] !== "=") return i + 1;
  }
  return -1;
}

function openingTags(source: string, name: string): { at: number; tag: string }[] {
  return [...source.matchAll(new RegExp(`<${name}\\s`, "g"))].map((m) => ({
    at: m.index!,
    tag: source.slice(m.index!, tagEnd(source, m.index!)),
  }));
}

function multilineBoxes(source: string): { at: number; tag: string }[] {
  return openingTags(source, "TextInput").filter((b) => /\smultiline[\s=]/.test(b.tag));
}

/** The opening tag text of the innermost ScrollView that contains `pos`, or null. */
function enclosingScrollViewTag(source: string, pos: number): string | null {
  const before = source.slice(0, pos);
  const opens = openingTags(before, "ScrollView");
  if (opens.length === 0) return null;
  const open = opens[opens.length - 1];
  if (before.indexOf("</ScrollView>", open.at) !== -1) return null;
  return source.slice(open.at, tagEnd(source, open.at));
}

const scrollScreens = ["setup.tsx", "settings.tsx", "job/[id].tsx", "feature/[id].tsx"];

describe("M63zb-AC1: a growing multi-line box keeps what is typed above the keyboard (FR124)", () => {
  it("the job and feature screens have the multi-line boxes this covers", () => {
    expect(multilineBoxes(readScreen("job/[id].tsx")).length).toBe(2);
    expect(multilineBoxes(readScreen("feature/[id].tsx")).length).toBe(2);
  });

  for (const file of scrollScreens) {
    it(`${file}: each multi-line box, when it grows, scrolls its ScrollView to that box`, () => {
      const source = readScreen(file);
      for (const box of multilineBoxes(source)) {
        expect(source).toContain("useGrowingBoxAboveKeyboard()");
        const ref = box.tag.match(/\sref=\{(\w+)\}/)?.[1];
        expect(ref).toBeDefined();
        expect(source).toContain(`const ${ref} = useRef<GrowingBox>(null)`);
        expect(box.tag).toContain(`onContentSizeChange={() => keepBoxAboveKeyboard(${ref}.current)}`);

        const scroll = enclosingScrollViewTag(source, box.at);
        expect(scroll).not.toBeNull();
        expect(scroll).toContain("ref={growingScrollRef}");
        expect(scroll).toContain("onScroll={onGrowingScroll}");
        expect(scroll).toMatch(/scrollEventThrottle=\{\d+\}/);
      }
    });

    it(`${file}: never scrolls to the end of the screen`, () => {
      expect(readScreen(file)).not.toContain("scrollToEnd");
    });
  }

  it("the hook measures the focused box on screen and scrolls only as far as that box needs", () => {
    const hook = stripComments(readFileSync(hookFile, "utf-8"));
    expect(hook).toContain("isFocused()");
    expect(hook).toContain("Keyboard.metrics()");
    expect(hook).toContain("box.measureInWindow(");
    expect(hook).toContain("scrollToShowBoxBottom(");
    expect(hook).toContain("contentOffset.y");
    expect(hook).toMatch(/scrollRef\.current\?\.scrollTo\(\{\s*y:\s*target/);
    expect(hook).not.toContain("scrollToEnd");
  });
});
