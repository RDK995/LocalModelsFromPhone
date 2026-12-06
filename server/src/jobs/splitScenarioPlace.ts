/**
 * FR218 (2): after the usual scenario gates and placement, a split keeps each approved scenario only on the sub-task that can
 * pass it. (a) A scenario several sub-tasks name stays on the last one naming it. (b) A scenario whose steps name one of the
 * failing task's files that its sub-task and no earlier sub-task lists, while a later sub-task lists it, moves to the last such
 * later sub-task; the file's presence on disk does not matter. Pure; never mutates its input.
 * FR224: no longer called from acceptPlanReply; a sub-task may touch any of the job's files, so a scenario stays where the split put it.
 */

import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";
import { pathKey, projectPath } from "./projectPath";
import { scenarioFilePaths } from "./settledCommandScenarios";

export type SplitScenarioMove = { scenario: string; from: number; to: number }; // 1-based task numbers

export function placeSplitScenarios(
  tasks: PlannedTask[],
  scenarios: readonly Pick<ProposedScenario, "name" | "given" | "when" | "then">[],
  parentTaskFiles: readonly string[],
): { tasks: PlannedTask[]; moved: SplitScenarioMove[] } {
  const moved: SplitScenarioMove[] = [];
  let current = tasks.map((t) => ({ ...t, scenarios: [...t.scenarios] }));
  const move = (name: string, from: number, to: number): void => {
    current[from].scenarios = current[from].scenarios.filter((s) => s !== name);
    if (!current[to].scenarios.includes(name)) current[to].scenarios.push(name);
    const last = moved.find((m) => m.scenario === name);
    if (last !== undefined) last.to = to + 1;
    else moved.push({ scenario: name, from: from + 1, to: to + 1 });
  };

  // (a) a scenario several sub-tasks name stays only on the last one naming it
  const names = [...new Set(current.flatMap((t) => t.scenarios))];
  for (const name of names) {
    const at = current.map((t, i) => (t.scenarios.includes(name) ? i : -1)).filter((i) => i >= 0);
    for (const i of at.slice(0, -1)) move(name, i, at[at.length - 1]);
  }

  // (b) a scenario whose steps name a parent file that only a later sub-task lists moves to the last such sub-task
  const parent = new Set(parentTaskFiles.map((p) => pathKey(p)));
  const byName = new Map<string, Pick<ProposedScenario, "name" | "given" | "when" | "then">>();
  for (const s of scenarios) if (!byName.has(s.name)) byName.set(s.name, s);
  const listed = current.map((t) => new Set(t.files.map((p) => pathKey(p))));
  const startAt = current.map((t) => [...t.scenarios]);
  startAt.forEach((list, i) => {
    for (const name of list) {
      const scenario = byName.get(name);
      if (scenario === undefined) continue;
      const paths = new Set<string>();
      for (const raw of scenarioFilePaths(scenario)) {
        const tidy = projectPath(raw);
        if (tidy.ok && parent.has(pathKey(tidy.path))) paths.add(pathKey(tidy.path));
      }
      const missing = [...paths].filter((p) => !listed.slice(0, i + 1).some((s) => s.has(p)));
      let target = -1;
      for (let j = current.length - 1; j > i && target < 0; j--) if (missing.some((p) => listed[j].has(p))) target = j;
      if (target >= 0) move(name, i, target);
    }
  });
  return { tasks: current, moved };
}

/** e.g. `Scenario "A" moved from task 1 to task 2; Scenario "B" moved from task 1 to task 2` */
export function splitScenarioMovedDetail(moved: readonly SplitScenarioMove[]): string {
  return moved.map((m) => `Scenario "${m.scenario}" moved from task ${m.from} to task ${m.to}`).join("; ");
}
