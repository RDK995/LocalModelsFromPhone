import { describe, it, expect } from "bun:test";
import { join } from "path";
import { acceptPlanReply, giveNewScenariosTheirCheckedFiles } from "./planAccept";
import { loadPlanReplyFixtures } from "./planReplay";
import type { PlanAcceptContext } from "./planAccept";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";

/** FR204 (2), M63zzzzh-AC3: a "new" scenario's task lists every file the scenario checks, even when the file exists or an earlier task lists it. */

const fixture = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).find((f) => f.id === "2026-11-11T08-06-04-160Z-dv17lz__7b19b353__plan-1");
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
const scenario = (label: "new" | "keeps_working"): ProposedScenario => ({
  name: "S",
  label,
  given: [],
  when: [],
  then: [{ phrase: "package.json has the script {string}", args: ["dev"] }],
});

describe("FR204 (2): run dv17lz's plan reply through acceptPlanReply", () => {
  it("gives task 3 package.json with one plan_files_added event naming it", () => {
    if (fixture === undefined || ctx === undefined) throw new Error("fixture missing");
    const r = acceptPlanReply(fixture.reply, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[2].files).toContain("package.json");
    const events = r.events.filter((e) => e.kind === "plan_files_added" && e.detail.includes("package.json"));
    expect(events.length).toBe(1);
    expect(events[0].detail).toContain("package.json added to task 3");
  });
});

describe("FR204 (2): giveNewScenariosTheirCheckedFiles", () => {
  it("adds a file an earlier task lists and that exists", () => {
    const tasks = [task([], ["package.json"]), task(["S"], ["src/a.ts"])];
    const r = giveNewScenariosTheirCheckedFiles(tasks, [scenario("new")]);
    expect(r.added).toEqual([{ task: 2, path: "package.json" }]);
    expect(r.tasks[1].files).toEqual(["src/a.ts", "package.json"]);
    expect(tasks[1].files).toEqual(["src/a.ts"]);
  });

  it("adds nothing for a keeps_working scenario", () => {
    const tasks = [task([], ["package.json"]), task(["S"], ["src/a.ts"])];
    const r = giveNewScenariosTheirCheckedFiles(tasks, [scenario("keeps_working")]);
    expect(r.added).toEqual([]);
    expect(r.tasks.map((t) => t.files)).toEqual([["package.json"], ["src/a.ts"]]);
  });

  it("adds nothing when the carrying task lists the file already, or when no task carries the scenario", () => {
    expect(giveNewScenariosTheirCheckedFiles([task(["S"], ["./package.json"])], [scenario("new")]).added).toEqual([]);
    expect(giveNewScenariosTheirCheckedFiles([task([], ["a.ts"])], [scenario("new")]).added).toEqual([]);
  });

  it("uses the last task carrying the scenario", () => {
    const r = giveNewScenariosTheirCheckedFiles([task(["S"], ["a.ts"]), task(["S"], ["b.ts"])], [scenario("new")]);
    expect(r.added).toEqual([{ task: 2, path: "package.json" }]);
  });
});
