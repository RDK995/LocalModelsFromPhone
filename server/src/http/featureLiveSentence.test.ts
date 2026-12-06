import { describe, it, expect } from "bun:test";
import { waitingSentence } from "./featureRoutes";
import type { Feature } from "../jobs/featureStore";
import type { JobState } from "../jobs/jobStore";

/**
 * M63r C1 / FR117: the plain sentence GET /v1/features/{id}/live gives between calls. A running feature's sentence follows its
 * current job's state; every other feature state keeps its own sentence.
 */

const feature = (state: Feature["state"], extra: Partial<Feature> = {}): Feature =>
  ({ id: "f", project: "p", language: "typescript", description: "d", title: "t", state, questions: [], created_at: "", updated_at: "", ...extra }) as Feature;

describe("waitingSentence (M63r C1, FR117)", () => {
  const running = feature("running", { current_job: 2 });

  const byJobState: [JobState, string][] = [
    ["waiting_for_you", "Waiting for you"],
    ["ready_for_sign_off", "Waiting for you"],
    ["queued", "Job 2 is waiting to start"],
    ["approved", "Job 2 is waiting to start"],
    ["running", "Job 2 is running"],
    ["clarifying", "Job 2 is running"],
    ["stuck", "Job 2 is starting"],
  ];
  for (const [jobState, sentence] of byJobState) {
    it(`a running feature whose current job is ${jobState} says "${sentence}"`, () => {
      expect(waitingSentence(running, jobState)).toBe(sentence);
    });
  }

  it("a running feature with no job found keeps the starting sentence", () => {
    expect(waitingSentence(running)).toBe("Job 2 is starting");
  });

  it("a running feature with no current job says the job is starting", () => {
    expect(waitingSentence(feature("running"))).toBe("The job is starting");
  });

  it("waiting for the Mac comes first on a running feature", () => {
    expect(waitingSentence(feature("running", { current_job: 2, waiting_for_mac: true }), "running")).toBe("Waiting for the Mac");
  });

  const byFeatureState: [Feature["state"], string][] = [
    ["waiting_for_you", "Waiting for you"],
    ["waiting_for_plan_approval", "Waiting for you"],
    ["paused", "Waiting for you"],
    ["asking", "Getting the next step ready"],
    ["planning", "Getting the next step ready"],
    ["done", "The feature is done"],
    ["stopped", "The feature was stopped"],
    ["not_agreed", "The plan was not agreed"],
  ];
  for (const [state, sentence] of byFeatureState) {
    it(`a ${state} feature says "${sentence}" whatever its job is doing`, () => {
      expect(waitingSentence(feature(state, { current_job: 2 }), "running")).toBe(sentence);
    });
  }
});
