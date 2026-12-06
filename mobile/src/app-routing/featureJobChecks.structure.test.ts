import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "app", "feature", "[id].tsx"), "utf8");

describe("M63l-AC1: plan screen shows checks under each job", () => {
  it("M63l-AC1: calls planJobChecks(", () => {
    expect(src).toContain("planJobChecks(");
  });
  it("M63l-AC1: the per-job check testID is inside the plan branch", () => {
    const start = src.indexOf("testID=\"feature-plan\"");
    const end = src.indexOf("testID=\"feature-plan-approve\"");
    const at = src.indexOf("feature-plan-job-");
    expect(start).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(start);
    expect(at).toBeLessThan(end);
  });
  it("M63l-AC1: the fallback still renders plan.checksText", () => {
    expect(src).toContain("plan.checksText");
  });
});

describe("M63s-AC3: jobs with no feature check show no check", () => {
  it("M63s-AC3: calls noCheckJobs(", () => {
    expect(src).toContain("noCheckJobs(");
  });
  it("M63s-AC3: the plan section renders the no check line for a job", () => {
    const start = src.indexOf("testID=\"feature-plan\"");
    const end = src.indexOf("testID=\"feature-plan-approve\"");
    const at = src.indexOf("feature-plan-no-check-");
    expect(start).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(start);
    expect(at).toBeLessThan(end);
    expect(src).toContain("no check");
  });
  it("M63s-AC3: the job list renders the no check line for a job", () => {
    const start = src.indexOf("testID=\"feature-jobs\"");
    const at = src.indexOf("feature-job-no-check-");
    expect(start).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(start);
    expect(src).toContain("no check");
  });
});
