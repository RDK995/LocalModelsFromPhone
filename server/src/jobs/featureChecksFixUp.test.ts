import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FeatureStore } from "./featureStore";
import { keepValidChecks, runFeaturePlan, validateFeatureChecks } from "./featurePlan";

const LIB = ["the visitor {string} arrives"];
const JOBS3 = [1, 2, 3].map((n) => ({ title: `Job ${n}`, request: `Do ${n}`, builds_on: n === 1 ? [] : [n - 1] }));
const scenario = (name: string, job?: unknown) => ({
  name,
  ...(job === undefined ? {} : { job }),
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for ${name}` }],
  then: [{ new_step: `the greeting is ${name}` }],
});
const answer = (list: unknown[]) => ({ feature: "Shout option", scenarios: list });

describe("keepValidChecks (M63n, FR116)", () => {
  it("M63n-AC1: keeps the valid checks of jobs with 1-2 of them, in job order, and lists the jobs without", () => {
    const r = keepValidChecks(answer([scenario("b", 2), scenario("a", 1), scenario("a2", 1)]), JOBS3, LIB);
    expect(r.inForm).toBe(true);
    expect(r.kept.map((k) => [k.scenario.name, k.job])).toEqual([["a", 1], ["a2", 1], ["b", 2]]);
    expect(r.kept[0].scenario).not.toHaveProperty("job");
    expect(r.missing).toEqual([3]);
  });

  it("M63n-AC1: a job with 3 checks is missing", () => {
    const r = keepValidChecks(answer([scenario("a", 1), scenario("b", 1), scenario("c", 1), scenario("d", 2), scenario("e", 3)]), JOBS3, LIB);
    expect(r.missing).toEqual([1]);
    expect(r.kept.map((k) => k.scenario.name)).toEqual(["d", "e"]);
  });

  it("M63n-AC1: a job whose check fails the scenario form is missing", () => {
    const r = keepValidChecks(answer([{ name: "a", job: 1 }, scenario("b", 2), scenario("c", 3)]), JOBS3, LIB);
    expect(r.missing).toEqual([1]);
    expect(r.kept.map((k) => k.job)).toEqual([2, 3]);
  });

  it("M63n-AC1: a name used twice makes both jobs using it missing", () => {
    const r = keepValidChecks(answer([scenario("same", 1), scenario("same", 2), scenario("c", 3)]), JOBS3, LIB);
    expect(r.missing).toEqual([1, 2]);
    expect(r.kept.map((k) => k.scenario.name)).toEqual(["c"]);
  });

  it("M63n-AC1: a check naming job 0 or 9 is ignored and does not affect other jobs", () => {
    const r = keepValidChecks(answer([scenario("z", 0), scenario("a", 1), scenario("n", 9), scenario("b", 2), scenario("c", 3)]), JOBS3, LIB);
    expect(r.missing).toEqual([]);
    expect(r.kept.map((k) => k.job)).toEqual([1, 2, 3]);
  });

  it("M63n-AC2: an answer not in the right overall form keeps nothing and misses every job", () => {
    for (const v of [undefined, null, 5, "x", [], {}, { scenarios: "x" }]) {
      expect(keepValidChecks(v, JOBS3, LIB)).toEqual({ inForm: false, kept: [], missing: [1, 2, 3] });
    }
  });
});

describe("validateFeatureChecks fix-up rule (M63n, FR116)", () => {
  const rule = { onlyJobs: [3], keptNames: ["a", "b"] };
  const detail = (v: unknown, r = rule) => {
    const x = validateFeatureChecks(v, JOBS3, LIB, undefined, undefined, r);
    return x.ok ? "OK" : x.detail;
  };

  it("M63n-AC1: accepts checks for the asked jobs only", () => {
    const x = validateFeatureChecks(answer([scenario("c", 3), scenario("d", 3)]), JOBS3, LIB, undefined, undefined, rule);
    expect(x.ok && x.check_jobs).toEqual([3, 3]);
  });

  it("M63n-AC1: refuses a job not asked for, a missing or surplus check, and a repeated name", () => {
    expect(detail(answer([scenario("c", 2), scenario("d", 3)]))).toBe('check "c" names job 2, which is not one of the jobs asked for (3)');
    expect(detail(answer([scenario("c", 2)]))).toBe('check "c" names job 2, which is not one of the jobs asked for (3)');
    expect(detail(answer([scenario("c", 1), scenario("d", 3)]))).toContain("not one of the jobs asked for (3)");
    expect(detail(answer([]))).toBe("job 3 has no feature check");
    expect(detail(answer([scenario("c", 3), scenario("d", 3), scenario("e", 3)]))).toBe("job 3 has 3 feature checks, more than 2");
    expect(detail(answer([scenario("a", 3)]))).toBe("two feature checks have the same name");
    expect(detail(answer([scenario("c", 3), scenario("c", 3)]))).toBe("two feature checks have the same name");
    expect(detail(answer([scenario("c", 2)]), { onlyJobs: [1, 2, 3], keptNames: [] })).toBe("job 1 has no feature check");
  });
});

describe("a re-plan's checks call still pauses after 3 failures (M63n, FR116)", () => {
  const dir = mkdtempSync(join(tmpdir(), "checks-fixup-unit-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("M63n-AC1: no fix-up is made for a re-plan: 3 bad checks answers pause it with the choices it had", async () => {
    const store = new FeatureStore(join(dir, "features"));
    const created = store.create({ name: "demo", language: "typescript" }, "Add a shout option");
    const plan = {
      too_big: false as const,
      title: "Shout",
      jobs: JOBS3.slice(0, 2),
      checks: { feature: "Shout", scenarios: [] },
      checks_feature: "",
      checks_text: "",
      check_jobs: [1, 2],
    };
    store.update(created.id, {
      state: "planning",
      plan,
      replan: { from_index: 2, reason: "stuck", handoff_note: "", rejections: [], started_at: new Date().toISOString() },
    });
    const replies = [JSON.stringify({ jobs: [{ title: "New 2", request: "Do new two", builds_on: [1] }] }), "{}", "{}", "{}", JSON.stringify(answer([scenario("x", 2)]))];
    let calls = 0;
    const steps: string[] = [];
    await runFeaturePlan(
      {
        store,
        jobsDir: join(dir, "jobs"),
        projectFolder: () => dir,
        chat: async (_m, _s, _a, step) => {
          calls++;
          steps.push(step ?? "");
          return replies.shift() ?? "{}";
        },
      },
      created.id,
    );
    const f = store.get(created.id)!;
    expect(calls).toBe(4);
    expect(steps).toEqual(["feature_plan", "feature_checks", "feature_checks", "feature_checks"]);
    expect(f.state).toBe("paused");
    expect(f.pause_reason).toBe("The feature model's checks did not fit the expected form 3 times: the feature checks are missing.");
    expect(f.checks_fixup).toBeUndefined();
    expect(f.replan).toBeUndefined();
  });
});
