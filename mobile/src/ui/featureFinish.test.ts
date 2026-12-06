import { describe, it, expect } from "bun:test";
import type { FeatureCheckRun, FeatureState, FeatureView } from "@shared/api";
import {
  STOP_CONFIRM_MESSAGE,
  STOP_CONFIRM_TITLE,
  canStopFeature,
  checksView,
  doneView,
  pauseChoicesView,
  sendReplan,
  sendSkip,
  sendTryAgain,
} from "./featureFinish";
import { planView } from "./featurePlan";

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

function run(over: Partial<FeatureCheckRun> = {}): FeatureCheckRun {
  return {
    at: "2026-01-01T00:00:00Z",
    after_job: 1,
    commit: "abc",
    results: [
      { name: "A", result: "pass" },
      { name: "B", result: "fail", detail: "bad" },
      { name: "C", result: "not_yet_runnable" },
    ],
    passed: 1,
    total: 3,
    summary: "1 of 3 feature checks pass",
    ...over,
  };
}

describe("M63-AC1: checksView", () => {
  it("is null with no runs", () => {
    expect(checksView(feat())).toBeNull();
    expect(checksView(feat({ check_runs: [] }))).toBeNull();
  });
  it("shows n of m and each result in words, using the latest run", () => {
    const old = run({ summary: "0 of 3 feature checks pass", passed: 0 });
    const v = checksView(feat({ check_runs: [old, run()] }));
    expect(v?.summary).toBe("1 of 3 feature checks pass");
    expect(v?.rows.map((r) => r.text)).toEqual([
      "A: Passes",
      "B: Fails — bad",
      "C: Not yet runnable",
    ]);
    expect(v?.rows.map((r) => r.result)).toEqual(["pass", "fail", "not_yet_runnable"]);
    expect(v?.rows[0].name).toBe("A");
  });
});

describe("M63-AC2: pause choices, stop, send", () => {
  it("lists try again (suggested, first), skip only when allowed, re-plan", () => {
    const all = pauseChoicesView(feat({ state: "paused", pause_choices: ["stop", "replan", "skip", "try_again"] }));
    expect(all).toEqual([
      { choice: "try_again", label: "Try again (suggested)", suggested: true },
      { choice: "skip", label: "Skip this job", suggested: false },
      { choice: "replan", label: "Re-plan the rest", suggested: false },
    ]);
    const noSkip = pauseChoicesView(feat({ state: "paused", pause_choices: ["try_again", "replan", "stop"] }));
    expect(noSkip.map((c) => c.choice)).toEqual(["try_again", "replan"]);
  });
  it("is empty when not paused", () => {
    expect(pauseChoicesView(feat({ state: "running", pause_choices: ["try_again"] }))).toEqual([]);
    expect(pauseChoicesView(feat({ state: "paused" }))).toEqual([]);
  });
  it("canStopFeature is true until the feature has ended", () => {
    const states: FeatureState[] = [
      "asking", "waiting_for_you", "planning", "waiting_for_plan_approval", "running", "paused", "done", "stopped", "not_agreed",
    ];
    const got = Object.fromEntries(states.map((s) => [s, canStopFeature(feat({ state: s }))]));
    expect(got).toEqual({
      asking: true, waiting_for_you: true, planning: true, waiting_for_plan_approval: true, running: true, paused: true,
      done: false, stopped: false, not_agreed: false,
    });
  });
  it("has the confirmation words", () => {
    expect(STOP_CONFIRM_TITLE).toBe("Stop this feature?");
    expect(STOP_CONFIRM_MESSAGE).toBe(
      "Any job running now is stopped and thrown away. The feature branch is kept with every approved job."
    );
  });
  it("sendTryAgain, sendSkip and sendReplan call their client method once and map errors", async () => {
    const f = feat();
    const calls: string[] = [];
    expect(await sendTryAgain({ tryAgainFeature: async (id) => (calls.push("t" + id), f) }, "f1")).toEqual({ ok: true, feature: f });
    expect(await sendSkip({ skipFeatureJob: async (id) => (calls.push("s" + id), f) }, "f1")).toEqual({ ok: true, feature: f });
    expect(await sendReplan({ replanFeature: async (id) => (calls.push("r" + id), f) }, "f1")).toEqual({ ok: true, feature: f });
    expect(calls).toEqual(["tf1", "sf1", "rf1"]);
    const boom = async () => { throw new Error("x"); };
    expect((await sendTryAgain({ tryAgainFeature: boom }, "f1")).ok).toBe(false);
    expect((await sendSkip({ skipFeatureJob: boom }, "f1")).ok).toBe(false);
    const bad = await sendReplan({ replanFeature: boom }, "f1");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.message.length).toBeGreaterThan(0);
  });
});

describe("M63-AC3: doneView and re-plan plan", () => {
  it("is null unless done", () => {
    expect(doneView(feat({ state: "running" }))).toBeNull();
  });
  it("shows final checks, branch, and nothing merged or pushed", () => {
    const v = doneView(feat({ state: "done", branch: "feature/x", check_runs: [run()] }));
    expect(v).toEqual({
      checksText: "1 of 3 feature checks pass",
      branchText: "Feature branch: feature/x",
      nothingMergedText: "Nothing was merged or pushed.",
    });
    const none = doneView(feat({ state: "done" }));
    expect(none?.checksText).toBe("No feature checks were run");
    expect(none?.branchText).toBe("Feature branch: unknown");
  });
  it("planView during a re-plan lists kept jobs plus the proposed ones", () => {
    const j = (t: string, b: number[] = []) => ({ title: t, request: "r " + t, builds_on: b });
    const v = planView(
      feat({
        state: "waiting_for_plan_approval",
        plan: {
          too_big: false,
          title: "T",
          jobs: [j("One"), j("Two", [1]), j("Three", [2])],
          checks: { feature: "x", scenarios: [] },
          checks_feature: "Feature: x",
          checks_text: "c",
        },
        replan: {
          from_index: 2,
          reason: "r",
          handoff_note: "h",
          proposed: [j("New two", [1]), j("New three", [2])],
          rejections: [],
          started_at: "2026-01-01T00:00:00Z",
        },
      })
    );
    expect(v?.kind).toBe("plan");
    if (v?.kind === "plan") {
      expect(v.jobs.map((x) => `${x.number}. ${x.title}`)).toEqual(["1. One", "2. New two", "3. New three"]);
      expect(v.jobs[1].buildsOn).toBe("Builds on: job 1");
    }
  });
});
