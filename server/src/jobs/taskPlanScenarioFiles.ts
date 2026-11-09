/**
 * FR177 (2)-(4): a scenario naming a file its task cannot reach moves to the later task that lists that file, or, when no task
 * lists it, the file is added to the task. Pure helpers apart from the existence check on the worktree; nothing calls them yet.
 */

import { existsSync } from "fs";
import { join } from "path";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";
import { scenarioFilePaths } from "./settledCommandScenarios";

export type ScenarioMove = { scenario: string; from: number; to: number; path: string }; // from/to 1-based task numbers; path = the unreachable path that caused the move (first such path)
export type FileAdded = { task: number; path: string }; // task 1-based

const stripDotSlash = (path: string): string => path.replace(/^(\.\/)+/, "");

/** FR177 (2)-(4). Pure apart from reading whether a path exists in `worktree`; never mutates `tasks` or `scenarios`. */
export function placeScenariosWhereTheirFilesAre(
  tasks: PlannedTask[],
  scenarios: readonly Pick<ProposedScenario, "name" | "given" | "when" | "then">[],
  worktree: string,
  exists: (path: string) => boolean = (path) => existsSync(join(worktree, path)),
): { tasks: PlannedTask[]; moved: ScenarioMove[]; added: FileAdded[] } {
  const byName = new Map<string, Pick<ProposedScenario, "name" | "given" | "when" | "then">>();
  for (const s of scenarios) if (!byName.has(s.name)) byName.set(s.name, s);

  // Every decision is made against the input plan's files.
  const listed = tasks.map((t) => new Set(t.files.map(stripDotSlash)));
  const isListed = (path: string) => listed.some((files) => files.has(path));
  const reachable = (i: number, path: string) =>
    listed[i].has(path) || listed.slice(0, i).some((files) => files.has(path)) || exists(path);

  const files = tasks.map((t) => [...t.files]);
  const fileSets = tasks.map((t) => new Set(t.files.map(stripDotSlash)));
  const kept: string[][] = tasks.map(() => []);
  const incoming: string[][] = tasks.map(() => []);
  const moved: ScenarioMove[] = [];
  const added: FileAdded[] = [];

  tasks.forEach((task, i) => {
    for (const name of task.scenarios) {
      const scenario = byName.get(name);
      if (scenario === undefined) {
        kept[i].push(name);
        continue;
      }
      const paths = [...new Set(scenarioFilePaths(scenario).map(stripDotSlash))];
      const unreachable = paths.filter((p) => !reachable(i, p));
      if (unreachable.length === 0) {
        kept[i].push(name);
        continue;
      }

      // The last later task listing any unreachable path takes the scenario.
      let target = -1;
      for (let j = tasks.length - 1; j > i && target < 0; j--) {
        if (unreachable.some((p) => listed[j].has(p))) target = j;
      }
      let carrier = i;
      if (target >= 0) {
        const path = unreachable.find((p) => listed[target].has(p)) as string;
        moved.push({ scenario: name, from: i + 1, to: target + 1, path });
        incoming[target].push(name);
        carrier = target;
      } else {
        kept[i].push(name);
      }

      // An unreachable path no task lists is added to the task carrying the scenario.
      for (const p of unreachable) {
        if (isListed(p) || fileSets[carrier].has(p)) continue;
        fileSets[carrier].add(p);
        files[carrier].push(p);
        added.push({ task: carrier + 1, path: p });
      }
    }
  });

  const out = tasks.map((task, i) => {
    const names = [...kept[i]];
    for (const name of incoming[i]) if (!names.includes(name)) names.push(name);
    const same =
      names.length === task.scenarios.length &&
      names.every((n, k) => n === task.scenarios[k]) &&
      files[i].length === task.files.length;
    return same ? task : { ...task, files: files[i], scenarios: names };
  });
  return { tasks: out, moved, added };
}

/** e.g. `Scenario "A" moved from task 1 to task 2 (it needs src/App.tsx); Scenario "B" moved from task 1 to task 2 (it needs src/App.tsx)` */
export function scenarioMovedDetail(moved: readonly ScenarioMove[]): string {
  return moved.map((m) => `Scenario "${m.scenario}" moved from task ${m.from} to task ${m.to} (it needs ${m.path})`).join("; ");
}

/** e.g. `src/foo.ts added to task 1; src/bar.ts added to task 2` */
export function filesAddedDetail(added: readonly FileAdded[]): string {
  return added.map((a) => `${a.path} added to task ${a.task}`).join("; ");
}
