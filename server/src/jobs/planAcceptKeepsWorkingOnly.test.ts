import { describe, it, expect } from "bun:test";
import { join } from "path";
import { acceptPlanReply } from "./planAccept";
import type { PlanAcceptContext } from "./planAccept";
import { foldKeepsWorkingOnlyTasks } from "./keepsWorkingFold";
import { loadPlanReplyFixtures } from "./planReplay";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";

/** M63zzzzc-AC1/AC2 (FR199 (1), AC198): a plan task that only re-checks keeps-working scenarios is folded into a task naming a new scenario. */

const fixture = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).find((f) => f.id === "2026-11-10T21-57-38-393Z-3lrcym__0255bb28__plan-1");
const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");
const set = new Set((fixture?.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
const fixtureCtx: PlanAcceptContext | undefined =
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

const task = (scenarios: string[], files: string[] = ["a.ts"]): PlannedTask => ({ goal: "g", files, unit_test_command: "bun test", scenarios });
const sc = (name: string, label: "new" | "keeps_working"): ProposedScenario => ({
  name,
  label,
  given: [],
  when: [],
  then: [{ phrase: "the file {string} exists", args: ["x.txt"] }],
});
const approved = [sc("N1", "new"), sc("N2", "new"), sc("K1", "keeps_working"), sc("K2", "keeps_working")];

describe("AC1: run 3lrcym's plan reply", () => {
  it("ends with one task carrying all three scenarios and the stylesheet, and one plan_normalised event", () => {
    if (fixture === undefined || fixtureCtx === undefined) throw new Error("fixture missing");
    const r = acceptPlanReply(fixture.reply, fixtureCtx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks.length).toBe(1);
    expect(r.tasks[0].files).toContain("src/styles.css");
    expect([...r.tasks[0].scenarios].sort()).toEqual([...fixtureCtx.approvedScenarioNames].sort());
    const ev = r.events.filter((e) => e.kind === "plan_normalised");
    expect(ev.length).toBe(1);
    expect(ev[0].detail).toBe('Task 2 only re-checks keeps-working scenarios ("keeps_working: HTML structure exists"); dropped, its scenarios moved to task 1');
    expect(r.acceptedCount).toBe(2);
  });

  it("split mode keeps the keeps-working-only task", () => {
    if (fixture === undefined || fixtureCtx === undefined) throw new Error("fixture missing");
    const r = acceptPlanReply(fixture.reply, { ...fixtureCtx, mode: "split", parentTaskFiles: ["src/styles.css", "index.html"] });
    if (r.ok) {
      expect(r.tasks.length).toBe(2);
      expect(r.events.some((e) => e.detail.includes("only re-checks keeps-working"))).toBe(false);
    } else {
      // a split refusal is fine; what matters is nothing was dropped
      expect(r.reasons.join(" ")).not.toContain("only re-checks");
    }
  });
});

describe("AC2: foldKeepsWorkingOnlyTasks", () => {
  it("prefers the nearest earlier task naming a new scenario", () => {
    const tasks = [task(["N1"]), task(["N2"]), task(["K1"])];
    const r = foldKeepsWorkingOnlyTasks(tasks, approved);
    expect(r.tasks.map((t) => t.scenarios)).toEqual([["N1"], ["N2", "K1"]]);
    expect(r.dropped).toEqual([{ from: 3, to: 2, scenarios: ["K1"] }]);
  });

  it("uses the first later task when none is earlier", () => {
    const tasks = [task(["K1"]), task(["K2"]), task(["N1"]), task(["N2"])];
    const r = foldKeepsWorkingOnlyTasks(tasks, approved);
    expect(r.tasks.map((t) => t.scenarios)).toEqual([["N1", "K1", "K2"], ["N2"]]);
    expect(r.dropped).toEqual([
      { from: 1, to: 3, scenarios: ["K1"] },
      { from: 2, to: 3, scenarios: ["K2"] },
    ]);
  });

  it("does not append a scenario the target already names, and does not carry files", () => {
    const tasks = [task(["N1", "K1"], ["a.ts"]), task(["K1", "K2"], ["b.ts"])];
    const r = foldKeepsWorkingOnlyTasks(tasks, approved);
    expect(r.tasks.length).toBe(1);
    expect(r.tasks[0].scenarios).toEqual(["N1", "K1", "K2"]);
    expect(r.tasks[0].files).toEqual(["a.ts"]);
  });

  it("leaves a plan with no task naming a new scenario unchanged", () => {
    const tasks = [task(["K1"]), task(["K2"])];
    const r = foldKeepsWorkingOnlyTasks(tasks, approved);
    expect(r.tasks).toEqual(tasks);
    expect(r.dropped).toEqual([]);
  });

  it("keeps a task that names no scenario and does not mutate its input", () => {
    const tasks = [task(["N1"]), task([]), task(["K1"])];
    const before = structuredClone(tasks);
    const r = foldKeepsWorkingOnlyTasks(tasks, approved);
    expect(r.tasks.length).toBe(2);
    expect(tasks).toEqual(before);
  });
});
