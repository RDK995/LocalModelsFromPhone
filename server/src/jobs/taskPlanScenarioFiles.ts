/**
 * FR177 (2)-(4) as amended by FR224: a scenario naming a file no task of the job lists and the worktree lacks has the file added
 * to its task; a path that is not a project path is refused. A file another task of the job lists is reachable, so no scenario
 * is moved between tasks any more (`moved` is always empty). Pure helpers apart from the existence check on the worktree.
 */

import { existsSync } from "fs";
import { join } from "path";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";
import { pathKey, projectPath } from "./projectPath";
import { scenarioFilePaths } from "./settledCommandScenarios";

export type ScenarioMove = { scenario: string; from: number; to: number; path: string }; // from/to 1-based task numbers; path = the unreachable path that caused the move (first such path)
export type FileAdded = { task: number; path: string }; // task 1-based
export type ScenarioPathRefused = { scenario: string; path: string; kind: string }; // a scenario path that is not a project path; never added to a task

/** FR177 (2)-(4). Pure apart from reading whether a path exists in `worktree`; never mutates `tasks` or `scenarios`. */
export function placeScenariosWhereTheirFilesAre(
  tasks: PlannedTask[],
  scenarios: readonly Pick<ProposedScenario, "name" | "given" | "when" | "then">[],
  worktree: string,
  exists: (path: string) => boolean = (path) => existsSync(join(worktree, path)),
): { tasks: PlannedTask[]; moved: ScenarioMove[]; added: FileAdded[]; refused: ScenarioPathRefused[] } {
  const byName = new Map<string, Pick<ProposedScenario, "name" | "given" | "when" | "then">>();
  for (const s of scenarios) if (!byName.has(s.name)) byName.set(s.name, s);

  // Every decision is made against the input plan's files; FR224: any task's file is the job's, so reachable from every task.
  const listed = tasks.map((t) => new Set(t.files.map((p) => pathKey(p))));
  const isListed = (path: string) => listed.some((files) => files.has(path));
  const reachable = (path: string) => isListed(path) || exists(path);

  const files = tasks.map((t) => [...t.files]);
  const fileSets = tasks.map((t) => new Set(t.files.map((p) => pathKey(p))));
  const moved: ScenarioMove[] = [];
  const added: FileAdded[] = [];
  const refused: ScenarioPathRefused[] = [];

  tasks.forEach((task, i) => {
    for (const name of task.scenarios) {
      const scenario = byName.get(name);
      if (scenario === undefined) continue;
      const paths = new Set<string>();
      for (const raw of scenarioFilePaths(scenario)) {
        const tidy = projectPath(raw);
        if (tidy.ok) paths.add(tidy.path);
        else if (!refused.some((r) => r.scenario === name && r.path === raw)) refused.push({ scenario: name, path: raw, kind: tidy.kind });
      }
      // An unreachable path (no task lists it, not on disk) is added to the task carrying the scenario.
      for (const p of paths) {
        if (reachable(p) || fileSets[i].has(p)) continue;
        fileSets[i].add(p);
        files[i].push(p);
        added.push({ task: i + 1, path: p });
      }
    }
  });

  const out = tasks.map((task, i) => (files[i].length === task.files.length ? task : { ...task, files: files[i] }));
  return { tasks: out, moved, added, refused };
}

/** e.g. `Scenario "A" moved from task 1 to task 2 (it needs src/App.tsx); Scenario "B" moved from task 1 to task 2 (it needs src/App.tsx)` */
export function scenarioMovedDetail(moved: readonly ScenarioMove[]): string {
  return moved.map((m) => `Scenario "${m.scenario}" moved from task ${m.from} to task ${m.to} (it needs ${m.path})`).join("; ");
}

/** e.g. `src/foo.ts added to task 1; src/bar.ts added to task 2` */
export function filesAddedDetail(added: readonly FileAdded[]): string {
  return added.map((a) => `${a.path} added to task ${a.task}`).join("; ");
}

/** e.g. `Scenario "A": "../a" not added to task 2 (climbs_out)`; `taskOf` gives the 1-based task now carrying the scenario */
export function pathsRefusedDetail(refused: readonly ScenarioPathRefused[], taskOf: (scenario: string) => number): string {
  return refused.map((r) => `Scenario "${r.scenario}": "${r.path}" not added to task ${taskOf(r.scenario)} (${r.kind})`).join("; ");
}
