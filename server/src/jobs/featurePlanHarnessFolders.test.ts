import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FeatureStore } from "./featureStore";
import { runFeaturePlan, validateFeaturePlan, validateFeatureReplan, TS_HARNESS_FOLDERS as PLAN_TS, PY_HARNESS_FOLDERS as PLAN_PY } from "./featurePlan";
import { checkBlank, harnessFolderPaths, TS_HARNESS_FOLDERS, PY_HARNESS_FOLDERS } from "./checkMenu";

/** M63zzzzs-T1 (FR215 (1), AC214): a plan whose job request names a path in the harness's own folders is turned down. */

const FIXTURE = join(import.meta.dir, "../../fixtures/feature-plans/2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json");
const planOf = (...requests: string[]) => ({
  too_big: false,
  title: "T",
  jobs: requests.map((request, i) => ({ title: `Job ${i + 1}`, request, builds_on: [] as number[] })),
});
const refusal = (r: { ok: boolean; detail?: string }) => (r.ok ? undefined : r.detail);

describe("AC1: the diagnosed run's job list", () => {
  const fixture = JSON.parse(readFileSync(FIXTURE, "utf8"));
  it("is turned down naming job 2, the path, the folder and a place outside it", () => {
    const reason = refusal(validateFeaturePlan(fixture));
    expect(reason).toBeDefined();
    expect(reason).toContain("job 2");
    expect(reason).toContain("features/word-count.feature");
    expect(reason).toContain("features/");
    expect(reason).toContain("src/");
  });
  it("is accepted unchanged with jobs 2 and 3 removed", () => {
    const r = validateFeaturePlan({ ...fixture, jobs: [fixture.jobs[0]] });
    expect(r.ok).toBe(true);
    if (r.ok && !r.plan.too_big) expect(r.plan.jobs[0]!.request).toBe(fixture.jobs[0].request);
  });
});

describe("AC2: which requests are turned down", () => {
  const ts = (request: string) => refusal(validateFeaturePlan(planOf("Add src/a.ts", request)));
  for (const request of [
    "Write features/steps/x.steps.ts with the steps",
    "Add ./features/a.feature please",
    "Put it in `features/` now",
    'Create "features/a.feature"',
    "Use node_modules/x/index.js",
    "Look at .git/config",
    "Edit (features/a.feature) too",
  ]) {
    it(`TypeScript turns down: ${request}`, () => {
      const reason = ts(request);
      expect(reason).toContain("job 2");
    });
  }
  it("Python turns down .venv and features, not node_modules", () => {
    expect(refusal(validateFeaturePlan(planOf("Read .venv/lib/x.py"), undefined, "python"))).toContain(".venv/");
    expect(refusal(validateFeaturePlan(planOf("Add features/a.feature"), undefined, "python"))).toContain("features/");
    expect(refusal(validateFeaturePlan(planOf("Read node_modules/x"), undefined, "python"))).toBeUndefined();
  });
  it("TypeScript does not turn down .venv", () => {
    expect(ts("Read .venv/lib/x.py")).toBeUndefined();
  });
  it("accepts 'features' without a slash and src/features/list.ts", () => {
    expect(ts("Add a features section")).toBeUndefined();
    expect(ts("Add src/features/list.ts")).toBeUndefined();
    expect(ts("Add lib/node_modules/x.js")).toBeUndefined();
  });
  it("validateFeatureReplan turns down a new job naming features/", () => {
    const r = validateFeatureReplan({ jobs: [{ title: "A", request: "Add src/a.ts", builds_on: [] }, { title: "B", request: "Add features/b.feature", builds_on: [] }] }, 3);
    expect(refusal(r)).toContain("job 4");
    expect(refusal(r)).toContain("features/b.feature");
    expect(validateFeatureReplan({ jobs: [{ title: "A", request: "Add src/a.ts", builds_on: [] }] }, 3).ok).toBe(true);
    expect(refusal(validateFeatureReplan({ jobs: [{ title: "A", request: "Read .venv/x", builds_on: [] }] }, 1, "python"))).toContain(".venv/");
  });
  it("harnessFolderPaths lists paths in order, deduped", () => {
    expect(harnessFolderPaths("a features/x.ts and features/x.ts, then ./features/y.ts", ["features"])).toEqual(["features/x.ts", "./features/y.ts"]);
  });
});

describe("AC3: one definition of the folder lists", () => {
  it("the plan check uses the same lists as checkBlank", () => {
    expect(PLAN_TS).toBe(TS_HARNESS_FOLDERS);
    expect(PLAN_PY).toBe(PY_HARNESS_FOLDERS);
    expect(checkBlank("path", "features/a.feature", {})).toContain("folder checks may not look at");
    expect(checkBlank("pypath", ".venv/a.py", {})).toContain("folder checks may not look at");
  });
});

describe("AC4: runFeaturePlan re-plans through the plan retry", () => {
  const dir = mkdtempSync(join(tmpdir(), "feature-plan-harness-folders-"));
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
    const first = JSON.stringify(planOf("Add src/wordCount.ts", "Add features/word-count.feature"));
    const second = JSON.stringify(planOf("Add src/wordCount.ts", "Add src/wordCount.test.ts"));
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
    expect(f.turned_down![0]!.reason).toContain("features/word-count.feature");
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.job_list?.jobs[1]!.request).toBe("Add src/wordCount.test.ts");
  });
});
