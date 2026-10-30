import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const comp = readFileSync(join(import.meta.dir, "..", "ui", "CheckStepsText.tsx"), "utf8");
const checkText = comp.slice(comp.indexOf("export function CheckText"), comp.indexOf("export function SectionLabel"));
const section = comp.slice(comp.indexOf("export function SectionLabel"), comp.indexOf("export function StepLineText"));

describe("M63zc-AC1: step word column", () => {
  it("M63zc-AC1: step rows are rows with a fixed-width word Text from STEP_WORD_COLUMN_WIDTH", () => {
    expect(comp).toMatch(/export const STEP_WORD_COLUMN_WIDTH = \d+/);
    expect(checkText).toContain('flexDirection: "row"');
    expect(checkText).toContain("width: STEP_WORD_COLUMN_WIDTH");
    expect(checkText).toContain("checkStepRow(");
  });
  it("M63zc-AC1: step text is a flexible column", () => {
    expect(checkText).toContain("flex: 1");
  });
});

describe("M63zc-AC2: the check box", () => {
  it("M63zc-AC2: outer box uses look.surface, a rounded corner and the testID", () => {
    expect(checkText).toContain("backgroundColor: look.surface");
    expect(checkText).toContain("borderRadius");
    expect(checkText).toMatch(/<View[^>]*testID=\{testID\}/s);
  });
  it("M63zc-AC2: name is bold in look.text", () => {
    expect(checkText).toContain('fontWeight: "700"');
    expect(checkText).toContain("color: look.text");
  });
  it("M63zc-AC2: step text is dimmer via STEP_TEXT_OPACITY", () => {
    expect(comp).toMatch(/export const STEP_TEXT_OPACITY = 0\.\d+/);
    expect(checkText).toContain("opacity: STEP_TEXT_OPACITY");
    expect(checkText).toContain("color: look.textBody");
  });
  it("M63zc-AC2: SectionLabel renders its text prop, weight 600, look.textSecondary", () => {
    expect(section).toContain("{text}");
    expect(section).toContain('fontWeight: "600"');
    expect(section).toContain("color: look.textSecondary");
    expect(section).toContain("testID={testID}");
  });
});

describe("M63zc-AC1/AC2: CheckText and SectionLabel shape", () => {
  it("M63zc-AC2: the caller's style comes first in each Text style array", () => {
    const arrays = checkText.match(/style=\{\[[^\]]*\]\}/g) ?? [];
    expect(arrays.length).toBe(3);
    for (const a of arrays) expect(a.startsWith("style={[style, {")).toBe(true);
  });
  it("M63zc-AC1: the step word Text renders for every row, empty when there is no word", () => {
    expect(checkText).toContain('{row.word ?? ""}');
  });
  it("M63zc-AC2: SectionLabel body does not contain CHECKS", () => {
    expect(section.includes("CHECKS")).toBe(false);
  });
});
