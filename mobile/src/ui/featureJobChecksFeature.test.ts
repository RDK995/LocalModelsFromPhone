import { describe, it, expect } from "bun:test";
import type { FeatureView } from "@shared/api";
import { featureJobChecks } from "./featureJobChecks";

function feat(over: Partial<FeatureView> = {}): FeatureView {
  return {
    id: "f1",
    project: "p",
    language: "typescript",
    description: "d",
    title: "t",
    state: "running",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const sc = (name: string) => ({ name, given: [{ new_step: "a thing" }], when: [], then: [] });

const PLAN = {
  too_big: false as const,
  title: "T",
  jobs: [
    { title: "First", request: "Do first", builds_on: [] },
    { title: "Second", request: "Do second", builds_on: [1] },
    { title: "Third", request: "Do third", builds_on: [1, 2] },
  ],
  checks: { feature: "x", scenarios: [sc("A"), sc("B"), sc("C"), sc("D")] },
  checks_feature: "Feature: x",
  checks_text: "t",
  check_jobs: [1, 2, 2, 3],
};

const RUN = {
  at: "2026-01-02T00:00:00Z",
  after_job: 2,
  commit: "abc",
  results: [
    { name: "A", result: "pass" as const },
    { name: "C", result: "fail" as const, detail: "boom" },
  ],
  passed: 1,
  total: 2,
  summary: "1 of 2 feature checks pass",
};

const firstLines = (lines: string[] | undefined) => (lines ?? []).map((t) => t.split("\n")[0]);

describe("M63l-AC2: featureJobChecks", () => {
  it("M63l-AC2: maps checks to jobs in order for a running feature", () => {
    const m = featureJobChecks(feat({ plan: PLAN }));
    expect(m).not.toBeNull();
    expect(firstLines(m!.get(1))).toEqual(["A"]);
    expect(firstLines(m!.get(2))).toEqual(["B", "C"]);
    expect(firstLines(m!.get(3))).toEqual(["D"]);
  });

  it("M63l-AC2: a check's line carries the words of its latest result, and others carry none", () => {
    const m = featureJobChecks(feat({ plan: PLAN, check_runs: [RUN] }));
    expect(m!.get(1)![0].split("\n")[0]).toBe("A: Passes");
    expect(m!.get(2)![0].split("\n")[0]).toBe("B");
    expect(m!.get(2)![1].split("\n")[0]).toBe("C: Fails — boom");
    expect(m!.get(3)![0].split("\n")[0]).toBe("D");
    const all = [...m!.values()].flat().join("|");
    expect(all).not.toContain("D: ");
    expect(all).not.toContain("B: ");
  });

  it("M63l-AC2: uses the latest run only", () => {
    const older = { ...RUN, results: [{ name: "A", result: "fail" as const }] };
    const m = featureJobChecks(feat({ plan: PLAN, check_runs: [older, RUN] }));
    expect(m!.get(1)![0].split("\n")[0]).toBe("A: Passes");
  });

  it("M63l-AC2: no result words before any run", () => {
    const none = featureJobChecks(feat({ plan: PLAN }));
    const empty = featureJobChecks(feat({ plan: PLAN, check_runs: [] }));
    for (const m of [none!, empty!]) {
      const all = [...m.values()].flat().join("|");
      expect(all).not.toMatch(/Passes|Fails|Not yet runnable/);
    }
  });

  it("M63l-AC2: each line is the check's text, with the scenario steps under the name", () => {
    const m = featureJobChecks(feat({ plan: PLAN }));
    expect(m!.get(1)![0]).toBe("A\nGiven a thing");
  });

  it("M63l-AC2: null without check_jobs", () => {
    expect(featureJobChecks(feat({ plan: { ...PLAN, check_jobs: undefined } }))).toBeNull();
  });

  it("M63l-AC2: null without a plan", () => {
    expect(featureJobChecks(feat())).toBeNull();
  });

  it("M63l-AC2: null for a too-big plan", () => {
    const tooBig = { too_big: true, reason: "r", suggested_split: [] } as unknown as FeatureView["plan"];
    expect(featureJobChecks(feat({ plan: tooBig }))).toBeNull();
  });

  it("M63l-AC2: null while waiting for plan approval", () => {
    expect(featureJobChecks(feat({ state: "waiting_for_plan_approval", plan: PLAN }))).toBeNull();
  });
});
