/**
 * FR190 (1): a scenario that runs a whole-project command (the check menu's "I run the project command" step) cannot pass
 * until every task of the plan is done, so it is gated on the plan's last task only. Pure; never mutates its input.
 */

import { PYTHON_MENU, TYPESCRIPT_MENU } from "./checkMenu";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";

/** The menu phrases that run a project command (TypeScript and Python), taken from the menus themselves. */
const PROJECT_COMMAND_PHRASES: ReadonlySet<string> = new Set(
  [...TYPESCRIPT_MENU, ...PYTHON_MENU].map((e) => e.phrase).filter((p) => p.startsWith("I run the project command ")),
);

/** True when a given/when/then menu step (never free text) runs a project command. */
export function runsWholeProjectCommand(scenario: Pick<ProposedScenario, "given" | "when" | "then">): boolean {
  return [...scenario.given, ...scenario.when, ...scenario.then].some((s) => "phrase" in s && PROJECT_COMMAND_PHRASES.has(s.phrase));
}

export function gateProjectCommandScenariosLast(
  tasks: PlannedTask[],
  approved: readonly ProposedScenario[],
): { tasks: PlannedTask[]; moved: { scenario: string; from: number; to: number }[] } {
  const last = tasks.length - 1;
  const whole = new Set(approved.filter(runsWholeProjectCommand).map((s) => s.name));
  const moved: { scenario: string; from: number; to: number }[] = [];
  if (last < 1 || whole.size === 0) return { tasks: tasks.map((t) => ({ ...t, scenarios: [...t.scenarios] })), moved };
  const toMove: string[] = [];
  for (const name of whole) {
    const first = tasks.slice(0, last).findIndex((t) => t.scenarios.includes(name));
    if (first < 0) continue;
    moved.push({ scenario: name, from: first + 1, to: last + 1 });
    toMove.push(name);
  }
  const out = tasks.map((t, i) => {
    if (i < last) return { ...t, scenarios: t.scenarios.filter((s) => !toMove.includes(s)) };
    const add = toMove.filter((s) => !t.scenarios.includes(s));
    return { ...t, scenarios: [...t.scenarios, ...add] };
  });
  return { tasks: out, moved };
}
