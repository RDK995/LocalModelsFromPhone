import { describe, it, expect } from "bun:test";
import type { FeatureView } from "@shared/api";
import {
  featureJobRows,
  planView,
  sendFeatureStop,
  sendPlanApprove,
  sendPlanReject,
} from "./featurePlan";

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

const PLAN = {
  too_big: false as const,
  title: "T",
  jobs: [
    { title: "First", request: "Do first", builds_on: [] },
    { title: "Second", request: "Do second", builds_on: [1] },
    { title: "Third", request: "Do third", builds_on: [1, 2] },
  ],
  checks: { feature: "x", scenarios: [] },
  checks_feature: "Feature: x",
  checks_text: "Scenario: a\n  Given b",
};

describe("M62-AC1: planView plan", () => {
  it("lists titles, requests, builds on, and the checks text; approve and reject", () => {
    const v = planView(feat({ plan: PLAN }));
    expect(v).toEqual({
      kind: "plan",
      jobs: [
        { number: 1, title: "First", request: "Do first", buildsOn: null },
        { number: 2, title: "Second", request: "Do second", buildsOn: "Builds on: job 1" },
        { number: 3, title: "Third", request: "Do third", buildsOn: "Builds on: job 1, job 2" },
      ],
      checksText: "Scenario: a\n  Given b",
      actions: ["approve", "reject"],
    });
  });
  it("is null outside waiting_for_plan_approval or without a plan", () => {
    expect(planView(feat({ state: "running", plan: PLAN }))).toBeNull();
    expect(planView(feat({ state: "planning", plan: PLAN }))).toBeNull();
    expect(planView(feat())).toBeNull();
  });
});

describe("M62-AC2: planView too big", () => {
  it("has reason and split, and never approve", () => {
    const v = planView(
      feat({ plan: { too_big: true, reason: "Too much", suggested_split: ["One", "Two"] } })
    );
    expect(v).toEqual({ kind: "too_big", reason: "Too much", split: ["One", "Two"], actions: ["reject", "stop"] });
    expect(v?.actions.includes("approve" as never)).toBe(false);
  });
});

describe("M62-AC1: send helpers", () => {
  it("approve calls approveFeaturePlan and maps success and failure", async () => {
    const calls: string[] = [];
    const f = feat();
    const ok = await sendPlanApprove({ approveFeaturePlan: async (id) => (calls.push(id), f) }, "f1");
    expect(ok).toEqual({ ok: true, feature: f });
    expect(calls).toEqual(["f1"]);
    const bad = await sendPlanApprove({ approveFeaturePlan: async () => { throw new Error("nope"); } }, "f1");
    expect(bad.ok).toBe(false);
  });
  it("reject sends the trimmed note; an empty note is refused without a call", async () => {
    const calls: Array<[string, string]> = [];
    const f = feat();
    const client = { rejectFeaturePlan: async (id: string, n: string) => (calls.push([id, n]), f) };
    expect(await sendPlanReject(client, "f1", "  smaller  ")).toEqual({ ok: true, feature: f });
    expect(calls).toEqual([["f1", "smaller"]]);
    const empty = await sendPlanReject(client, "f1", "   ");
    expect(empty.ok).toBe(false);
    expect(calls.length).toBe(1);
    const bad = await sendPlanReject({ rejectFeaturePlan: async () => { throw new Error("x"); } }, "f1", "n");
    expect(bad.ok).toBe(false);
  });
  it("stop calls stopFeature and maps failure", async () => {
    const calls: string[] = [];
    const f = feat({ state: "stopped" });
    expect(await sendFeatureStop({ stopFeature: async (id) => (calls.push(id), f) }, "f1")).toEqual({
      ok: true,
      feature: f,
    });
    expect(calls).toEqual(["f1"]);
    const bad = await sendFeatureStop({ stopFeature: async () => { throw new Error("x"); } }, "f1");
    expect(bad.ok).toBe(false);
  });
});

describe("M62-AC3: featureJobRows", () => {
  it("is empty without jobs", () => {
    expect(featureJobRows(feat())).toEqual([]);
    expect(featureJobRows(feat({ jobs: [] }))).toEqual([]);
  });
  it("labels each job with its state words, using index or position", () => {
    const rows = featureJobRows(
      feat({
        state: "running",
        jobs: [
          { id: "a", title: "A", outcome: "approved" },
          { id: "b", title: "B", outcome: "stuck", index: 2 },
          { id: "c", title: "C" },
          { id: "d", title: "D", outcome: "not_agreed", index: 4 },
          { id: "e", title: "E", outcome: "thrown_away", index: 5 },
        ],
      })
    );
    expect(rows).toEqual([
      { number: 1, id: "a", label: "Job 1: A — Approved", state: "Approved" },
      { number: 2, id: "b", label: "Job 2: B — Stuck", state: "Stuck" },
      { number: 3, id: "c", label: "Job 3: C — In progress", state: "In progress" },
      { number: 4, id: "d", label: "Job 4: D — Not agreed", state: "Not agreed" },
      { number: 5, id: "e", label: "Job 5: E — Thrown away", state: "Thrown away" },
    ]);
  });
});
