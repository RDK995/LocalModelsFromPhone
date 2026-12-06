/**
 * M51zzzd (FR89, FR90): jobs.tsx loads the project list only through
 * loadProjectsWithToken, on every way in (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const jobs = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");
const menu = readFileSync(join(srcRoot, "ui/headerMenu.ts"), "utf8");
const focusStart = jobs.indexOf("useFocusEffect(");
const focusEnd = jobs.indexOf("}, [mode])", focusStart);
const focusBody = jobs.slice(focusStart, focusEnd);

describe("jobs.tsx project list loading (FR89, FR90)", () => {
  it("M51zzzd-AC2: no direct .listProjects( call; the focus effect uses loadProjectsWithToken(client, getToken)", () => {
    expect(focusStart).toBeGreaterThan(-1);
    expect(focusEnd).toBeGreaterThan(focusStart);
    expect(jobs.includes(".listProjects(")).toBe(false);
    expect(focusBody.includes("loadProjectsWithToken(client, getToken)")).toBe(true);
    expect(jobs).toMatch(/import\s*\{[^}]*\bloadProjectsWithToken\b[^}]*\}\s*from\s*"@\/ui\/jobsScreen"/);
  });

  it("M51zzzd-AC2: the call is not guarded by the route parameter, so project tap and the menu both run it", () => {
    expect(focusBody.includes("projectParam")).toBe(false);
    expect(focusBody.includes("paramKey")).toBe(false);
    expect(menu.includes('route: "/jobs",')).toBe(false);
    expect(jobs.slice(focusEnd, focusEnd + "}, [mode])".length)).toBe("}, [mode])");
  });
});
