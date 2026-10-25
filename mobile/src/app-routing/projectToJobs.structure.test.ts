/**
 * M51zzzb (FR89): structure of the project-tap-to-Jobs wiring
 * (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const projects = readFileSync(join(srcRoot, "app/projects.tsx"), "utf8");
const jobs = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");
const menu = readFileSync(join(srcRoot, "ui/headerMenu.ts"), "utf8");
const focusStart = jobs.indexOf("useFocusEffect(");
const focusEnd = jobs.indexOf("}, [mode])", focusStart);
const focusBody = jobs.slice(focusStart, focusEnd);
const renderStart = projects.indexOf("renderItem=");
const renderEnd = projects.indexOf("/>", projects.indexOf("</TouchableOpacity>", renderStart));
const renderBody = projects.slice(renderStart, renderEnd);

describe("projects.tsx row tap (FR89)", () => {
  it("M51zzzb-AC1: every row is a TouchableOpacity that pushes the Jobs route for its project, with no status condition", () => {
    expect(renderStart).toBeGreaterThan(-1);
    expect(renderBody).toMatch(/<TouchableOpacity[\s\S]*<\/TouchableOpacity>/);
    expect(renderBody.includes("testID={`project-row-${item.name}`}")).toBe(true);
    expect(renderBody.includes("onPress={() => router.push(jobsRouteForProject(item.name))}")).toBe(true);
    expect(renderBody.includes("item.status ===")).toBe(true); // only the colour of the status text
    expect(renderBody).not.toMatch(/item\.status[^\n]*\?\s*\(?\s*<TouchableOpacity/);
    expect(projects).toMatch(/import\s*\{[^}]*\bjobsRouteForProject\b[^}]*\}\s*from\s*"@\/ui\/projectJobsRoute"/);
    expect(projects).toMatch(/import\s*\{[^}]*\buseRouter\b[^}]*\}\s*from\s*"expo-router"/);
  });
});

describe("jobs.tsx route parameter (FR89)", () => {
  it("M51zzzb-AC2: reads the parameter, sets the filter outside the focus effect, preselects once per value", () => {
    expect(jobs).toMatch(/import\s*\{[^}]*\buseLocalSearchParams\b[^}]*\}\s*from\s*"expo-router"/);
    expect(jobs).toMatch(/import\s*\{[^}]*\bfilterFromJobsParam\b[^}]*\bnewJobProjectFromRoute\b[^}]*\}\s*from\s*"@\/ui\/projectJobsRoute"/);
    expect(jobs.includes("useLocalSearchParams<")).toBe(true);
    expect(jobs.includes("setFilter(filterFromJobsParam(")).toBe(true);
    expect(focusBody.includes("setFilter(")).toBe(false);
    expect(focusBody.includes("filterFromJobsParam")).toBe(false);
    expect(jobs).toMatch(/\bnewJobProjectFromRoute\(/);
    expect(jobs).toMatch(/useRef/);
  });

  it("M51zzzb-AC3: the filter still starts on All, nothing is stored, and the menu route has no parameter", () => {
    expect(jobs.includes("useState<ProjectFilter>(ALL_PROJECTS)")).toBe(true);
    expect(jobs.includes("AsyncStorage")).toBe(false);
    expect(jobs.includes("setItem")).toBe(false);
    expect(menu.includes('route: "/jobs",')).toBe(true);
    expect(menu).not.toMatch(/\/jobs\?/);
    expect(menu).not.toMatch(/route:\s*"\/jobs[^"]/);
  });
});
