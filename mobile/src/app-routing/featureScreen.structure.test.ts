/**
 * M61-T2: structure of the feature screen (FR100, FR102, FR108). The screen is
 * .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const src = (f: string) => readFileSync(join(srcRoot, f), "utf8");

describe("M61-AC4: feature/[id].tsx polling", () => {
  const s = src("app/feature/[id].tsx");
  it("polls with createFeaturePoller inside useFocusEffect and stops on cleanup", () => {
    expect(s).toMatch(/useFocusEffect\(/);
    expect(s).toMatch(/createFeaturePoller\(/);
    expect(s).toMatch(/poller\.start\(\)/);
    expect(s).toMatch(/return \(\) => \{[\s\S]*?poller\.stop\(\)/);
  });
  it("sets the token before reading", () => {
    expect(s).toMatch(/getToken\(\)/);
    expect(s).toMatch(/client\.setToken\(token\)/);
  });
  it("shows state and notice", () => {
    expect(s.includes("feature-state")).toBe(true);
    expect(s.includes("feature-notice")).toBe(true);
    expect(s).toMatch(/featureStateLabel\(/);
    expect(s).toMatch(/featureNotice\(/);
  });
});

describe("M61-AC3: feature/[id].tsx question", () => {
  const s = src("app/feature/[id].tsx");
  it("renders the question controls", () => {
    for (const id of [
      "feature-question",
      "feature-option-",
      "feature-answer-input",
      "feature-answer-send",
      "feature-enough",
      "feature-error",
    ]) {
      expect(s.includes(id)).toBe(true);
    }
    expect(s.includes("Or type your own answer")).toBe(true);
    expect(s.includes("That's enough, write the plan")).toBe(true);
    expect(s.includes("(suggested)")).toBe(true);
  });
  it("an option press sends its label; Send sends the typed text; enough sends enough", () => {
    expect(s).toMatch(/sendFeatureAnswer\(clientRef\.current, \w+\.id, o\.label\)/);
    expect(s).toMatch(/sendFeatureAnswer\(clientRef\.current, \w+\.id, typed\)/);
    expect(s).toMatch(/sendFeatureEnough\(clientRef\.current, \w+\.id\)/);
  });
  it("does not render earlier questions", () => {
    expect(/\.questions\.map\(/.test(s)).toBe(false);
    expect(/questions\?\.map\(/.test(s)).toBe(false);
  });
});

describe("M61-AC3: _layout.tsx", () => {
  it("registers feature/[id] titled Feature", () => {
    expect(src("app/_layout.tsx")).toMatch(
      /name="feature\/\[id\]"\s*options=\{\{\s*title: "Feature",\s*headerShown: true,\s*\}\}/
    );
  });
});
