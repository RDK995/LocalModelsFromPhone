/**
 * M63f (FR111): structure of the one-project Jobs screen
 * (screens are .tsx, not bun-importable, so these tests read the source).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");
const projects = readFileSync(join(srcRoot, "app/projects.tsx"), "utf8");
const layout = readFileSync(join(srcRoot, "app/_layout.tsx"), "utf8");

describe("jobs.tsx heading (FR111)", () => {
  it("M63f-AC2: a project tap opens Jobs on Features; the heading is the project name on both tabs, one line, cut off with an ellipsis", () => {
    expect(projects.includes("router.push(jobsRouteForProject(item.name))")).toBe(true);
    expect(s).toMatch(/useState<JobsTab>\(INITIAL_JOBS_TAB\)/);
    expect(s).toMatch(/useEffect\(\(\) => \{\s*setTab\(INITIAL_JOBS_TAB\);\s*\}, \[project\]\)/);
    expect(s).toMatch(/<Stack\.Screen[\s\S]*?options=\{\{[\s\S]*?title: project[\s\S]*?headerTitle/);
    const start = s.indexOf("<Stack.Screen");
    const end = s.indexOf("/>", s.indexOf("headerTitle", start));
    const heading = s.slice(start, end);
    expect(heading).not.toMatch(/\btab\b/);
    expect(heading).toMatch(/numberOfLines=\{1\}/);
    expect(heading).toMatch(/ellipsizeMode="tail"/);
    const jobsScreen = layout.slice(layout.indexOf('name="jobs"'), layout.indexOf('name="job/[id]"'));
    for (const opt of ["headerLeft", "headerBackTitle", "headerBackVisible", "gestureEnabled"]) {
      expect(jobsScreen.includes(opt)).toBe(false);
      expect(heading.includes(opt)).toBe(false);
    }
  });
});

describe("jobs.tsx one project, no filter row (FR111)", () => {
  it("M63f-AC3: no filter row or All choice; the tab bar opens the list header; lists use the route's project", () => {
    for (const gone of ["projectFilterChoices", "filterRow", "setFilter", "styles.choice", "ALL_PROJECTS", "choice.testID"]) {
      expect(s.includes(gone)).toBe(false);
    }
    const headerStart = s.indexOf("ListHeaderComponent={");
    const afterHeader = s.slice(headerStart);
    expect(afterHeader).toMatch(/ListHeaderComponent=\{\s*<View>\s*<View style=\{tabBarStyle\(look\)\} testID="jobs-tab-bar">/);
    expect(s).toMatch(/const filter[^=\n]*= project;/);
    expect(s.includes("filterJobsByProject(jobs, filter, projects)")).toBe(true);
    expect(s.includes("filterFeaturesByProject(features, filter, projects)")).toBe(true);
    expect(s.includes("toFeatureCards(features, jobs, filter, projects)")).toBe(true);
  });
});

describe("jobs.tsx without a project (FR111)", () => {
  it("M63f-AC4: no project goes to Projects and renders no Jobs content, after all hooks", () => {
    expect(s).toMatch(/projectFromJobsParam\(projectParam\)/);
    const redirect = s.indexOf('<Redirect href="/projects" />');
    expect(redirect).toBeGreaterThan(-1);
    expect(s).toMatch(/if \(project === null\) \{?\s*return <Redirect href="\/projects" \/>;/);
    const lastHook = Math.max(s.lastIndexOf("useCallback("), s.lastIndexOf("useEffect("), s.lastIndexOf("useFocusEffect("));
    expect(redirect).toBeGreaterThan(lastHook);
    expect(s.indexOf("<FlatList")).toBeGreaterThan(redirect);
  });
});
