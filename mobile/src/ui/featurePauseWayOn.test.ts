import { describe, it, expect } from "bun:test";
import type { FeatureView } from "@shared/api";
import { canStopFeature, pauseChoicesView, pauseStepText, sendCarryOn } from "./featureFinish";

function feat(over: Partial<FeatureView> = {}): FeatureView {
  return {
    id: "f1",
    project: "p",
    language: "typescript",
    description: "d",
    title: "t",
    state: "paused",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

describe("M63s-AC2: pause way on", () => {
  it("checks_fixup pause offers try again (suggested) then carry on without it", () => {
    const v = pauseChoicesView(
      feat({ pause_step: "checks_fixup", pause_choices: ["try_again", "carry_on", "stop"], pause_suggested: "try_again" })
    );
    expect(v).toEqual([
      { choice: "try_again", label: "Try again (suggested)", suggested: true },
      { choice: "carry_on", label: "Carry on without it", suggested: false },
    ]);
  });
  it("plan pause gives no carry on", () => {
    const v = pauseChoicesView(feat({ pause_step: "plan", pause_choices: ["try_again", "stop"] }));
    expect(v.map((c) => c.choice)).toEqual(["try_again"]);
  });
  it("job pause keeps skip and replan, in order", () => {
    const v = pauseChoicesView(
      feat({ pause_step: "job", pause_choices: ["replan", "skip", "carry_on", "try_again", "stop"] })
    );
    expect(v.map((c) => c.choice)).toEqual(["try_again", "carry_on", "skip", "replan"]);
  });
  it("pauseStepText names the step and the reason, null when not paused or no step", () => {
    const steps = ["questions", "plan", "re_plan", "fast_forward", "make_job", "job", "checks_fixup"] as const;
    const texts = steps.map((s) => pauseStepText(feat({ pause_step: s, pause_reason: "it broke" })));
    for (const t of texts) {
      expect(t).not.toBeNull();
      expect(t as string).toContain("it broke");
    }
    expect(new Set(texts).size).toBe(steps.length);
    expect(pauseStepText(feat({ state: "running", pause_step: "plan", pause_reason: "x" }))).toBeNull();
    expect(pauseStepText(feat({ pause_reason: "x" }))).toBeNull();
    expect(pauseStepText(feat({ pause_step: "plan" }))).not.toBeNull();
  });
  it("canStopFeature is true while paused", () => {
    expect(canStopFeature(feat())).toBe(true);
  });
  it("sendCarryOn calls carryOnFeature once and maps a thrown error", async () => {
    const f = feat();
    const calls: string[] = [];
    expect(await sendCarryOn({ carryOnFeature: async (id) => (calls.push(id), f) }, "f1")).toEqual({ ok: true, feature: f });
    expect(calls).toEqual(["f1"]);
    const bad = await sendCarryOn({ carryOnFeature: async () => { throw new Error("x"); } }, "f1");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.message.length).toBeGreaterThan(0);
  });
});
