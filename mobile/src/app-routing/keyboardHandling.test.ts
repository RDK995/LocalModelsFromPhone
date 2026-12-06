/**
 * Regression test for the "keyboard covers the action button" defect
 * (.harness/reviews/M1-cycle2.md finding B, fix cycle 3): on Setup, Settings
 * and Chat the on-screen keyboard covered the screen's action button(s) and
 * could not be dismissed by tapping outside the input.
 *
 * This checks each route file statically (source text) rather than
 * importing/rendering it: src/app/*.tsx imports "expo-router" and,
 * transitively via secureStoreToken, "expo-secure-store", both of which pull
 * in react-native's Flow-typed sources that bun's test runner cannot parse
 * (see the comment atop src/api/secureStoreToken.ts and
 * src/app-routing/rootIndexRoute.test.ts).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function readScreen(name: string): string {
  return readFileSync(
    join(import.meta.dir, "..", "app", name),
    "utf-8"
  );
}

/**
 * A screen has a working dismiss mechanism if it either calls
 * Keyboard.dismiss directly, or combines keyboardShouldPersistTaps with a
 * keyboardDismissMode on a scrollable so dragging/tapping the scrollable
 * closes the keyboard while inner touchables still register taps.
 */
function hasDismissMechanism(source: string): boolean {
  const callsKeyboardDismiss = /Keyboard\.dismiss/.test(source);
  const hasPersistTaps = /keyboardShouldPersistTaps/.test(source);
  const hasDismissMode = /keyboardDismissMode/.test(source);
  return callsKeyboardDismiss || (hasPersistTaps && hasDismissMode);
}

describe("keyboard handling on Setup, Settings and Chat", () => {
  it("setup.tsx uses KeyboardAvoidingView, has a dismiss mechanism, and a single-line token field with onSubmitEditing", () => {
    const source = readScreen("setup.tsx");

    expect(source).toMatch(/KeyboardAvoidingView/);
    expect(hasDismissMechanism(source)).toBe(true);
    expect(source).not.toMatch(/multiline={?true}?/);
    expect(source).toMatch(/onSubmitEditing=/);
  });

  it("setup.tsx uses useHeaderHeight and passes keyboardVerticalOffset={headerHeight} to account for the Stack header", () => {
    const source = readScreen("setup.tsx");

    expect(source).toMatch(/useHeaderHeight/);
    expect(source).toMatch(/keyboardVerticalOffset={headerHeight}/);
  });

  it("settings.tsx uses KeyboardAvoidingView, has a dismiss mechanism, and a single-line token field with onSubmitEditing", () => {
    const source = readScreen("settings.tsx");

    expect(source).toMatch(/KeyboardAvoidingView/);
    expect(hasDismissMechanism(source)).toBe(true);
    expect(source).not.toMatch(/multiline={?true}?/);
    expect(source).toMatch(/onSubmitEditing=/);
  });

  it("settings.tsx uses useHeaderHeight and passes keyboardVerticalOffset={headerHeight} to account for the Stack header", () => {
    const source = readScreen("settings.tsx");

    expect(source).toMatch(/useHeaderHeight/);
    expect(source).toMatch(/keyboardVerticalOffset={headerHeight}/);
  });

  it("chat.tsx uses KeyboardAvoidingView and has a dismiss mechanism for the message list", () => {
    const source = readScreen("chat.tsx");

    expect(source).toMatch(/KeyboardAvoidingView/);
    expect(hasDismissMechanism(source)).toBe(true);
  });
});

describe("M51zv: Projects and Jobs create forms stay above the keyboard (FR86)", () => {
  function stripComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  }

  function count(source: string, needle: string): number {
    return source.split(needle).length - 1;
  }

  const screens = [
    { file: "projects.tsx", createId: "project-create", submit: "submitNewProject(" },
    { file: "jobs.tsx", createId: "job-create", submit: "submitNewJob(" },
  ];

  for (const { file, createId, submit } of screens) {
    it(`M51zv-AC1: ${file} wraps the list and the create form in one KeyboardAvoidingView with the header offset`, () => {
      const source = stripComments(readScreen(file));

      expect(count(source, "<KeyboardAvoidingView")).toBe(1);
      expect(count(source, "</KeyboardAvoidingView>")).toBe(1);
      expect(source).toContain("useHeaderHeight");
      expect(source).toContain("keyboardVerticalOffset={headerHeight}");
      expect(source).toContain("behavior={Platform.OS === \"ios\" ? \"padding\" : undefined}");

      const open = source.indexOf("<KeyboardAvoidingView");
      const close = source.indexOf("</KeyboardAvoidingView>");
      expect(open).toBeGreaterThanOrEqual(0);
      expect(open).toBeLessThan(source.indexOf("<FlatList"));
      expect(open).toBeLessThan(source.indexOf("styles.form"));
      expect(close).toBeGreaterThan(source.indexOf(`testID="${createId}"`));
    });

    it(`M51zv-AC2: ${file} list keeps taps working with the keyboard open, dismisses on drag and still scrolls`, () => {
      const source = stripComments(readScreen(file));

      expect(source).toContain("keyboardShouldPersistTaps=\"handled\"");
      const start = source.indexOf("<FlatList");
      expect(start).toBeGreaterThanOrEqual(0);
      const renderItem = source.indexOf("renderItem=", start);
      const tag = source.slice(start, renderItem === -1 ? undefined : renderItem);
      expect(tag).toContain("keyboardShouldPersistTaps=\"handled\"");
      expect(hasDismissMechanism(source)).toBe(true);
      expect(source).not.toMatch(/scrollEnabled=\{false\}/);
      expect(tag).toContain("style={styles.flex}");
      expect(source).toMatch(/flex: \{ flex: 1 \}/);
    });

    it(`M51zv-AC3: ${file} Create button still wires the submit`, () => {
      const source = stripComments(readScreen(file));

      expect(count(source, "onPress={handleCreate}")).toBe(1);
      expect(count(source, `testID="${createId}"`)).toBe(1);
      expect(source).toContain(submit);
    });
  }
});
