/**
 * M51zzzn (FR99): structure of the New job form's use of the Jobs filter
 * (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");

describe("jobs.tsx New job uses the filter project (FR99)", () => {
  it("M51zzzn-AC1: no project row of its own and no separate New job project state", () => {
    expect(s.includes("job-project-")).toBe(false);
    expect(s).not.toMatch(/\bsetProject\(/);
    expect(s.includes("newJobProjectAfterFilter")).toBe(false);
    expect(s.includes("newJobProjectFromRoute")).toBe(false);
    expect(s).toMatch(/\bnewJobTarget\(filter,/);
    expect(s).toMatch(/submitNewJob\(clientRef\.current, target\.kind === "form" \? target\.project : null, request\)/);
  });

  it("M51zzzn-AC2: the form is shown only for a form target; otherwise the message shows in its place", () => {
    expect(s).toMatch(/target\.kind === "form"/);
    expect(s.includes('testID="job-new-message"')).toBe(true);
    expect(s.includes('testID="job-create"')).toBe(true);
    expect(s.includes('testID="job-request-input"')).toBe(true);
  });

  it("M51zzzn-AC3: the route parameter sets the project the filter uses (FR111: no filter chips)", () => {
    expect(s.includes("projectFromJobsParam(projectParam)")).toBe(true);
    expect(s).toMatch(/const filter[^=\n]*= project;/);
    expect(s.includes("setFilter(")).toBe(false);
  });
});
