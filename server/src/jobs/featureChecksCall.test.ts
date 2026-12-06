import { describe, it, expect } from "bun:test";
import { FEATURE_CHECKS_INSTRUCTION, featureChecksSchema, validateFeatureChecks } from "./featurePlan";

const LIB = ["the visitor {string} arrives"];
const JOBS = [
  { title: "Job 1", request: "Do one", builds_on: [] },
  { title: "Job 2", request: "Do two", builds_on: [1] },
];
const scenario = (name: string, job?: unknown) => ({
  name,
  ...(job === undefined ? {} : { job }),
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for ${name}` }],
  then: [{ new_step: `the greeting is ${name}` }],
});
const answer = (list: unknown[]) => ({ feature: "Shout option", scenarios: list });
const detailOf = (v: unknown, jobs = JOBS) => {
  const r = validateFeatureChecks(v, jobs, LIB);
  return r.ok ? "OK" : r.detail;
};

describe("validateFeatureChecks (M63h, FR112)", () => {
  it("M63h-AC3: accepts 1-2 checks per job, returns check_jobs aligned with the scenarios and rendered text", () => {
    const r = validateFeatureChecks(answer([scenario("a", 1), scenario("b", 2), scenario("c", 2)]), JOBS, LIB);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.check_jobs).toEqual([1, 2, 2]);
      expect(r.proposal.scenarios.map((s) => s.name)).toEqual(["a", "b", "c"]);
      expect(r.checks_feature.match(/^\s*Scenario:/gm)?.length).toBe(3);
      expect(r.checks_text).toContain("Feature:");
    }
  });

  it("M63h-AC3: refuses each fault in plain words", () => {
    expect(detailOf(answer([scenario("a", 1)]))).toBe("job 2 has no feature check");
    expect(detailOf(answer([scenario("a", 1), scenario("b", 1), scenario("c", 1), scenario("d", 2)]))).toBe("job 1 has 3 feature checks, more than 2");
    expect(detailOf(answer([scenario("a", 1), scenario("b"), scenario("c", 2)]))).toBe('check "b" names no job');
    expect(detailOf(answer([scenario("a", 1), scenario("b", 1.5)]))).toBe('check "b" names no job');
    expect(detailOf(answer([scenario("a", 1), scenario("b", 9)]))).toBe('check "b" names job 9, which is not a job in the plan (1 to 2)');
    expect(detailOf(answer([scenario("a", 1), scenario("a", 2)]))).toBe("two feature checks have the same name");
    expect(detailOf(answer([{ name: "a", job: 1 }, scenario("b", 2)]))).toContain("the feature checks do not fit the scenario form:");
    for (const v of [undefined, null, 5, "x", [], {}, { scenarios: 3 }]) expect(detailOf(v)).toBe("the feature checks are missing");
  });

  it("M63h-AC3: more than three checks are chunked and still checked; the schema asks for a job per scenario", () => {
    const jobs = [1, 2, 3].map((n) => ({ title: `J${n}`, request: "r", builds_on: [] }));
    const r = validateFeatureChecks(answer([1, 2, 3, 4, 5, 6].map((n) => scenario(`c${n}`, Math.ceil(n / 2)))), jobs, LIB);
    expect(r.ok && r.proposal.scenarios.length).toBe(6);
    const schema = featureChecksSchema(LIB) as any;
    expect(schema.properties.scenarios.items.properties.job).toEqual({ type: "integer" });
    expect(schema.properties.scenarios.items.required).toContain("job");
    expect(FEATURE_CHECKS_INSTRUCTION).toContain("1-2 feature checks");
  });
});

describe("validateFeatureChecks for a re-plan (M63i, FR112)", () => {
  const JOBS3 = [1, 2, 3].map((n) => ({ title: `Job ${n}`, request: `Do ${n}`, builds_on: [] }));
  const replanDetail = (v: unknown) => {
    const r = validateFeatureChecks(v, JOBS3, LIB, undefined, { firstJob: 2, keptNames: ["kept check"] });
    return r.ok ? "OK" : r.detail;
  };

  it("M63i-AC1: accepts checks for the new jobs only, with absolute job numbers", () => {
    const r = validateFeatureChecks(answer([scenario("n2", 2), scenario("n3", 3)]), JOBS3, LIB, undefined, { firstJob: 2, keptNames: ["kept check"] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.check_jobs).toEqual([2, 3]);
  });

  it("M63i-AC1: refuses a check for a kept or unknown job, a new job without a check, and a name a kept check has", () => {
    expect(replanDetail(answer([scenario("a", 1), scenario("b", 2), scenario("c", 3)]))).toBe('check "a" names job 1, which is not a new job (2 to 3)');
    expect(replanDetail(answer([scenario("b", 2), scenario("c", 9)]))).toBe('check "c" names job 9, which is not a new job (2 to 3)');
    expect(replanDetail(answer([scenario("b", 2)]))).toBe("job 3 has no feature check");
    expect(replanDetail(answer([scenario("b", 2), scenario("c", 3), scenario("d", 3), scenario("e", 3)]))).toBe("job 3 has 3 feature checks, more than 2");
    expect(replanDetail(answer([scenario("b")]))).toBe('check "b" names no job');
    expect(replanDetail(answer([scenario("kept check", 2), scenario("c", 3)]))).toBe("two feature checks have the same name");
    expect(replanDetail(answer([scenario("b", 2), scenario("b", 3)]))).toBe("two feature checks have the same name");
  });
});
