/**
 * FR179 (2): the plan-accept step shared by the plan and split paths of jobs.ts: derive (FR180), validatePlan, the split-only
 * checks, then the server's normalisers. Project files are reached only through an injected view, so a saved file listing can
 * stand in for a real worktree.
 */

import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { gateProjectCommandScenariosLast } from "./planProjectCommand";
import { gateSharedScenariosLate, validatePlan, type PlannedTask } from "./taskPlan";
import { derivePlanReply, derivedFieldsDetail } from "./taskPlanDerive";
import { filesAddedDetail, placeScenariosWhereTheirFilesAre, scenarioMovedDetail } from "./taskPlanScenarioFiles";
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

/** FR179 (2): one model reply through the whole accept step; the events are in the order the job records them (plan_accepted is the caller's). */
export function acceptPlanReply(content: string, ctx: PlanAcceptContext): PlanAcceptResult {
  const events: PlanAcceptEvent[] = [];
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
  const accepted = checked.plan.tasks;
  if (ctx.mode === "split") {
    const reasons: string[] = [];
    if (accepted.length < 2) reasons.push(`The split has ${accepted.length} task; it needs 2 or more.`);
    const parent = ctx.parentTaskFiles ?? [];
    accepted.forEach((t, i) => {
      for (const f of t.files) if (!parent.includes(f)) reasons.push(`Task ${i + 1} names the file "${f}", which is not one of the failing task's files.`);
    });
    if (reasons.length > 0) return { ok: false, reasons };
  }
  const gated = gateSharedScenariosLate(accepted);
  if (gated.moved.length > 0) events.push({ kind: "plan_normalised", detail: movedDetail(gated.moved) });
  // FR190 (1): before the placement step, which only moves a scenario to a later task, so a whole-project scenario on the last task stays there.
  const last = gateProjectCommandScenariosLast(gated.tasks, ctx.approvedScenarios);
  if (last.moved.length > 0) {
    const detail = last.moved.map((m) => `Scenario "${m.scenario}" moved from task ${m.from} to task ${m.to} (it runs a whole-project command)`).join("; ");
    events.push({ kind: "plan_normalised", detail });
  }
  const placed = placeScenariosWhereTheirFilesAre(last.tasks, ctx.approvedScenarios, ctx.files.root, ctx.files.exists);
  if (placed.moved.length > 0) events.push({ kind: "plan_normalised", detail: scenarioMovedDetail(placed.moved) });
  if (placed.added.length > 0) events.push({ kind: "plan_files_added", detail: filesAddedDetail(placed.added) });
  const named = setPlaceholderTestFiles(placed.tasks);
  const withConfig = addTsconfigForTsx(named.tasks, ctx.files.root, ctx.files);
  if (named.changed.length > 0) events.push({ kind: "plan_test_file_set", detail: testFileSetDetail(named.changed) });
  if (withConfig.added.length > 0) events.push({ kind: "plan_tsconfig_added", detail: tsconfigAddedDetail(withConfig.added) });
  return { ok: true, tasks: withConfig.tasks, acceptedCount: accepted.length, events };
}
