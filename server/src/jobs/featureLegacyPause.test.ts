import { describe, it, expect } from "bun:test";
import { legacyPauseStep } from "./featureLegacyPause";
import type { Feature } from "./featureStore";

const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do ${title}`, builds_on });
const plan = { too_big: false as const, title: "T", jobs: [job("a"), job("b", [1]), job("c")], checks: { feature: "F", scenarios: [] }, checks_feature: "", checks_text: "" };
const base = (patch: Partial<Feature>): Feature => ({
  id: "f1",
  project: "demo",
  language: "typescript",
  description: "d",
  title: "t",
  state: "paused",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  ...patch,
});
const proposals = [{ at: "x", attempt: 1, jobs: [job("a")], answer: {}, accepted: false }];

describe("legacyPauseStep (M63o, FR116 already paused)", () => {
  it("M63o-AC4: the checks reason is the checks fix-up when a checks answer with a job list is on record, else the plan", () => {
    const reason = "The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.";
    expect(legacyPauseStep(base({ pause_reason: reason, checks_proposals: proposals }))).toEqual({ pause_step: "checks_fixup", pause_choices: ["try_again", "carry_on", "stop"], pause_suggested: "try_again" });
    expect(legacyPauseStep(base({ pause_reason: reason }))?.pause_step).toBe("plan");
    expect(legacyPauseStep(base({ pause_reason: reason }))?.pause_choices).toEqual(["try_again", "stop"]);
    expect(legacyPauseStep(base({ pause_reason: "The checks fix-up (feature checks for job 3) could not be made: x", checks_proposals: proposals }))?.pause_step).toBe("checks_fixup");
  });

  it("M63o-AC3: plan reasons give the plan step with try again and stop", () => {
    for (const reason of [
      "The feature model's plan did not fit the expected form 3 times: x.",
      "The feature plan could not be asked for: boom",
      'The project "demo" can no longer be found.',
      "The feature's plan can no longer be found.",
    ]) {
      expect(legacyPauseStep(base({ pause_reason: reason }))).toEqual({ pause_step: "plan", pause_choices: ["try_again", "stop"], pause_suggested: "try_again" });
    }
  });

  it("M63o-AC3: question reasons give the questions step with try again, carry on and stop", () => {
    for (const reason of [
      "The feature model's question did not fit the expected form 3 times: x.",
      "The feature questions could not be asked: boom",
      "The feature model could not be asked: boom",
    ]) {
      expect(legacyPauseStep(base({ pause_reason: reason }))).toEqual({ pause_step: "questions", pause_choices: ["try_again", "carry_on", "stop"], pause_suggested: "try_again" });
    }
  });

  it("M63o-AC3: fast forward and make job reasons", () => {
    expect(legacyPauseStep(base({ pause_reason: "The feature branch could not be moved on: x" }))).toEqual({ pause_step: "fast_forward", pause_choices: ["try_again", "stop"], pause_suggested: "try_again" });
    for (const reason of ["Job 2 could not be made: x", "The feature's first job could not be made: x", "The feature's branch could not be made: x"]) {
      expect(legacyPauseStep(base({ pause_reason: reason }))?.pause_step).toBe("make_job");
    }
  });

  it("M63o-AC3: a paused job gives the job step with FR106's choices", () => {
    const paused_job = { index: 2, job_id: "j", outcome: "stuck" as const };
    const f = base({ pause_reason: "Job 2 (b) is stuck: x", paused_job, plan, branch: "feature/x" });
    expect(legacyPauseStep(f)).toEqual({ pause_step: "job", pause_choices: ["try_again", "skip", "replan", "stop"], pause_suggested: "try_again" });
    const p1 = base({ pause_reason: "Job 1 (a) is stuck: x", paused_job: { ...paused_job, index: 1 }, plan });
    expect(legacyPauseStep(p1)?.pause_choices).toEqual(["try_again", "replan", "stop"]);
  });

  it("M63o-AC3: an unknown reason is the plan step before a branch and make job after; never only stop", () => {
    expect(legacyPauseStep(base({ pause_reason: "Something odd" }))?.pause_step).toBe("plan");
    expect(legacyPauseStep(base({ pause_reason: "Something odd", branch: "b" }))?.pause_step).toBe("make_job");
    expect(legacyPauseStep(base({ pause_reason: "Something odd", pause_choices: ["stop"] }))?.pause_choices).toEqual(["try_again", "stop"]);
    expect(legacyPauseStep(base({ pause_reason: "Something odd", pause_choices: [] }))?.pause_choices).toContain("try_again");
    expect(legacyPauseStep(base({}))?.pause_choices).toContain("try_again");
  });

  it("M63o-AC4: a feature that is not paused, or already has choices, is left alone", () => {
    expect(legacyPauseStep(base({ state: "planning", pause_reason: "x" }))).toBeNull();
    expect(legacyPauseStep(base({ pause_reason: "x", pause_choices: ["try_again", "stop"], pause_step: "plan" }))).toBeNull();
  });
});
