/**
 * M63zb (FR124): on every phone screen with a text box, when the keyboard
 * opens the box being typed into, and what is typed, stay in view above it.
 *
 * Live bug (owner session 2026-10-30, job screen): every screen already had a
 * KeyboardAvoidingView, and on the Job screen it did shrink the screen to end
 * at the keyboard's top -- but the box sat low inside a long ScrollView and
 * nothing scrolled the ScrollView, so after the shrink the box was simply
 * below the visible part of the ScrollView, hidden behind the keyboard.
 * A KeyboardAvoidingView only moves things that are *outside* a scroller;
 * a box *inside* a scroller needs the scroller to scroll to it.
 *
 * So each screen must use one of two mechanisms, checked here per box:
 *
 *   - Box inside a ScrollView: that ScrollView has
 *     automaticallyAdjustKeyboardInsets, so on iOS it adds the keyboard's
 *     height as bottom inset and scrolls the focused box's caret above the
 *     keyboard. The KeyboardAvoidingView around it must not also pad
 *     (that would lift by the keyboard height twice).
 *   - Box below the list: the box sits after the list/ScrollView, inside a
 *     KeyboardAvoidingView that pads on iOS, and the list is flex: 1, so the
 *     list gives up the space and the box rises with the keyboard.
 *
 * Screens are read as text (see keyboardHandling.test.ts for why they cannot
 * be imported).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const appDir = join(import.meta.dir, "..", "app");

function readScreen(name: string): string {
  const raw = readFileSync(join(appDir, name), "utf-8");
  return raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function allIndexes(source: string, needle: string): number[] {
  const out: number[] = [];
  for (let i = source.indexOf(needle); i !== -1; i = source.indexOf(needle, i + 1)) out.push(i);
  return out;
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

/** The opening tag text of the innermost ScrollView that contains `pos`, or null. */
function enclosingScrollViewTag(source: string, pos: number): string | null {
  const before = source.slice(0, pos);
  const opens = [...before.matchAll(/<ScrollView\s/g)];
  if (opens.length === 0) return null;
  const open = opens[opens.length - 1].index!;
  const closeBetween = before.indexOf("</ScrollView>", open);
  if (closeBetween !== -1) return null;
  return source.slice(open, tagEnd(source, open));
}

/** Whether `pos` lies inside the (self-closing) FlatList, whose props hold JSX. */
function insideFlatList(source: string, pos: number): boolean {
  const open = source.search(/<FlatList\s/);
  if (open === -1) return false;
  const end = tagEnd(source, open);
  return pos > open && pos < end;
}

const KAV_PADS_ON_IOS = "behavior={Platform.OS === \"ios\" ? \"padding\" : undefined}";

const scrollScreens = ["setup.tsx", "settings.tsx", "job/[id].tsx", "feature/[id].tsx"];
const belowListScreens = ["projects.tsx", "jobs.tsx", "chat.tsx"];

function screensWithTextBoxes(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...screensWithTextBoxes(full));
    else if (entry.endsWith(".tsx") && readFileSync(full, "utf-8").includes("<TextInput")) {
      out.push(relative(appDir, full));
    }
  }
  return out;
}

describe("M63zb-AC1: text boxes stay above the keyboard on every screen (FR124)", () => {
  it("every screen with a text box is covered by one of the two mechanisms", () => {
    expect(screensWithTextBoxes(appDir).sort()).toEqual([...scrollScreens, ...belowListScreens].sort());
  });

  for (const file of scrollScreens) {
    it(`${file}: each box is inside a ScrollView that scrolls the focused box above the keyboard`, () => {
      const source = readScreen(file);
      const boxes = allIndexes(source, "<TextInput");
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) {
        const tag = enclosingScrollViewTag(source, box);
        expect(tag).not.toBeNull();
        expect(tag).toContain("automaticallyAdjustKeyboardInsets");
        expect(tag).toContain("keyboardShouldPersistTaps=\"handled\"");
      }
    });

    it(`${file}: the KeyboardAvoidingView does not also pad, so the box is not lifted twice`, () => {
      const source = readScreen(file);
      const open = source.indexOf("<KeyboardAvoidingView");
      expect(open).toBeGreaterThanOrEqual(0);
      const tag = source.slice(open, tagEnd(source, open));
      expect(tag).toContain("enabled={false}");
      expect(tag).not.toContain("\"padding\"");
    });
  }

  for (const file of belowListScreens) {
    it(`${file}: each box sits below the list, inside a KeyboardAvoidingView that pads on iOS`, () => {
      const source = readScreen(file);
      const open = source.indexOf("<KeyboardAvoidingView");
      const close = source.indexOf("</KeyboardAvoidingView>");
      expect(open).toBeGreaterThanOrEqual(0);
      const tag = source.slice(open, tagEnd(source, open));
      expect(tag).toContain(KAV_PADS_ON_IOS);
      expect(tag).toContain("style={styles.flex}");
      expect(tag).not.toContain("enabled={false}");

      const boxes = allIndexes(source, "<TextInput");
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) {
        expect(box).toBeGreaterThan(open);
        expect(box).toBeLessThan(close);
        expect(enclosingScrollViewTag(source, box)).toBeNull();
        expect(insideFlatList(source, box)).toBe(false);
      }
    });

    it(`${file}: the list above the box is flex: 1, so it gives up its space to the keyboard`, () => {
      const source = readScreen(file);
      const listOpen = Math.max(source.search(/<FlatList\s/), source.search(/<ScrollView\s/));
      expect(listOpen).toBeGreaterThanOrEqual(0);
      const tag = source.slice(listOpen, tagEnd(source, listOpen));
      const styleName = tag.match(/\sstyle=\{styles\.(\w+)\}/)?.[1];
      expect(styleName).toBeDefined();
      const styleStart = source.search(new RegExp(`\\n\\s*${styleName}: \\{`));
      expect(styleStart).toBeGreaterThanOrEqual(0);
      const styleBody = source.slice(styleStart, source.indexOf("}", styleStart + 1) + 1);
      expect(styleBody).toMatch(/\bflex: 1\b/);
    });
  }
});
