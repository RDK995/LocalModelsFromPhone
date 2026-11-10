import { describe, it, expect } from "bun:test";
import { join } from "path";
import { readFileSync } from "fs";
import { acceptPlanReply, type PlanAcceptContext } from "./planAccept";
import type { PlanReplyFixture } from "./planReplay";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import { gateProjectCommandScenariosLast } from "./planProjectCommand";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";

const FIXTURE = join(import.meta.dir, "../../fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json");
const BUILD = "Entry point files exist and the project builds successfully";
const DEPS = "React and Vite dependencies are declared in package.json";

const task = (scenarios: string[], files: string[] = ["a.ts"]): PlannedTask => ({ goal: "g", files, unit_test_command: "bun test", scenarios });
const sc = (name: string, step: ProposedScenario["when"][number]): ProposedScenario => ({ name, given: [], when: [step], then: [] });
const tsCmd = { phrase: "I run the project command {string}", args: ["bun run build"] };
const pyCmd = { phrase: 'I run the project command "{command}"', args: ["uv run pytest"] };
const other = { phrase: "I look at the project files", args: [] };

describe("FR190 (1): gateProjectCommandScenariosLast", () => {
  it("moves a whole-project scenario from an earlier task to the last", () => {
    const tasks = [task(["A", "B"]), task([]), task(["C"])];
    const r = gateProjectCommandScenariosLast(tasks, [sc("A", tsCmd), sc("B", other), sc("C", other)]);
    expect(r.tasks.map((t) => t.scenarios)).toEqual([["B"], [], ["C", "A"]]);
    expect(r.moved).toEqual([{ scenario: "A", from: 1, to: 3 }]);
  });
  it("leaves a scenario without a project-command step where it is", () => {
    const tasks = [task(["B"]), task(["C"])];
    const r = gateProjectCommandScenariosLast(tasks, [sc("B", other), sc("C", other)]);
    expect(r.tasks).toEqual(tasks);
    expect(r.moved).toEqual([]);
  });
  it("leaves a scenario already on the last task unchanged", () => {
    const tasks = [task([]), task(["A"])];
    const r = gateProjectCommandScenariosLast(tasks, [sc("A", tsCmd)]);
    expect(r.tasks).toEqual(tasks);
    expect(r.moved).toEqual([]);
  });
  it("removes earlier copies when the last task already names it, with one moved entry", () => {
    const tasks = [task(["A"]), task(["A"]), task(["A"])];
    const r = gateProjectCommandScenariosLast(tasks, [sc("A", tsCmd)]);
    expect(r.tasks.map((t) => t.scenarios)).toEqual([[], [], ["A"]]);
    expect(r.moved).toEqual([{ scenario: "A", from: 1, to: 3 }]);
  });
  it("leaves a one-task plan unchanged", () => {
    const tasks = [task(["A"])];
    const r = gateProjectCommandScenariosLast(tasks, [sc("A", tsCmd)]);
    expect(r.tasks).toEqual(tasks);
    expect(r.moved).toEqual([]);
  });
  it("recognises the Python phrase", () => {
    const r = gateProjectCommandScenariosLast([task(["A"]), task([])], [sc("A", pyCmd)]);
    expect(r.tasks.map((t) => t.scenarios)).toEqual([[], ["A"]]);
    expect(r.moved).toEqual([{ scenario: "A", from: 1, to: 2 }]);
  });
  it("does not recognise free text saying the phrase", () => {
    const tasks = [task(["A"]), task([])];
    const r = gateProjectCommandScenariosLast(tasks, [sc("A", { new_step: "I run the project command" })]);
    expect(r.tasks).toEqual(tasks);
    expect(r.moved).toEqual([]);
  });
  it("does not mutate its input", () => {
    const tasks = [task(["A"]), task([])];
    const before = structuredClone(tasks);
    gateProjectCommandScenariosLast(tasks, [sc("A", tsCmd)]);
    expect(tasks).toEqual(before);
  });
});

describe("FR190 (1): through acceptPlanReply", () => {
  const fixture = JSON.parse(readFileSync(FIXTURE, "utf8")) as PlanReplyFixture;
  // The fixture records no project commands (its "missing" list), so the context is built here from the TypeScript kit's commands.
  const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");
  const set = new Set((fixture.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
  const ctx: PlanAcceptContext = {
    mode: "plan",
    redGreen: fixture.context.task_rule === "red_green",
    runner: allowed[0] ?? "",
    approvedScenarioNames: fixture.context.approved_scenario_names,
    approvedScenarios: fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
    checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
    trackedFiles: set,
    files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
  };

  it("moves the build scenario of run nclx53 to task 3", () => {
    const r = acceptPlanReply(fixture.reply, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const holders = r.tasks.map((t, i) => (t.scenarios.includes(BUILD) ? i + 1 : 0)).filter((n) => n > 0);
    expect(holders).toEqual([3]);
    expect(r.tasks[0].scenarios).toContain(DEPS);
    expect(r.events.some((e) => e.kind === "plan_normalised" && e.detail.includes(`Scenario "${BUILD}" moved from task 1 to task 3 (it runs a whole-project command)`))).toBe(true);
    expect(r.events.some((e) => e.detail.includes(`Scenario "${DEPS}" moved`) && e.detail.includes("whole-project"))).toBe(false);
  });

  const splitCtx = (parent: string[]): PlanAcceptContext => ({
    ...ctx,
    mode: "split",
    parentTaskFiles: parent,
    approvedScenarioNames: ["S1", "S2"],
    approvedScenarios: [sc("S1", tsCmd), sc("S2", other)],
  });
  const reply = (files: string[][], scenarios: string[][]): string =>
    JSON.stringify({
      tasks: files.map((f, i) => ({ goal: `g${i}`, files: f, unit_test_command: ctx.runner, scenarios: scenarios[i] })),
    });

  it("applies in split mode", () => {
    const files = [["package.json"], ["index.html"], ["src/main.tsx"]];
    const r = acceptPlanReply(reply(files, [["S1"], ["S2"], []]), splitCtx(files.flat()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks.map((t) => t.scenarios.includes("S1"))).toEqual([false, false, true]);
    expect(r.events.some((e) => e.kind === "plan_normalised" && e.detail.includes('Scenario "S1" moved from task 1 to task 3 (it runs a whole-project command)'))).toBe(true);
  });

  it("still rejects a split file outside the parent's files with the same text", () => {
    const files = [["package.json"], ["index.html"], ["src/main.tsx"]];
    const r = acceptPlanReply(reply(files, [["S1"], ["S2"], []]), splitCtx(["package.json", "index.html"]));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reasons).toContain('Task 3 names the file "src/main.tsx", which is not one of the failing task\'s files.');
  });
});
