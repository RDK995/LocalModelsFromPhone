import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FeatureStore } from "./featureStore";
import { runFeaturePlan, validateFeaturePlan, validateFeatureReplan, harnessOwnWorkReason } from "./featurePlan";

/** M63zzzzzu-T1 (FR237 (1), (2), (4), AC236): a job that asks for the harness's own work is dropped from the plan, not refused. */

const FIXTURE = join(import.meta.dir, "../../fixtures/feature-plans/2026-11-15T11-47-58-707Z-ij4d9t__0ee0b5f8__job-list.json");
const REASON_TAIL = "was dropped: the harness writes the feature checks and their step definitions itself, in features/";
const job = (title: string, request: string, builds_on: number[] = []) => ({ title, request, builds_on });
const plan = (...jobs: Array<ReturnType<typeof job>>) => ({ too_big: false, title: "T", jobs });
const fixture = JSON.parse(readFileSync(FIXTURE, "utf8"));

describe("(a) the diagnosed run's job list", () => {
  it("keeps jobs 1 and 2 and drops jobs 3 and 4 with their reasons", () => {
    const r = validateFeaturePlan(fixture, undefined, "typescript");
    expect(r.ok).toBe(true);
    if (!r.ok || r.plan.too_big) throw new Error("not ok");
    expect(r.plan.jobs.map((j) => j.title)).toEqual(["Create the screen UI", "Implement success message logic"]);
    expect(r.plan.jobs.map((j) => j.builds_on)).toEqual([[], [1]]);
    expect(r.dropped).toEqual([
      { job: 3, title: "Define E2E test scenario", reason: `job 3 ("Define E2E test scenario") ${REASON_TAIL}` },
      { job: 4, title: "Implement E2E test steps", reason: `job 4 ("Implement E2E test steps") ${REASON_TAIL}` },
    ]);
    expect(r.dropped![0]!.reason).toContain("features/");
  });
  it("has no dropped field when nothing is dropped", () => {
    const r = validateFeaturePlan(plan(job("A", "Add src/a.ts"), job("B", "Add src/b.ts", [1])));
    expect(r.ok).toBe(true);
    expect("dropped" in r).toBe(false);
  });
});

describe("(b) a job asking for a test file by path is kept", () => {
  it("does not drop it", () => {
    const r = validateFeaturePlan(plan(job("Add src/App.ts", "Create src/App.ts"), job("Add unit tests", "Write src/App.test.ts for the App")));
    expect(r.ok).toBe(true);
    if (r.ok && !r.plan.too_big) expect(r.plan.jobs.length).toBe(2);
    expect("dropped" in r).toBe(false);
    expect(harnessOwnWorkReason(job("Add unit tests", "Write src/App.test.ts"))).toBeUndefined();
  });
});

describe("(c) builds_on is re-pointed through dropped jobs", () => {
  it("D builds on A only, once", () => {
    const r = validateFeaturePlan(
      plan(job("A", "Add src/a.ts"), job("B", "Write the Gherkin scenarios", [1]), job("C", "Add step definitions", [2]), job("D", "Add src/d.ts", [3, 1])),
    );
    expect(r.ok).toBe(true);
    if (!r.ok || r.plan.too_big) throw new Error("not ok");
    expect(r.plan.jobs.map((j) => j.title)).toEqual(["A", "D"]);
    expect(r.plan.jobs[1]!.builds_on).toEqual([1]);
    expect(r.dropped!.map((d) => d.job)).toEqual([2, 3]);
  });
  it("renumbers what built on a kept job after a dropped one", () => {
    const r = validateFeaturePlan(plan(job("A", "Add src/a.ts"), job("B", "Add a .feature file", [1]), job("C", "Add src/c.ts", [1]), job("D", "Add src/d.ts", [3, 2])));
    if (!r.ok || r.plan.too_big) throw new Error("not ok");
    expect(r.plan.jobs.map((j) => j.builds_on)).toEqual([[], [1], [1, 2]]);
  });
});

describe("(d) a plan where every job matches", () => {
  it("is turned down with the reason", () => {
    const r = validateFeaturePlan(plan(job("Cucumber scenarios", "Write them"), job("Steps", "Write step definitions", [1])));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.detail).toContain(REASON_TAIL);
      expect(r.detail).toContain('job 1 ("Cucumber scenarios")');
    }
  });
});

describe("(e) re-plan", () => {
  it("drops only matching new jobs and renumbers from the first new job", () => {
    const r = validateFeatureReplan(
      { jobs: [job("New A", "Add src/a.ts", [1]), job("Feature file", "Write the feature file", [3]), job("New C", "Add src/c.ts", [4, 2])] },
      3,
      "typescript",
    );
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("not ok");
    expect(r.jobs.map((j) => j.title)).toEqual(["New A", "New C"]);
    expect(r.jobs.map((j) => j.builds_on)).toEqual([[1], [2, 3]]);
    expect(r.dropped).toEqual([{ job: 4, title: "Feature file", reason: `job 4 ("Feature file") ${REASON_TAIL}` }]);
  });
  it("has no dropped field when nothing is dropped", () => {
    const r = validateFeatureReplan({ jobs: [job("New A", "Add src/a.ts", [1])] }, 3);
    expect(r).toEqual({ ok: true, jobs: [job("New A", "Add src/a.ts", [1])] });
  });
  it("is turned down when every new job matches", () => {
    const r = validateFeatureReplan({ jobs: [job("Steps", "Add step definitions", [1])] }, 3);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.detail).toContain("job 3");
  });
});

describe("(f) a harness-folder path is still refused first (FR215)", () => {
  it("keeps today's reason", () => {
    const r = validateFeaturePlan(plan(job("Add src/a.ts", "Add src/a.ts"), job("Feature", "Create features/x.feature")), undefined, "typescript");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.detail).toContain("job 2");
      expect(r.detail).toContain("the harness's own checks folder (features/)");
      expect(r.detail).not.toContain("was dropped");
    }
  });
});

describe("(g) Python", () => {
  it("names the Python menu's checks folder", () => {
    const r = validateFeaturePlan(plan(job("Add a.py", "Add src/a.py"), job("Gherkin", "Write gherkin scenarios", [1])), undefined, "python");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dropped![0]!.reason).toContain("in features/");
  });
});

describe("(h) runFeaturePlan goes on at once with the shortened list", () => {
  const dir = mkdtempSync(join(tmpdir(), "feature-plan-own-work-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const pick = (n: number) => ({
    name: `Check ${n}`,
    job: n,
    label: "new",
    given: [{ phrase: "the project folder has a package.json", args: [] }],
    when: [{ phrase: "I look at the project files", args: [] }],
    then: [{ phrase: "the file {string} exists", args: [`src/c${n}.ts`] }],
  });
  it("records one turned_down entry and makes no second plan call", async () => {
    const store = new FeatureStore(join(dir, "features"));
    const created = store.create({ name: "demo", language: "typescript" }, "Add a success screen");
    store.update(created.id, { state: "planning" });
    const replies = [JSON.stringify(fixture), JSON.stringify({ feature: "S", scenarios: [pick(1), pick(2)] })];
    const calls: Array<{ system: string; user: string }> = [];
    const deps = {
      store,
      jobsDir: join(dir, "jobs"),
      projectFolder: () => dir,
      checkMenu: true,
      chat: async (messages: Array<{ role: string; content: string }>) => {
        calls.push({ system: messages[0]!.content, user: messages[messages.length - 1]!.content });
        return replies.shift() ?? "{}";
      },
    } as unknown as Parameters<typeof runFeaturePlan>[0];
    await runFeaturePlan(deps, created.id);
    expect(calls.length).toBe(2);
    expect(calls[0]!.system).toContain("planning a feature");
    expect(calls[1]!.system).toContain("feature checks");
    expect(calls[1]!.user).not.toContain("Define E2E test scenario");
    const f = store.get(created.id)!;
    expect(f.turned_down?.length).toBe(1);
    expect(f.turned_down![0]!.step).toBe("plan");
    expect(f.turned_down![0]!.reason).toContain('job 3 ("Define E2E test scenario") was dropped');
    expect(f.job_list?.jobs.length).toBe(2);
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.plan && !f.plan.too_big ? f.plan.check_jobs : undefined).toEqual([1, 2]);
  });
});

/** M63zzzzzu-T1b (FR237 (2)): with nothing dropped, the jobs come back exactly as written, duplicate builds_on entries included. */
describe("(i) nothing dropped: builds_on comes back as written", () => {
  it("validateFeaturePlan keeps [1, 1] and has no dropped field", () => {
    const jobs = [job("A", "Add src/a.ts"), job("B", "Add src/b.ts", [1, 1])];
    const r = validateFeaturePlan(plan(...jobs));
    expect(r.ok).toBe(true);
    if (!r.ok || r.plan.too_big) throw new Error("not ok");
    expect(r.plan.jobs).toEqual(jobs);
    expect("dropped" in r).toBe(false);
  });
  it("validateFeatureReplan keeps [k, k] and has no dropped field", () => {
    const jobs = [job("New A", "Add src/a.ts", [2]), job("New B", "Add src/b.ts", [2, 2])];
    const r = validateFeatureReplan({ jobs }, 3);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("not ok");
    expect(r.jobs).toEqual(jobs);
    expect("dropped" in r).toBe(false);
  });
});
