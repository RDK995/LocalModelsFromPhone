import { describe, it, expect } from "bun:test";
import { join } from "path";
import { acceptPlanReply, carryCheckedFilesWithMovedScenarios } from "./planAccept";
import { loadPlanReplyFixtures } from "./planReplay";
import type { PlanAcceptContext } from "./planAccept";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";

/**
 * M63zzzv-AC2 (FR192 (3), AC191 (b), (c)): run j39xin's plan reply goes through acceptPlanReply and the dev-script scenario ends on a
 * task that lists package.json. The fixture's approved scenarios are the run's own (cross-checked by name against the run's saved job,
 * .harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/jobs/e090e5e9-eba3-4442-9172-c9e339ca2c7a.json, approved_scenarios.proposal).
 */

const DEV = "Vite and React dependencies are declared with a dev script";
const fixture = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).find((f) => f.id === "2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1");
// The fixture records no project commands (its "missing" list), so the context is built here from the TypeScript kit's commands, as the M63zzzt replay does.
const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");
const set = new Set((fixture?.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
const ctx: PlanAcceptContext | undefined =
  fixture === undefined
    ? undefined
    : {
        mode: "plan",
        redGreen: fixture.context.task_rule === "red_green",
        runner: allowed[0] ?? "",
        approvedScenarioNames: fixture.context.approved_scenario_names,
        approvedScenarios: fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
        checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
        trackedFiles: set,
        files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
      };

const task = (scenarios: string[], files: string[]): PlannedTask => ({ goal: "g", files, unit_test_command: "bun test", scenarios });
const checksPackageJson: ProposedScenario = {
  name: "S",
  given: [],
  when: [],
  then: [{ phrase: "package.json has the script {string}", args: ["dev"] }],
};

describe("FR192 (3): run j39xin's plan reply through acceptPlanReply", () => {
  it("loads the fixture and builds a complete context", () => {
    expect(fixture).toBeDefined();
    expect(ctx).toBeDefined();
  });

  it("FR224: keeps the dev-script scenario on tasks 1 and 2 as written (task 1 lists package.json), with no plan_files_added event", () => {
    if (fixture === undefined || ctx === undefined) throw new Error("fixture missing");
    const r = acceptPlanReply(fixture.reply, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const holders = r.tasks.filter((t) => t.scenarios.includes(DEV));
    expect(holders.length).toBe(2);
    expect(holders[0].files).toContain("package.json");
    expect(r.tasks.indexOf(holders[0]) + 1).toBe(1);
    expect(r.events.some((e) => e.kind === "plan_files_added" && e.detail.includes("package.json added to task 2"))).toBe(false);
  });

  it("does not mutate the approved scenarios it is given", () => {
    if (fixture === undefined || ctx === undefined) throw new Error("fixture missing");
    const before = structuredClone(ctx.approvedScenarios);
    const names = structuredClone(ctx.approvedScenarioNames);
    const reply = fixture.reply;
    acceptPlanReply(reply, ctx);
    expect(ctx.approvedScenarios).toEqual(before);
    expect(ctx.approvedScenarioNames).toEqual(names);
    expect(reply).toBe(fixture.reply);
  });
});

describe("FR192 (3): carryCheckedFilesWithMovedScenarios when the carrying task already lists the file", () => {
  it("adds nothing and leaves the file list without a duplicate", () => {
    const before = [task([], ["package.json"]), task([], ["a.ts"]), task(["S"], ["b.ts", "package.json"])];
    const now = [task([], ["a.ts"]), task([], ["c.ts"]), task(["S"], ["b.ts", "package.json"])];
    const r = carryCheckedFilesWithMovedScenarios(before, now, [{ scenario: "S", from: 1, to: 3 }], [checksPackageJson]);
    expect(r.added).toEqual([]);
    expect(r.tasks[2].files).toEqual(["b.ts", "package.json"]);
    expect(r.tasks.map((t) => t.files)).toEqual(now.map((t) => t.files));
  });
});
