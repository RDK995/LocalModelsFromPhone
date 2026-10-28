/**
 * M63d (FR109 Look, tab bar): structure of the Jobs screen's underline tab bar
 * (screens are .tsx, not bun-importable, so these tests read the source).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TAB_MIN_HEIGHT, TAB_UNDERLINE_HEIGHT } from "@/ui/jobsTabs";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");
const layout = readFileSync(join(import.meta.dir, "..", "app/_layout.tsx"), "utf8");

const mapStart = s.indexOf("JOBS_TABS.map");
const mapEnd = s.indexOf("})}", mapStart);
const block = s.slice(mapStart, mapEnd);
const filterStart = s.indexOf("projectFilterChoices(projects)");
const chipBlock = s.slice(filterStart, mapStart);
const barOpen = s.lastIndexOf("<View", mapStart);
const barTag = s.slice(barOpen, mapStart);

describe("jobs.tsx underline tab bar (FR109 Look)", () => {
  it("M63d-AC1: the tabs sit in one bar View styled tabBarStyle(look), after the filter row", () => {
    expect(filterStart).toBeGreaterThan(-1);
    expect(mapStart).toBeGreaterThan(filterStart);
    expect(mapEnd).toBeGreaterThan(mapStart);
    expect(barTag).toMatch(/style=\{tabBarStyle\(look\)\}/);
    expect(barTag).toMatch(/testID="jobs-tab-bar"/);
    expect(barTag).not.toMatch(/styles\.filterRow/);
  });

  it("M63d-AC1: each half is at least 44 points tall and the underline is 2 points", () => {
    expect(TAB_MIN_HEIGHT).toBeGreaterThanOrEqual(44);
    expect(TAB_UNDERLINE_HEIGHT).toBe(2);
  });

  it("M63d-AC2: tabs use tabItemStyle and tabLabelStyle with the selected state", () => {
    expect(block).toMatch(/style=\{tabItemStyle\(look, selected\)\}/);
    expect(block).toMatch(/tabLabelStyle\(look, selected\)/);
    expect(block).toMatch(/accessibilityState=\{\{ selected \}\}/);
    expect(block).toMatch(/onPress=\{\(\) => setTab\(t\.tab\)\}/);
  });

  it("M63d-AC2: tabs are not styled like the filter chips", () => {
    expect(block).not.toMatch(/styles\.choice/);
    expect(block).not.toMatch(/segmentSelected/);
    expect(block).not.toMatch(/segmentBorder/);
    expect(block).not.toMatch(/segmentText/);
  });

  it("M63d-AC2: the project filter chips keep their look", () => {
    expect(chipBlock).toMatch(/styles\.choice/);
    expect(chipBlock).toMatch(/look\.segmentSelected/);
    expect(chipBlock).toMatch(/look\.segmentBorder/);
  });

  it("M63d-AC3: the heading stays the literal Jobs and is never tab-dependent", () => {
    expect(layout).toMatch(/name="jobs"\s+options=\{\{\s+title: "Jobs"/);
    expect(s).not.toMatch(/setOptions\(/);
    expect(s).not.toMatch(/title:\s*[^,\n]*tab/);
  });
});
