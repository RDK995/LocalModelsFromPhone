import { describe, it, expect } from "bun:test";
import { validateFeatureReplan } from "./featurePlan";

/** M60-T4 / FR106: the re-plan reply check. */
const job = (n: number, builds_on: number[] = []) => ({ title: `Job ${n}`, request: `Do the change number ${n}`, builds_on });

describe("validateFeatureReplan (FR106)", () => {
  it("accepts a good list, trimmed, numbered from the paused job", () => {
    const r = validateFeatureReplan({ jobs: [{ title: " A ", request: " do a ", builds_on: [1] }, job(3, [1, 2])] }, 2);
    expect(r).toEqual({ ok: true, jobs: [{ title: "A", request: "do a", builds_on: [1] }, job(3, [1, 2])] });
  });

  it("refuses an empty list and a reply that is not an object", () => {
    expect(validateFeatureReplan({ jobs: [] }, 2).ok).toBe(false);
    expect(validateFeatureReplan({}, 2).ok).toBe(false);
    expect(validateFeatureReplan("nope", 2).ok).toBe(false);
  });

  it("refuses too many jobs: 6 - (from - 1) fit", () => {
    const jobs = (n: number) => Array.from({ length: n }, (_, i) => job(i + 1));
    expect(validateFeatureReplan({ jobs: jobs(5) }, 2).ok).toBe(true);
    expect(validateFeatureReplan({ jobs: jobs(6) }, 2).ok).toBe(false);
    expect(validateFeatureReplan({ jobs: jobs(6) }, 1).ok).toBe(true);
    expect(validateFeatureReplan({ jobs: jobs(7) }, 1).ok).toBe(false);
  });

  it("refuses a builds_on naming the job itself or a later job, or not a job number", () => {
    expect(validateFeatureReplan({ jobs: [job(1, [2])] }, 2).ok).toBe(false); // itself
    expect(validateFeatureReplan({ jobs: [job(1, [3])] }, 2).ok).toBe(false); // later
    expect(validateFeatureReplan({ jobs: [job(1), job(2, [3])] }, 2).ok).toBe(false);
    expect(validateFeatureReplan({ jobs: [job(1, [0])] }, 2).ok).toBe(false);
    expect(validateFeatureReplan({ jobs: [job(1, [1.5])] }, 2).ok).toBe(false);
    expect(validateFeatureReplan({ jobs: [job(1, [1])] }, 2).ok).toBe(true);
  });

  it("refuses a job with no title or no request", () => {
    expect(validateFeatureReplan({ jobs: [{ title: "", request: "x", builds_on: [] }] }, 2).ok).toBe(false);
    expect(validateFeatureReplan({ jobs: [{ title: "x", request: " ", builds_on: [] }] }, 2).ok).toBe(false);
  });
});
