/**
 * M63b (FR109): structure of the Jobs screen's Features | Jobs tabs (screens
 * are .tsx, not bun-importable, so these tests read the source).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");

describe("jobs.tsx Features | Jobs tabs (FR109)", () => {
  it("M63b-AC1: JOBS_TABS renders both tab testIDs after the filter row", () => {
    const filterRow = s.indexOf("projectFilterChoices(projects)");
    const tabs = s.indexOf("JOBS_TABS.map");
    expect(filterRow).toBeGreaterThan(-1);
    expect(tabs).toBeGreaterThan(filterRow);
    expect(s).toMatch(/testID=\{t\.testID\}/);
    expect(s).toMatch(/accessibilityRole="tab"/);
    expect(s).toMatch(/look\.segmentSelected/);
  });

  it("M63b-AC1: the tab is state that opens on Features and is never stored", () => {
    expect(s).toMatch(/useState<JobsTab>\(INITIAL_JOBS_TAB\)/);
    expect(s).not.toMatch(/AsyncStorage|SecureStore|setItem/);
    const focus = s.indexOf("useFocusEffect(");
    const focusEnd = s.indexOf("[mode]", focus);
    const reset = s.indexOf("setTab(INITIAL_JOBS_TAB)", focus);
    expect(reset).toBeGreaterThan(focus);
    expect(reset).toBeLessThan(focusEnd);
    const filterSet = s.indexOf("setFilter(filterFromJobsParam(");
    expect(filterSet).toBeGreaterThan(-1);
    const near = s.slice(Math.max(0, filterSet - 120), filterSet + 120);
    expect(near).toMatch(/setTab\(INITIAL_JOBS_TAB\)/);
  });

  it("M63b-AC1: both tabs' lists use the filter", () => {
    expect(s).toMatch(/filterFeaturesByProject\(features, filter, projects\)/);
    expect(s).toMatch(/filterJobsByProject\(jobs, filter, projects\)/);
  });

  it("M63b-AC2: job rows are single jobs only; delete-all is on the Jobs tab only", () => {
    expect(s).toMatch(/singleJobsOnly\(filterJobsByProject\(jobs, filter, projects\)\)/);
    expect(s).toMatch(/confirmDeleteDead\(askWithAlert\("Delete"\), clientRef\.current, filter\)/);
    const link = s.indexOf('testID="jobs-delete-dead"');
    const guard = s.lastIndexOf('tab === "jobs"', link);
    expect(guard).toBeGreaterThan(s.indexOf("ListFooterComponent"));
    expect(s.indexOf('testID="jobs-delete-dead-message"')).toBeGreaterThan(guard);
  });

  it("M63b-AC3: New feature only on Features, New job only on Jobs", () => {
    expect(s).toMatch(/newFeatureFormTarget\(filter, projects,/);
    expect(s).not.toMatch(/newFeatureTarget\(/);
    expect(s.includes('testID="feature-new-message"')).toBe(true);
    const formArea = s.indexOf("keyExtractor") + 1;
    expect(s.indexOf('styles.form')).toBeGreaterThan(formArea);
    const featureGuard = s.indexOf('{tab === "features" && (\n          <View', formArea);
    const jobGuard = s.indexOf('{tab === "jobs" && (\n          <View', formArea);
    expect(featureGuard).toBeGreaterThan(formArea);
    expect(jobGuard).toBeGreaterThan(formArea);
    const featureInput = s.indexOf('testID="feature-description-input"');
    const jobInput = s.indexOf('testID="job-request-input"');
    const featureSection = featureGuard < jobGuard ? [featureGuard, jobGuard] : [featureGuard, s.length];
    const jobSection = jobGuard < featureGuard ? [jobGuard, featureGuard] : [jobGuard, s.length];
    expect(featureInput).toBeGreaterThan(featureSection[0]);
    expect(featureInput).toBeLessThan(featureSection[1]);
    expect(jobInput).toBeGreaterThan(jobSection[0]);
    expect(jobInput).toBeLessThan(jobSection[1]);
    expect(s.indexOf('testID="job-new-message"')).toBeGreaterThan(jobSection[0]);
    expect(s.indexOf('testID="job-new-message"')).toBeLessThan(jobSection[1]);
    expect(s.indexOf('testID="feature-new-message"')).toBeGreaterThan(featureSection[0]);
    expect(s.indexOf('testID="feature-new-message"')).toBeLessThan(featureSection[1]);
  });

  it("M63b-AC4: each tab shows its own empty words", () => {
    expect(s).toMatch(/noFeaturesMessage\(filter,/);
    expect(s).toMatch(/noSingleJobsMessage\(filter,/);
    expect(s.includes('testID="features-empty"')).toBe(true);
    expect(s.includes('testID="jobs-filter-empty"')).toBe(true);
    expect(s).not.toMatch(/noJobsForProjectMessage/);
  });
});
