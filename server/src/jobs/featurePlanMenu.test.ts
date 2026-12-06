import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FeatureStore } from "./featureStore";
import { runFeatureChecksFixUp, runFeaturePlan, featureChecksSchema } from "./featurePlan";

/** M63zzr-T1 (FR164 (1), (4)): the re-plan checks call and the fix-up call pick from the check menu when `checkMenu` is on. */

const JOBS = [1, 2].map((n) => ({ title: `Job ${n}`, request: `Do ${n}`, builds_on: n === 1 ? [] : [n - 1] }));
const pick = (name: string, job: number) => ({
  name,
  job,
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} exists", args: [`src/${name.replace(/\s/g, "-")}.ts`] }],
});
const withNewStep = (name: string, job: number) => ({ ...pick(name, job), then: [{ new_step: "the greeting is shouted" }] });
const answer = (list: unknown[]) => JSON.stringify({ feature: "Shout", scenarios: list });

const dir = mkdtempSync(join(tmpdir(), "feature-plan-menu-unit-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Call = { messages: Array<{ role: string; content: string }>; schema: unknown };
function depsFor(store: FeatureStore, replies: string[], calls: Call[], checkMenu: boolean) {
  return {
    store,
    jobsDir: join(dir, "jobs"),
    projectFolder: () => dir,
    checkMenu,
    chat: async (messages: Call["messages"], schema: unknown) => {
      calls.push({ messages: [...messages], schema });
      return replies.shift() ?? "{}";
    },
  } as unknown as Parameters<typeof runFeaturePlan>[0];
}

describe("the menu schema", () => {
  it("featureChecksSchema stays as before without a menu", () => {
    expect(JSON.stringify(featureChecksSchema(["a {string}"]))).toContain("new_step");
  });
});

describe("re-plan checks and fix-up calls use the menu (FR164)", () => {
  it("the re-plan checks call sends the menu schema and asks again after a new_step answer", async () => {
    const store = new FeatureStore(join(dir, "features-replan"));
    const created = store.create({ name: "demo", language: "typescript" }, "Add a shout option");
    const plan = { too_big: false as const, title: "Shout", jobs: JOBS.slice(0, 1), checks: { feature: "Shout", scenarios: [] }, checks_feature: "", checks_text: "", check_jobs: [] };
    store.update(created.id, { state: "planning", plan, replan: { from_index: 1, reason: "stuck", handoff_note: "", rejections: [], started_at: new Date().toISOString() } });
    const newList = JSON.stringify({ jobs: [{ title: "New 1", request: "Do new one", builds_on: [] }] });
    const calls: Call[] = [];
    await runFeaturePlan(depsFor(store, [newList, answer([withNewStep("Only check", 1)]), answer([pick("Only check", 1)])], calls, true), created.id);
    const checks = calls.slice(1);
    expect(checks.length).toBe(2);
    for (const c of checks) expect(JSON.stringify(c.schema)).not.toContain("new_step");
    expect(checks[0]!.messages[0]!.content).toContain("NEW jobs");
    expect(checks[0]!.messages[1]!.content).toContain("The check menu");
    expect(checks[1]!.messages[1]!.content).toContain("not a new step");
    expect(store.get(created.id)!.state).toBe("waiting_for_plan_approval");
  });

  it("the fix-up call sends the menu schema and asks again after a new_step answer", async () => {
    const store = new FeatureStore(join(dir, "features-fixup"));
    const created = store.create({ name: "demo", language: "typescript" }, "Add a shout option");
    store.update(created.id, {
      state: "planning",
      checks_fixup: { title: "Shout", jobs: JOBS, kept: [{ scenario: (({ job: _j, ...s }) => s)(pick("Kept", 1)) as any, job: 1 }], missing: [2] },
    });
    const calls: Call[] = [];
    await runFeatureChecksFixUp(depsFor(store, [answer([withNewStep("Second", 2)]), answer([pick("Second", 2)])], calls, true), created.id);
    expect(calls.length).toBe(2);
    for (const c of calls) expect(JSON.stringify(c.schema)).not.toContain("new_step");
    expect(calls[0]!.messages[0]!.content).toContain("finishing the feature checks");
    expect(calls[0]!.messages[1]!.content).toContain("The check menu");
    expect(calls[1]!.messages[1]!.content).toContain("not a new step");
    expect(store.get(created.id)!.state).toBe("waiting_for_plan_approval");
  });
});
