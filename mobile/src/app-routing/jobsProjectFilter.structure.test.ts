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
  it("M51zzza-AC1: shows a row of filter choices that starts on All and is not stored or reset on focus", () => {
    expect(focusStart).toBeGreaterThan(-1);
    expect(focusEnd).toBeGreaterThan(focusStart);
    expect(s).toMatch(/import\s*\{[^}]*\bprojectFilterChoices\b[^}]*\}\s*from\s*"@\/ui\/jobsProjectFilter"/);
    expect(s).toMatch(/\bprojectFilterChoices\(/);
    expect(s.includes("choice.testID")).toBe(true);
    expect(s.includes("useState<ProjectFilter>(ALL_PROJECTS)")).toBe(true);
    expect(focusBody.includes("setFilter(")).toBe(false);
    expect(s.includes("AsyncStorage")).toBe(false);
    expect(s.includes("setItem")).toBe(false);
    expect(s).not.toMatch(/from\s+["'][^"']*store/);
  });

  it("M51zzza-AC2: rows are filtered at render from the unfiltered polled jobs", () => {
    expect(s.includes("toJobRows(filterJobsByProject(jobs, filter, projects))")).toBe(true);
    expect(focusBody.includes("filterJobsByProject")).toBe(false);
    expect(focusBody.includes("setJobs(r.value.jobs)")).toBe(true);
  });

  it("M51zzza-AC3: an empty chosen project says so in words", () => {
    expect(s).toMatch(/\bnoJobsForProjectMessage\(/);
    expect(s.includes('testID="jobs-filter-empty"')).toBe(true);
  });

  it("M51zzza-AC4: choosing a filter preselects the New job project, which the chips can still change", () => {
    expect(s).toMatch(/\bnewJobProjectAfterFilter\(/);
    expect(s.includes("setFilter(choice.project)")).toBe(true);
    expect(s.includes("readyProjectChoices(projects)")).toBe(true);
    expect(s.includes("setProject(name)")).toBe(true);
  });
});
