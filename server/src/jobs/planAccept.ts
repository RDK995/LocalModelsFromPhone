/**
 * FR179 (2): the plan-accept step shared by the plan and split paths of jobs.ts: derive (FR180), validatePlan, the split-only
 * checks, then the server's normalisers. Project files are reached only through an injected view, so a saved file listing can
 * stand in for a real worktree.
 */

import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { foldKeepsWorkingOnlyTasks } from "./keepsWorkingFold";
import { gateProjectCommandScenariosLast } from "./planProjectCommand";
import { gateSharedScenariosLate, validatePlan, type PlannedTask } from "./taskPlan";
import { derivePlanReply, derivedFieldsDetail, goalNamesPathAt } from "./taskPlanDerive";
import { pathKey, projectPath } from "./projectPath";
import { filesAddedDetail, pathsRefusedDetail, placeScenariosWhereTheirFilesAre, scenarioMovedDetail, type FileAdded } from "./taskPlanScenarioFiles";
import { placeSplitScenarios, splitScenarioMovedDetail } from "./splitScenarioPlace";
import { requestFilePaths } from "./requestPaths";
import { cutRunTogetherPaths } from "./runTogetherPaths";
import { checkedFilePaths } from "./settledCommandScenarios";
import { addTsconfigForTsx, setPlaceholderTestFiles, testFileSetDetail, tsconfigAddedDetail } from "./taskPlanPlaceholder";
import type { ProposedScenario } from "./scenarios";

/** What the accept step may ask about the project: `root` is the path given to the fill and validation; paths are relative to it. */
export interface PlanFilesView {
  root: string;
  exists(path: string): boolean;
  readText(path: string): string | undefined;
}

/** The view over a real directory: existsSync(join(root, path)) and a utf8 read, undefined when it cannot be read. */
export function diskFilesView(root: string): PlanFilesView {
  return {
    root,
    exists: (path) => existsSync(join(root, path)),
    readText: (path) => {
      try {
        return readFileSync(join(root, path), "utf8");
      } catch {
        return undefined;
      }
    },
  };
}

export interface PlanAcceptContext {
  mode: "plan" | "split";
  redGreen: boolean;
  runner: string;
  approvedScenarioNames: string[];
  approvedScenarios: readonly ProposedScenario[];
  checkUnitCommand: (argv: string[]) => { ok: true } | { ok: false; reason: string };
  trackedFiles?: ReadonlySet<string>;
  files: PlanFilesView;
  /** Split mode only: the failing task's files. */
  parentTaskFiles?: readonly string[];
  /** FR210 (2): the job's request text; plan mode adds the file paths it names that no task lists. Absent or empty: nothing is added. */
  request?: string;
}

export interface PlanAcceptEvent {
  kind: string;
  detail: string;
}

export type PlanAcceptResult =
  | { ok: true; tasks: PlannedTask[]; acceptedCount: number; events: PlanAcceptEvent[] }
  | { ok: false; reasons: string[] };

/** FR170: the plan_normalised event's detail, one clause per scenario moved to the later task. */
const movedDetail = (moved: readonly { scenario: string; from: number; to: number }[]): string =>
  moved.map((m) => `Scenario "${m.scenario}" moved from task ${m.from} to task ${m.to}`).join("; ");

/**
 * FR192 (2): a scenario gateSharedScenariosLate moved off a task that lists a file the scenario checks takes that file along: the
 * file is added (in canonical form) to the task now carrying the scenario (the last task naming it). Never mutates its inputs.
 */
export function carryCheckedFilesWithMovedScenarios(
  tasksBeforeGate: readonly PlannedTask[],
  tasksNow: readonly PlannedTask[],
  moved: readonly { scenario: string; from: number; to: number }[],
  scenarios: readonly ProposedScenario[],
): { tasks: PlannedTask[]; added: FileAdded[] } {
  const files = tasksNow.map((t) => [...t.files]);
  const added: FileAdded[] = [];
  for (const m of moved) {
    const scenario = scenarios.find((s) => s.name === m.scenario);
    const fromTask = tasksBeforeGate[m.from - 1];
    if (scenario === undefined || fromTask === undefined) continue;
    let carrier = -1;
    tasksNow.forEach((t, i) => {
      if (t.scenarios.includes(m.scenario)) carrier = i;
    });
    if (carrier < 0) continue;
    for (const path of checkedFilePaths(scenario)) {
      const key = pathKey(path);
      if (!fromTask.files.some((f) => pathKey(f) === key) || files[carrier].some((f) => pathKey(f) === key)) continue;
      files[carrier].push(key);
      added.push({ task: carrier + 1, path: key });
    }
  }
  const tasks = tasksNow.map((t, i) => (files[i].length === t.files.length ? { ...t } : { ...t, files: files[i] }));
  return { tasks, added };
}

/**
 * FR204 (2): a scenario labelled "new" has every file it checks listed on the last task carrying it, even when the file exists or
 * an earlier task lists it. A refused path adds nothing; keeps_working scenarios add nothing. Never mutates its inputs.
 */
export function giveNewScenariosTheirCheckedFiles(
  tasks: readonly PlannedTask[],
  scenarios: readonly ProposedScenario[],
): { tasks: PlannedTask[]; added: FileAdded[] } {
  const files = tasks.map((t) => [...t.files]);
  const added: FileAdded[] = [];
  for (const scenario of scenarios) {
    if (scenario.label !== "new") continue;
    let carrier = -1;
    tasks.forEach((t, i) => {
      if (t.scenarios.includes(scenario.name)) carrier = i;
    });
    if (carrier < 0) continue;
    for (const path of checkedFilePaths(scenario)) {
      const p = projectPath(path);
      if (!p.ok) continue;
      const key = pathKey(p.path);
      if (files[carrier].some((f) => pathKey(f) === key)) continue;
      files[carrier].push(p.path);
      added.push({ task: carrier + 1, path: p.path });
    }
  }
  return { tasks: tasks.map((t, i) => (files[i].length === t.files.length ? { ...t } : { ...t, files: files[i] })), added };
}

/** FR196 (3): files and test_file through the path tidier; a refused entry is kept as written, in place. One clause per change. */
function tidyStoredPaths(tasks: readonly PlannedTask[]): { tasks: PlannedTask[]; changes: string[] } {
  const changes: string[] = [];
  const out = tasks.map((task, i) => {
    const seen = new Set<string>();
    const files: string[] = [];
    for (const raw of task.files) {
      const r = projectPath(raw);
      const value = r.ok ? r.path : raw;
      if (r.ok && seen.has(value)) {
        changes.push(`task ${i + 1}: ${raw} dropped (same as ${value})`);
        continue;
      }
      if (r.ok) seen.add(value);
      if (value !== raw) changes.push(`task ${i + 1}: ${raw} -> ${value}`);
      files.push(value);
    }
    let next: PlannedTask = files.length === task.files.length && files.every((f, k) => f === task.files[k]) ? task : { ...task, files };
    if (typeof task.test_file === "string") {
      const r = projectPath(task.test_file);
      if (r.ok && r.path !== task.test_file) {
        changes.push(`task ${i + 1}: ${task.test_file} -> ${r.path}`);
        next = { ...next, test_file: r.path };
      }
    }
    return next;
  });
  return { tasks: out, changes };
}

/**
 * FR210 (2): each path the request names that no task lists is added to the only task, else the first task whose goal names it,
 * else it is left out. One clause per path, in request order. Never mutates its inputs.
 */
export function addRequestNamedFiles(
  tasks: readonly PlannedTask[],
  request: string,
): { tasks: PlannedTask[]; added: FileAdded[]; unplaced: string[] } {
  const files = tasks.map((t) => [...t.files]);
  const added: FileAdded[] = [];
  const unplaced: string[] = [];
  for (const path of requestFilePaths(request)) {
    const key = pathKey(path);
    if (files.some((list) => list.some((f) => pathKey(f) === key))) continue;
    const at = tasks.length === 1 ? 0 : tasks.findIndex((t) => goalNamesPathAt(t.goal, key) >= 0);
    if (at < 0) {
      unplaced.push(path);
      continue;
    }
    files[at].push(path);
    added.push({ task: at + 1, path });
  }
  return { tasks: tasks.map((t, i) => (files[i].length === t.files.length ? { ...t } : { ...t, files: files[i] })), added, unplaced };
}

/** FR179 (2): one model reply through the whole accept step; the events are in the order the job records them (plan_accepted is the caller's). */
export function acceptPlanReply(modelContent: string, ctx: PlanAcceptContext): PlanAcceptResult {
  const events: PlanAcceptEvent[] = [];
  // FR210 (1): on the reply as the model wrote it, before derive and validate; a run-together file entry is cut apart or sent back.
  const together = cutRunTogetherPaths(modelContent, ctx.request);
  if (together.reasons.length > 0) return { ok: false, reasons: together.reasons };
  const content = together.content;
  if (together.split.length > 0) events.push({ kind: "plan_paths_split", detail: together.split.join("; ") });
  const derived = derivePlanReply(content, {
    redGreen: ctx.redGreen,
    runner: ctx.runner,
    files: ctx.files,
    checkUnitCommand: ctx.checkUnitCommand,
    ...(ctx.trackedFiles === undefined ? {} : { trackedFiles: ctx.trackedFiles }),
  });
  const reply = derived.reply;
  if (derived.changes.length > 0) events.push({ kind: "plan_test_file_added", detail: derivedFieldsDetail(derived.changes) });
  const checked = validatePlan(reply, {
    approvedScenarioNames: ctx.approvedScenarioNames,
    worktreePath: ctx.files.root,
    checkUnitCommand: ctx.checkUnitCommand,
    ...(ctx.trackedFiles === undefined ? {} : { trackedFiles: ctx.trackedFiles }),
    ...(ctx.redGreen ? { redGreen: true } : {}),
  });
  if (!checked.ok) return { ok: false, reasons: checked.reasons };
  let accepted = checked.plan.tasks;
  if (ctx.mode === "split") {
    const reasons: string[] = [];
    if (accepted.length < 2) reasons.push(`The split has ${accepted.length} task; it needs 2 or more.`);
    const parent = ctx.parentTaskFiles ?? [];
    accepted.forEach((t, i) => {
      for (const f of t.files) if (!parent.some((p) => pathKey(p) === pathKey(f))) reasons.push(`Task ${i + 1} names the file "${f}", which is not one of the failing task's files.`);
    });
    // FR193 (3): judged on the goal as the model wrote it, since the derive step has already cut other tasks' paths out of `reply`
    let written: unknown;
    try {
      written = (JSON.parse(content) as { tasks?: unknown } | null)?.tasks;
    } catch {
      written = undefined;
    }
    const goals = accepted.map((t, i) => {
      const w = Array.isArray(written) && written.length === accepted.length ? (written[i] as { goal?: unknown } | null)?.goal : undefined;
      return typeof w === "string" ? w : t.goal;
    });
    accepted.forEach((t, i) => {
      const own = new Set(t.files.map((f) => pathKey(f)));
      const elsewhere = new Set([...parent, ...accepted.flatMap((o, j) => (j === i ? [] : o.files))].map((f) => pathKey(f)));
      const named = [...elsewhere]
        .filter((f) => !own.has(f))
        .map((f) => ({ f, at: goalNamesPathAt(goals[i], f) }))
        .filter((n) => n.at >= 0)
        .sort((a, b) => a.at - b.at);
      for (const { f } of named) reasons.push(`Task ${i + 1}'s goal names the file "${f}", which is not one of task ${i + 1}'s files.`);
    });
    if (reasons.length > 0) return { ok: false, reasons };
  }
  const acceptedCount = accepted.length;
  // FR199 (1): plan mode only; a task that only re-checks keeps-working scenarios is folded into one that names a new scenario.
  if (ctx.mode === "plan") {
    const folded = foldKeepsWorkingOnlyTasks(accepted, ctx.approvedScenarios);
    for (const d of folded.dropped) {
      const names = d.scenarios.map((s) => `"${s}"`).join(", ");
      events.push({ kind: "plan_normalised", detail: `Task ${d.from} only re-checks keeps-working scenarios (${names}); dropped, its scenarios moved to task ${d.to}` });
    }
    accepted = folded.tasks;
  }
  const gated = gateSharedScenariosLate(accepted);
  if (gated.moved.length > 0) events.push({ kind: "plan_normalised", detail: movedDetail(gated.moved) });
  // FR190 (1): before the placement step, which only moves a scenario to a later task, so a whole-project scenario on the last task stays there.
  const last = gateProjectCommandScenariosLast(gated.tasks, ctx.approvedScenarios);
  if (last.moved.length > 0) {
    const detail = last.moved.map((m) => `Scenario "${m.scenario}" moved from task ${m.from} to task ${m.to} (it runs a whole-project command)`).join("; ");
    events.push({ kind: "plan_normalised", detail });
  }
  const carried = carryCheckedFilesWithMovedScenarios(accepted, last.tasks, gated.moved, ctx.approvedScenarios);
  if (carried.added.length > 0) events.push({ kind: "plan_files_added", detail: filesAddedDetail(carried.added) });
  // FR218 (2): split mode only, after the shared-scenario gates; run before the on-disk placement because the split resets the
  // worktree, so a file on disk now does not count. The placement below then finds these scenarios already where their files are.
  let toPlace = carried.tasks;
  if (ctx.mode === "split") {
    const split = placeSplitScenarios(carried.tasks, ctx.approvedScenarios, ctx.parentTaskFiles ?? []);
    if (split.moved.length > 0) events.push({ kind: "plan_scenarios_moved", detail: splitScenarioMovedDetail(split.moved) });
    toPlace = split.tasks;
  }
  const placed = placeScenariosWhereTheirFilesAre(toPlace, ctx.approvedScenarios, ctx.files.root, ctx.files.exists);
  if (placed.moved.length > 0) events.push({ kind: "plan_normalised", detail: scenarioMovedDetail(placed.moved) });
  if (placed.added.length > 0) events.push({ kind: "plan_files_added", detail: filesAddedDetail(placed.added) });
  if (placed.refused.length > 0) {
    const taskOf = (scenario: string): number => placed.tasks.reduce((n, t, i) => (t.scenarios.includes(scenario) ? i + 1 : n), 0);
    events.push({ kind: "plan_path_refused", detail: pathsRefusedDetail(placed.refused, taskOf) });
  }
  const given = giveNewScenariosTheirCheckedFiles(placed.tasks, ctx.approvedScenarios);
  if (given.added.length > 0) events.push({ kind: "plan_files_added", detail: filesAddedDetail(given.added) });
  const named = setPlaceholderTestFiles(given.tasks);
  const withConfig = addTsconfigForTsx(named.tasks, ctx.files.root, ctx.files);
  if (named.changed.length > 0) events.push({ kind: "plan_test_file_set", detail: testFileSetDetail(named.changed) });
  if (withConfig.added.length > 0) events.push({ kind: "plan_tsconfig_added", detail: tsconfigAddedDetail(withConfig.added) });
  // FR210 (2): plan mode only, after the other fills and before the last tidy.
  let withRequest = withConfig.tasks;
  if (ctx.mode === "plan" && (ctx.request ?? "") !== "") {
    const fromRequest = addRequestNamedFiles(withConfig.tasks, ctx.request ?? "");
    if (fromRequest.added.length > 0 || fromRequest.unplaced.length > 0) {
      const clauses = [
        ...fromRequest.added.map((a) => `${a.path} added to task ${a.task} (named in the job's request)`),
        ...fromRequest.unplaced.map((p) => `${p} not placed (no task's goal names it)`),
      ];
      events.push({ kind: "plan_files_added", detail: clauses.join("; ") });
    }
    withRequest = fromRequest.tasks;
  }
  // FR196 (3): the last step; every task's files and test_file are stored canonical.
  const tidied = tidyStoredPaths(withRequest);
  if (tidied.changes.length > 0) events.push({ kind: "plan_paths_tidied", detail: tidied.changes.join("; ") });
  return { ok: true, tasks: tidied.tasks, acceptedCount, events };
}
