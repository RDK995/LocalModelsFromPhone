/**
 * FR199 (1): in plan mode a task whose scenarios are all keeps-working adds nothing to build, so it cannot go red. When some other
 * task names a new scenario, such a task is dropped and its scenarios move to the nearest earlier task naming a new scenario, else the
 * first later one. Its files are not carried. Pure: never mutates its inputs.
 */

import type { ProposedScenario } from "./scenarios";
import type { PlannedTask } from "./taskPlan";

export interface KeepsWorkingDrop {
  /** 1-based task numbers in the plan as given (before any drop). */
  from: number;
  to: number;
  scenarios: string[];
}

export function foldKeepsWorkingOnlyTasks(tasks: PlannedTask[], approvedScenarios: readonly ProposedScenario[]): { tasks: PlannedTask[]; dropped: KeepsWorkingDrop[] } {
  const labelOf = (name: string): string | undefined => approvedScenarios.find((s) => s.name === name)?.label;
  const namesNew = tasks.map((t) => t.scenarios.some((s) => labelOf(s) === "new"));
  const onlyKeeps = tasks.map((t) => t.scenarios.length > 0 && t.scenarios.every((s) => labelOf(s) === "keeps_working"));
  if (!namesNew.some(Boolean) || !onlyKeeps.some(Boolean)) return { tasks, dropped: [] };
  const added = tasks.map(() => [] as string[]);
  const dropped: KeepsWorkingDrop[] = [];
  tasks.forEach((t, i) => {
    if (!onlyKeeps[i]) return;
    let target = -1;
    for (let j = i - 1; j >= 0 && target < 0; j--) if (namesNew[j]) target = j;
    for (let j = i + 1; j < tasks.length && target < 0; j++) if (namesNew[j]) target = j;
    added[target].push(...t.scenarios);
    dropped.push({ from: i + 1, to: target + 1, scenarios: [...t.scenarios] });
  });
  const out: PlannedTask[] = [];
  tasks.forEach((t, i) => {
    if (onlyKeeps[i]) return;
    const extra = added[i].filter((s, k) => !t.scenarios.includes(s) && added[i].indexOf(s) === k);
    out.push(extra.length === 0 ? t : { ...t, scenarios: [...t.scenarios, ...extra] });
  });
  return { tasks: out, dropped };
}
