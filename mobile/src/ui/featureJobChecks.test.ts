import { describe, it, expect } from "bun:test";
import type { FeatureView } from "@shared/api";
import { noCheckJobs, planJobChecks, scenarioText } from "./featureJobChecks";

function feat(over: Partial<FeatureView> = {}): FeatureView {
  return {
    id: "f1",
    project: "p",
    language: "typescript",
    description: "d",
    title: "t",
    state: "waiting_for_plan_approval",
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
  check_jobs: [1, 1, 2, 3],
};

describe("M63l-AC1: scenarioText", () => {
  it("M63l-AC1: renders name, Given/When/Then/And, args filled and {string} quoted", () => {
    const text = scenarioText({
      name: "Adds",
      given: [{ phrase: "a user named {string}", args: ["Ann"] }, { new_step: "a cart" }],
      when: [{ phrase: "she adds {int} items", args: ["3"] }],
      then: [{ phrase: "total is {float}", args: ["4.5"] }, { new_step: "it shows" }],
    });
    expect(text).toBe(
      ["Adds", "Given a user named \"Ann\"", "And a cart", "When she adds 3 items", "Then total is 4.5", "And it shows"].join("\n")
    );
  });
  it("M63l-AC1: tolerates malformed input", () => {
    expect(scenarioText(null)).toBe("");
    expect(scenarioText("x")).toBe("");
    expect(scenarioText({ name: "Only" })).toBe("Only");
    expect(scenarioText({ name: "N", given: "bad", when: [null, 3] })).toBe("N");
  });
});

describe("M63l-AC1: planJobChecks", () => {
  it("M63l-AC1: maps checks to jobs in order", () => {
    const m = planJobChecks(feat({ plan: PLAN }));
    expect(m).not.toBeNull();
    expect(m!.get(1)!.map((t) => t.split("\n")[0])).toEqual(["A", "B"]);
    expect(m!.get(2)!.map((t) => t.split("\n")[0])).toEqual(["C"]);
    expect(m!.get(3)!.map((t) => t.split("\n")[0])).toEqual(["D"]);
  });
  it("M63l-AC1: null without check_jobs", () => {
    const old = { ...PLAN, check_jobs: undefined };
    expect(planJobChecks(feat({ plan: old }))).toBeNull();
  });
  it("M63l-AC1: null outside waiting_for_plan_approval, without a plan, or too big", () => {
    expect(planJobChecks(feat({ state: "running", plan: PLAN }))).toBeNull();
    expect(planJobChecks(feat())).toBeNull();
    expect(
      planJobChecks(feat({ plan: { too_big: true, reason: "r", suggested_split: [] } as unknown as FeatureView["plan"] }))
    ).toBeNull();
  });
  it("M63l-AC1: a waiting re-plan keeps early jobs' checks and shows the proposed ones", () => {
    const m = planJobChecks(
      feat({
        plan: PLAN,
        replan: {
          from_index: 2,
          reason: "r",
          handoff_note: "h",
          proposed: [
            { title: "N2", request: "r", builds_on: [1] },
            { title: "N3", request: "r", builds_on: [2] },
          ],
          proposed_checks: { proposal: { feature: "x", scenarios: [sc("X"), sc("Y"), sc("Z")] }, check_jobs: [2, 3, 3] },
          rejections: [],
          started_at: "2026-01-01T00:00:00Z",
        },
      })
    );
    expect(m!.get(1)!.map((t) => t.split("\n")[0])).toEqual(["A", "B"]);
    expect(m!.get(2)!.map((t) => t.split("\n")[0])).toEqual(["X"]);
    expect(m!.get(3)!.map((t) => t.split("\n")[0])).toEqual(["Y", "Z"]);
    const all = [...m!.values()].flat().join("|");
    expect(all).not.toContain("C\n");
    expect(all).not.toContain("D");
  });
});

describe("M63s-AC3: noCheckJobs", () => {
  it("M63s-AC3: gives the job numbers listed in no_check_jobs", () => {
    expect(noCheckJobs(feat({ plan: { ...PLAN, no_check_jobs: [2] } }))).toEqual(new Set([2]));
  });
  it("M63s-AC3: empty set when the field is absent or there is no plan", () => {
    expect(noCheckJobs(feat({ plan: PLAN }))).toEqual(new Set());
    expect(noCheckJobs(feat())).toEqual(new Set());
  });
});
