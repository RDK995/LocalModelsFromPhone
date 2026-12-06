/**
 * M51zzza (FR90): structure of the Jobs screen's project filter wiring
 * (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");
const focusStart = s.indexOf("useFocusEffect(");
const focusEnd = s.indexOf("}, [mode])", focusStart);
const focusBody = s.slice(focusStart, focusEnd);

describe("jobs.tsx project filter (FR90)", () => {
  it("M51zzza-AC1: FR111: no row of filter choices and no All; the project comes from the route, is not stored or reset on focus", () => {
    expect(focusStart).toBeGreaterThan(-1);
    expect(focusEnd).toBeGreaterThan(focusStart);
    expect(s.includes("projectFilterChoices")).toBe(false);
    expect(s.includes("choice.testID")).toBe(false);
    expect(s.includes("ALL_PROJECTS")).toBe(false);
    expect(s.includes("projectFromJobsParam(projectParam)")).toBe(true);
    expect(focusBody.includes("setFilter(")).toBe(false);
    expect(s.includes("AsyncStorage")).toBe(false);
    expect(s.includes("setItem")).toBe(false);
    expect(s).not.toMatch(/from\s+["'][^"']*store/);
  });

  it("M51zzza-AC2: rows are filtered at render from the unfiltered polled jobs", () => {
    expect(s.includes("toJobRows(singleJobsOnly(filterJobsByProject(jobs, filter, projects)))")).toBe(true);
    expect(focusBody.includes("filterJobsByProject")).toBe(false);
    expect(focusBody.includes("setJobs(r.value.jobs)")).toBe(true);
  });

  it("M51zzza-AC3: an empty chosen project says so in words", () => {
    expect(s).toMatch(/\bnoSingleJobsMessage\(/);
    expect(s.includes('testID="jobs-filter-empty"')).toBe(true);
  });

  it("M51zzza-AC4: the screen's project (FR111: no chips) picks the New job project", () => {
    expect(s.includes("setFilter(")).toBe(false);
    expect(s.includes("readyProjectChoices(projects)")).toBe(true);
  });
});
