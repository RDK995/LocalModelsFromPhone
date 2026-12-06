import { describe, it, expect } from "bun:test";
import { mainJobsOptions } from "./index";

describe("mainJobsOptions (FR164 (4))", () => {
  it("switches the check menu on, beside the feature checks", () => {
    const jobs = mainJobsOptions({});
    expect(jobs.checkMenu).toBe(true);
    expect(jobs.featureChecks).toBe(true);
  });
});
