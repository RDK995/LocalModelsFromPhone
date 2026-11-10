import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { acceptPlanReply, type PlanAcceptContext } from "./planAccept";

// FR193 (3): a split turns down a sub-task whose goal names a file it may not edit.
const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, "../../fixtures/plan-replies/replies/2026-11-10T07-48-47-032Z-7j7v7s__346442f3__split-2.json"), "utf8"),
) as { reply: string; context: { files: string[]; task_rule: string; parent_task: { files: string[] }; approved_scenario_names: string[]; approved_scenarios: PlanAcceptContext["approvedScenarios"] } };

// The fixture's own project-command context is missing, so the command check is a stand-in that allows everything.
const ctx = (over: Partial<PlanAcceptContext> = {}): PlanAcceptContext => {
  const set = new Set(fixture.context.files);
  return {
    mode: "split",
    redGreen: fixture.context.task_rule === "red_green",
    runner: "bun test",
    approvedScenarioNames: fixture.context.approved_scenario_names,
    approvedScenarios: fixture.context.approved_scenarios,
    checkUnitCommand: () => ({ ok: true as const }),
    trackedFiles: set,
    files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
    parentTaskFiles: fixture.context.parent_task.files,
    ...over,
  };
};

const withGoals = (g1: string, g2?: string): string => {
  const r = JSON.parse(fixture.reply);
  r.tasks[0].goal = g1;
  if (g2 !== undefined) r.tasks[1].goal = g2;
  return JSON.stringify(r);
};

describe("split sub-task goals name only files the sub-task may edit (FR193 (3))", () => {
  it("(a) turns down the 7j7v7s reply whose task 1 goal names src/main.tsx", () => {
    const r = acceptPlanReply(fixture.reply, ctx());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons).toContain(`Task 1's goal names the file "src/main.tsx", which is not one of task 1's files.`);
  });

  it("(b) accepts the same split when task 1's goal names only its own files", () => {
    const r = acceptPlanReply(withGoals("Add react and react-dom to package.json and set jsx in tsconfig.json."), ctx());
    expect(r.ok).toBe(true);
  });

  it("(c) turns down a goal naming a file only the parent has", () => {
    const parent = [...fixture.context.parent_task.files, "src/extra.ts"];
    const r = acceptPlanReply(withGoals("Add react to package.json and write src/extra.ts."), ctx({ parentTaskFiles: parent }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons).toContain(`Task 1's goal names the file "src/extra.ts", which is not one of task 1's files.`);
  });

  it("(d) plan mode is not turned down by this rule and still removes the other task's path (FR182 (3))", () => {
    const r = acceptPlanReply(fixture.reply, ctx({ mode: "plan" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.tasks[0].goal).not.toContain("src/main.tsx");
      expect(r.events.some((e) => e.kind === "plan_test_file_added" && e.detail.includes("goal no longer names src/main.tsx"))).toBe(true);
    }
  });
});
