import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import { acceptPlanReply, type PlanAcceptContext } from "./planAccept";
import { pathKey } from "./projectPath";

// FR218 (2): a split keeps each scenario only on the sub-task that can pass it.
const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, "../../fixtures/plan-replies/replies/2026-11-12T15-25-06-342Z-ihrhde__933708ab__split-1.json"), "utf8"),
) as {
  reply: string;
  context: { files: string[]; task_rule: string; language: string; parent_task: { files: string[] }; approved_scenario_names: string[]; approved_scenarios: PlanAcceptContext["approvedScenarios"] };
};

const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");
const ctx = (over: Partial<PlanAcceptContext> = {}, present: string[] = []): PlanAcceptContext => {
  const set = new Set([...fixture.context.files, ...present].map((p) => pathKey(p)));
  return {
    mode: "split",
    redGreen: fixture.context.task_rule === "red_green",
    runner: allowed[0] ?? "",
    approvedScenarioNames: fixture.context.approved_scenario_names,
    approvedScenarios: fixture.context.approved_scenarios,
    checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
    trackedFiles: set,
    files: { root: "/plan-replay/project", exists: (p) => set.has(pathKey(p)), readText: () => undefined },
    parentTaskFiles: fixture.context.parent_task.files,
    ...over,
  };
};
const [A, B, C] = fixture.context.approved_scenario_names;
const reply = (tasks: { files: string[]; scenarios: string[] }[]): string =>
  JSON.stringify({ tasks: tasks.map((t, i) => ({ goal: `Do part ${i + 1}.`, ...t })) });
const movedEvents = (r: ReturnType<typeof acceptPlanReply>) => (r.ok ? r.events.filter((e) => e.kind === "plan_scenarios_moved") : []);

describe("split scenarios stay only where they can pass (FR218 (2))", () => {
  for (const present of [false, true]) {
    it(`replays the ihrhde split: all three scenarios end on sub-task 2 (src/word-count.ts ${present ? "present" : "absent"})`, () => {
      const r = acceptPlanReply(fixture.reply, ctx({}, present ? ["src/word-count.ts"] : []));
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.tasks[0].scenarios).toEqual([]);
      expect(r.tasks[1].scenarios).toEqual([A, B, C]);
      const ev = movedEvents(r);
      expect(ev.length).toBe(1);
      expect(ev[0].detail).toBe([A, B, C].map((n) => `Scenario "${n}" moved from task 1 to task 2`).join("; "));
    });
  }

  it("(b) moves a scenario naming a later sub-task's parent file when no scenario is shared", () => {
    const r = acceptPlanReply(
      reply([
        { files: ["package.json"], scenarios: [A] },
        { files: ["src/word-count.ts"], scenarios: [B, C] },
      ]),
      ctx({}, ["src/word-count.ts"]),
    );
    expect(r.ok ? [] : r.reasons).toEqual([]);
    if (!r.ok) return;
    expect(r.tasks[0].scenarios).toEqual([]);
    expect(r.tasks[1].scenarios).toEqual([B, C, A]);
    expect(movedEvents(r).map((e) => e.detail)).toEqual([`Scenario "${A}" moved from task 1 to task 2`]);
  });

  it("a split where nothing is shared or misplaced has no plan_scenarios_moved event", () => {
    const r = acceptPlanReply(
      reply([
        { files: ["package.json"], scenarios: [] },
        { files: ["src/word-count.ts"], scenarios: [A, B, C] },
      ]),
      ctx(),
    );
    expect(r.ok ? [] : r.reasons).toEqual([]);
    if (r.ok) {
      expect(movedEvents(r)).toEqual([]);
      expect(r.tasks[1].scenarios).toEqual([A, B, C]);
    }
  });

  it("plan mode with the same scenario on two tasks is handled as before (no plan_scenarios_moved event)", () => {
    const r = acceptPlanReply(fixture.reply, ctx({ mode: "plan", parentTaskFiles: undefined }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(movedEvents(r)).toEqual([]);
    // baseline (unchanged by FR218): the earlier gates already leave task 1 with none and task 2 with all three
    expect(r.tasks.map((t) => t.scenarios)).toEqual([[], [A, B, C]]);
  });
});
