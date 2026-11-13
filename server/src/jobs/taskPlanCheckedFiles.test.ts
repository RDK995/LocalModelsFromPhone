import { describe, it, expect } from "bun:test";
import { acceptPlanReply, type PlanAcceptContext } from "./planAccept";
import { givenFilePaths, scenarioFilePaths, checkedFilePaths } from "./settledCommandScenarios";
import { carryCheckedFilesWithMovedScenarios } from "./planAccept";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario, Step } from "./scenarios";

const sc = (name: string, steps: { given?: Step[]; when?: Step[]; then?: Step[] }): ProposedScenario => ({
  name,
  given: steps.given ?? [],
  when: steps.when ?? [],
  then: steps.then ?? [],
});
const FOUR: Array<{ phrase: string; args: string[] }> = [
  { phrase: "the project folder has a package.json", args: [] },
  { phrase: "I read the project's package.json", args: [] },
  { phrase: "package.json lists the package {string}", args: ["react"] },
  { phrase: "package.json has the script {string}", args: ["dev"] },
];

describe("FR192 (1): checkedFilePaths", () => {
  for (const step of FOUR) {
    it(`returns package.json for "${step.phrase}"`, () => {
      expect(checkedFilePaths(sc("S", { then: [step] }))).toEqual(["package.json"]);
    });
  }
  it("returns pyproject.toml for the pyproject phrase", () => {
    const step: Step = { phrase: 'pyproject.toml lists the package "{name}"', args: ["pytest"] };
    expect(checkedFilePaths(sc("S", { then: [step] }))).toEqual(["pyproject.toml"]);
  });
  it("never returns a scoped package argument", () => {
    const step: Step = { phrase: "package.json lists the package {string}", args: ["@vitejs/plugin-react"] };
    expect(checkedFilePaths(sc("S", { then: [step] }))).toEqual(["package.json"]);
  });
  it("still returns quoted paths, in order, without repeats", () => {
    const s = sc("S", {
      given: [{ new_step: 'the file "src/a.ts" exists' }],
      then: [{ phrase: "package.json has the script {string}", args: ["dev"] }, { new_step: 'the file "src/a.ts" and "package.json" exist' }],
    });
    expect(checkedFilePaths(s)).toEqual(["src/a.ts", "package.json"]);
    expect(scenarioFilePaths(s)).toEqual(["src/a.ts", "package.json"]);
  });
  it("does not scan new_step free text for bare names", () => {
    expect(checkedFilePaths(sc("S", { then: [{ new_step: "the package.json is fine" }] }))).toEqual([]);
  });
  it("leaves scenarioFilePaths and givenFilePaths as they were", () => {
    const s = sc("S", { given: [FOUR[0]], when: [FOUR[1]], then: [FOUR[2], FOUR[3]] });
    expect(scenarioFilePaths(s)).toEqual([]);
    expect(givenFilePaths(s)).toEqual([]);
  });
  it("does not mutate its input", () => {
    const s = sc("S", { given: [FOUR[0]], then: [FOUR[3]] });
    const before = structuredClone(s);
    checkedFilePaths(s);
    expect(s).toEqual(before);
  });
});

const NAME = "Vite and React dependencies are declared with a dev script";
const devScenario = sc(NAME, { then: [{ phrase: "package.json has the script {string}", args: ["dev"] }] });
const mkCtx = (scenarios: ProposedScenario[]): PlanAcceptContext => ({
  mode: "plan",
  redGreen: false,
  runner: "bun test",
  approvedScenarioNames: scenarios.map((s) => s.name),
  approvedScenarios: scenarios,
  checkUnitCommand: () => ({ ok: true }),
  files: { root: "/in-memory", exists: () => false, readText: () => undefined },
});
const reply = (tasks: Array<{ files: string[]; scenarios: string[] }>): string =>
  JSON.stringify({ tasks: tasks.map((t, i) => ({ goal: `g${i}`, files: t.files, unit_test_command: "bun test src/x.test.ts", scenarios: t.scenarios })) });

describe("FR192 (2): carry the checked file with a moved scenario", () => {
  it("FR224: moves nothing and adds nothing; both tasks keep the shared scenario as written", () => {
    const ctx = mkCtx([devScenario]);
    const r = acceptPlanReply(reply([{ files: ["package.json"], scenarios: [NAME] }, { files: ["tsconfig.json"], scenarios: [NAME] }]), ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[1].files).not.toContain("package.json");
    expect(r.tasks[1].scenarios).toContain(NAME);
    expect(r.tasks[0].scenarios).toContain(NAME);
    expect(r.events.some((e) => e.kind === "plan_normalised" && e.detail.includes(`Scenario "${NAME}" moved from task 1 to task 2`))).toBe(false);
    expect(r.events.some((e) => e.kind === "plan_files_added" && e.detail === "package.json added to task 2")).toBe(false);
  });
  it("adds nothing when the carrying task already lists the file", () => {
    const r = acceptPlanReply(reply([{ files: ["package.json"], scenarios: [NAME] }, { files: ["tsconfig.json", "./package.json"], scenarios: [NAME] }]), mkCtx([devScenario]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[1].files).toEqual(["tsconfig.json", "package.json"]);
    expect(r.events.some((e) => e.kind === "plan_files_added")).toBe(false);
  });
  it("adds nothing when the scenario is on one task only", () => {
    const r = acceptPlanReply(reply([{ files: ["package.json"], scenarios: [NAME] }, { files: ["tsconfig.json"], scenarios: [] }]), mkCtx([devScenario]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[1].files).toEqual(["tsconfig.json"]);
    expect(r.events.some((e) => e.kind === "plan_files_added")).toBe(false);
  });
  it("carryCheckedFilesWithMovedScenarios does not mutate its inputs", () => {
    const t = (files: string[], scenarios: string[]): PlannedTask => ({ goal: "g", files, unit_test_command: "bun test", scenarios });
    const before = [t(["package.json"], [NAME]), t(["tsconfig.json"], [NAME])];
    const now = [t(["package.json"], []), t(["tsconfig.json"], [NAME])];
    const scenarios = [devScenario];
    const snap = structuredClone({ before, now, scenarios });
    const r = carryCheckedFilesWithMovedScenarios(before, now, [{ scenario: NAME, from: 1, to: 2 }], scenarios);
    expect({ before, now, scenarios }).toEqual(snap);
    expect(r.tasks[1].files).toEqual(["tsconfig.json", "package.json"]);
    expect(r.added).toEqual([{ task: 2, path: "package.json" }]);
  });
});
