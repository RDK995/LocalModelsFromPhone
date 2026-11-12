import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FeatureStore } from "./featureStore";
import { runFeaturePlan, validateFeaturePlan, validateFeatureReplan, isTestsOnlyJob } from "./featurePlan";

/** M63zzzzt-T1 (FR216 (1), AC215): a plan whose tests-only job builds on a job that is not tests-only is turned down. */

const FIXTURE = join(import.meta.dir, "../../fixtures/feature-plans/2026-11-12T12-36-19-678Z-572c8x__9b33a055__job-list.json");
const job = (title: string, request: string, builds_on: number[] = []) => ({ title, request, builds_on });
const planOf = (...jobs: Array<ReturnType<typeof job>>) => ({ too_big: false, title: "T", jobs });
const refusal = (r: { ok: boolean; detail?: string }) => (r.ok ? undefined : r.detail);
const tOnly = planOf(job("Add src/wordCount.ts", "Add src/wordCount.ts"), job("Add tests for word count", "Add src/wordCount.test.ts", [1]));

describe("AC1: the diagnosed run's job list", () => {
  const fixture = JSON.parse(readFileSync(FIXTURE, "utf8"));
  it("is turned down naming job 2, job 1 and folding into job 1's request", () => {
    const reason = refusal(validateFeaturePlan(fixture));
    expect(reason).toBe("job 2 only adds tests for job 1's work; every job writes its own tests first, so fold these test cases into job 1's request");
  });
  it("is accepted with job 2's builds_on emptied", () => {
    const jobs = [fixture.jobs[0], { ...fixture.jobs[1], builds_on: [] }];
    expect(validateFeaturePlan({ ...fixture, jobs }).ok).toBe(true);
  });
  it("is accepted with job 2 retitled as a build with tests", () => {
    const jobs = [fixture.jobs[0], { ...fixture.jobs[1], title: "Add a word count summary with tests" }];
    expect(validateFeaturePlan({ ...fixture, jobs }).ok).toBe(true);
  });
});

describe("AC2: which jobs are tests-only", () => {
  const titles = ["Add tests for X", "Write unit tests for X", "Create a test file for X", "Tests for X", "Add the tests", "Test the X"];
  const requests = ["Cover X in src/a.test.ts", "Cover X in tests/test_a.py", "Cover X in a_test.py", "Cover X", "Use `src/a.spec.ts` and \"tests/b.ts\"."];
  for (const t of titles) for (const r of requests) {
    it(`${t} / ${r} is tests-only`, () => expect(isTestsOnlyJob(job(t, r))).toBe(true));
  }
  it("is not tests-only when the title builds something else", () => {
    expect(isTestsOnlyJob(job("Add word count with tests", "Cover X in src/a.test.ts"))).toBe(false);
    expect(isTestsOnlyJob(job("Add a word count summary with tests", "Add it"))).toBe(false);
    expect(isTestsOnlyJob(job("Implement X", "Add src/a.test.ts"))).toBe(false);
  });
  it("is not tests-only when the request names a non-test file", () => {
    expect(isTestsOnlyJob(job("Add tests for X", "Test src/a.ts in src/a.test.ts"))).toBe(false);
    expect(isTestsOnlyJob(job("Add tests for X", "Edit src/a.ts"))).toBe(false);
  });
  it("accepts a tests-only job that builds on nothing", () => {
    expect(validateFeaturePlan(planOf(job("Add tests for X", "Add src/a.test.ts"))).ok).toBe(true);
  });
  it("accepts a tests-only job building on a tests-only job, names the first entry otherwise", () => {
    const ok = planOf(job("Add tests for A", "src/a.test.ts"), job("Add tests for B", "src/b.test.ts", [1]));
    expect(validateFeaturePlan(ok).ok).toBe(true);
    const three = planOf(job("Add src/a.ts", "Add src/a.ts"), job("Add src/b.ts", "Add src/b.ts"), job("Add tests for both", "src/c.test.ts", [2, 1]));
    expect(refusal(validateFeaturePlan(three))).toContain("job 3 only adds tests for job 2's work");
  });
  it("validateFeatureReplan turns down a new tests-only job building on a kept job", () => {
    const r = validateFeatureReplan({ jobs: [job("Add src/b.ts", "Add src/b.ts", [1]), job("Add tests for B", "src/b.test.ts", [3])] }, 3);
    expect(refusal(r)).toContain("job 4 only adds tests for job 3's work");
    const kept = validateFeatureReplan({ jobs: [job("Add tests for A", "src/a.test.ts", [2])] }, 3);
    expect(refusal(kept)).toContain("job 3 only adds tests for job 2's work");
    expect(validateFeatureReplan({ jobs: [job("Add tests for A", "src/a.test.ts", [])] }, 3).ok).toBe(true);
  });
});

describe("AC3: runFeaturePlan re-plans through the plan retry", () => {
  const dir = mkdtempSync(join(tmpdir(), "feature-plan-tests-only-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const pick = (job: number) => ({
    name: `Check ${job}`,
    job,
    label: "new",
    given: [{ phrase: "the project folder has a package.json", args: [] }],
    when: [{ phrase: "I look at the project files", args: [] }],
    then: [{ phrase: "the file {string} exists", args: [`src/c${job}.ts`] }],
  });
  it("accepts the second plan on try 2, records the refusal, and asks for checks once", async () => {
    const store = new FeatureStore(join(dir, "features"));
    const created = store.create({ name: "demo", language: "typescript" }, "Add word count");
    store.update(created.id, { state: "planning" });
    const first = JSON.stringify(tOnly);
    const second = JSON.stringify(planOf(job("Add src/wordCount.ts", "Add src/wordCount.ts"), job("Add src/wordCount.test.ts", "Add src/wordCount.test.ts")));
    const checks = JSON.stringify({ feature: "WC", scenarios: [pick(1), pick(2)] });
    const replies = [first, second, checks];
    const calls: Array<{ system: string; attempt: number }> = [];
    const deps = {
      store,
      jobsDir: join(dir, "jobs"),
      projectFolder: () => dir,
      checkMenu: true,
      chat: async (messages: Array<{ role: string; content: string }>, _schema: unknown, attempt: number) => {
        calls.push({ system: messages[0]!.content, attempt });
        return replies.shift() ?? "{}";
      },
    } as unknown as Parameters<typeof runFeaturePlan>[0];
    await runFeaturePlan(deps, created.id);
    expect(calls.length).toBe(3);
    expect(calls[1]!.attempt).toBe(2);
    expect(calls[1]!.system).toContain("planning a feature");
    expect(calls[2]!.system).toContain("feature checks");
    const f = store.get(created.id)!;
    expect(f.turned_down?.length).toBe(1);
    expect(f.turned_down![0]!.step).toBe("plan");
    expect(f.turned_down![0]!.reason).toContain("job 2 only adds tests for job 1's work");
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.job_list?.jobs[1]!.request).toBe("Add src/wordCount.test.ts");
  });
});
