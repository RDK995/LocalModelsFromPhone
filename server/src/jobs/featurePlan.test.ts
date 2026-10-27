import { describe, it, expect } from "bun:test";
import { MAX_FEATURE_JOBS, featurePlanSchema, validateFeaturePlan, FEATURE_PLAN_INSTRUCTION } from "./featurePlan";

const LIB = ["the visitor {string} arrives"];
const scenario = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: "the visitor asks for a shout" }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const job = (n: number, builds_on: number[] = []) => ({ title: `Job ${n}`, request: `Do the change number ${n}`, builds_on });
const plan = (over: Record<string, unknown> = {}) => ({
  too_big: false,
  title: "Shout option",
  jobs: [job(1), job(2, [1])],
  checks: { feature: "Shout option", scenarios: [scenario("Shout at Ann"), scenario("Shout at Bob")] },
  ...over,
});
const checks = (n: number) => ({ feature: "Shout option", scenarios: Array.from({ length: n }, (_, i) => scenario(`Check ${i + 1}`)) });

describe("validateFeaturePlan (M55, FR103)", () => {
  it("accepts a good plan and renders the checks into .feature text", () => {
    const r = validateFeaturePlan(plan(), LIB);
    expect(r.ok).toBe(true);
    if (r.ok && !r.plan.too_big) {
      expect(r.plan.jobs.length).toBe(2);
      expect(r.plan.checks_feature.startsWith("Feature:")).toBe(true);
      expect(r.plan.checks_feature.match(/Scenario:/g)?.length).toBe(2);
      expect(r.plan.checks_feature).toContain("Given ");
      expect(r.plan.checks_text).toContain("Feature:");
    }
  });

  it("accepts four feature checks", () => {
    const r = validateFeaturePlan(plan({ checks: checks(4) }), LIB);
    expect(r.ok).toBe(true);
    if (r.ok && !r.plan.too_big) expect(r.plan.checks_feature.match(/Scenario:/g)?.length).toBe(4);
  });

  it("refuses seven jobs, naming the count", () => {
    const r = validateFeaturePlan(plan({ jobs: Array.from({ length: 7 }, (_, i) => job(i + 1)) }), LIB);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.detail).toContain(`there are 7 jobs, more than ${MAX_FEATURE_JOBS}`);
  });

  it("refuses a job building on a later job", () => {
    const r = validateFeaturePlan(plan({ jobs: [job(1), job(2, [3]), job(3)] }), LIB);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.detail).toContain("job 2 builds on job 3, which is not an earlier job");
  });

  it("refuses a job building on an unknown job", () => {
    const r = validateFeaturePlan(plan({ jobs: [job(1), job(2, [9])] }), LIB);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.detail).toContain("job 2 builds on job 9");
  });

  it("refuses one feature check and five feature checks", () => {
    for (const n of [1, 5]) {
      const r = validateFeaturePlan(plan({ checks: checks(n) }), LIB);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.detail).toContain(`there are ${n} feature checks, not 2 to 4`);
    }
  });

  it("refuses empty titles, requests, no jobs and checks that break the scenario rules; never throws", () => {
    expect(validateFeaturePlan(plan({ title: " " }), LIB).ok).toBe(false);
    expect(validateFeaturePlan(plan({ jobs: [] }), LIB).ok).toBe(false);
    expect(validateFeaturePlan(plan({ jobs: [{ title: "", request: "x", builds_on: [] }] }), LIB).ok).toBe(false);
    expect(validateFeaturePlan(plan({ jobs: [{ title: "x", request: "", builds_on: [] }] }), LIB).ok).toBe(false);
    expect(validateFeaturePlan(plan({ jobs: [{ title: "x", request: "y", builds_on: [1.5] }] }), LIB).ok).toBe(false);
    const broken = validateFeaturePlan(plan({ checks: { feature: "F", scenarios: [{ name: "a" }, scenario("b")] } }), LIB);
    expect(broken.ok).toBe(false);
    for (const v of [undefined, null, 5, "x", [], { too_big: "yes" }, plan({ checks: 3 })]) expect(validateFeaturePlan(v, LIB).ok).toBe(false);
  });

  it("accepts a too-big answer with a split and refuses one without a reason or split", () => {
    const ok = validateFeaturePlan({ too_big: true, reason: "Needs eight jobs", suggested_split: ["Part one", "Part two"] }, LIB);
    expect(ok.ok && ok.plan.too_big).toBe(true);
    expect(validateFeaturePlan({ too_big: true, reason: "", suggested_split: ["a"] }, LIB).ok).toBe(false);
    expect(validateFeaturePlan({ too_big: true, reason: "r", suggested_split: [] }, LIB).ok).toBe(false);
  });

  it("the instruction carries the small-job guidance and the schema allows both answers", () => {
    expect(FEATURE_PLAN_INSTRUCTION).toContain("one or two files");
    expect(FEATURE_PLAN_INSTRUCTION).toContain("3-4 jobs");
    expect(FEATURE_PLAN_INSTRUCTION).toContain("more than 6");
    expect(FEATURE_PLAN_INSTRUCTION).toContain("too big");
    const schema = featurePlanSchema(LIB) as any;
    expect(schema.properties.too_big).toBeDefined();
    expect(schema.properties.checks.properties.scenarios.maxItems).toBe(4);
  });
});
