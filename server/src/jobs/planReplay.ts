/**
 * FR179 (2), (3), (5): replays saved plan and split replies through the server's real accept step with no model, network or
 * worktree, scores them, and checks that no reply on the committed accepted list is now rejected.
 */

import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import type { PlanReplyFixture } from "../../scripts/plan-replay-collect";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "./createProject";
import { acceptPlanReply, type PlanAcceptContext, type PlanAcceptResult } from "./planAccept";
import { pathKey } from "./projectPath";

export type { PlanReplyFixture };

export type ReplayVerdict = "accepted" | "rejected" | "context incomplete";
export interface ReplayResult {
  id: string;
  step: "plan" | "split";
  verdict: ReplayVerdict;
  reason?: string;
  missing?: string[];
}
export type AcceptFn = (content: string, ctx: PlanAcceptContext) => PlanAcceptResult;

/** FR179: every replies/*.json fixture in the directory, sorted by id. */
export function loadPlanReplyFixtures(dir: string): PlanReplyFixture[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as PlanReplyFixture)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** FR179 (3): the committed list of reply ids the accept step must keep accepting. */
export function loadAcceptedIds(path: string): string[] {
  return JSON.parse(readFileSync(path, "utf8")) as string[];
}

/** FR179: the accept context a fixture stands for, or the missing parts that make its verdict meaningless. */
export function contextFor(fixture: PlanReplyFixture): { incomplete: string[] } | PlanAcceptContext {
  const incomplete = fixture.missing.filter((m) => m !== "tsconfig.json content");
  const { language, files } = fixture.context;
  if (files === null && !incomplete.includes("files")) incomplete.push("files");
  if (language === null) return { incomplete: incomplete.length > 0 ? incomplete : ["language"] };
  const commands = language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS;
  const allowed = allowedUnitTestCommands(commands, language);
  if (allowed.join("\n") !== fixture.context.allowed_unit_commands.join("\n")) incomplete.push("project commands");
  if (incomplete.length > 0 || files === null) return { incomplete };
  const set = new Set(files.map((p) => pathKey(p)));
  const has = (p: string): boolean => set.has(pathKey(p));
  const parent = fixture.context.parent_task as { files?: string[] } | undefined;
  return {
    mode: fixture.step,
    redGreen: fixture.context.task_rule === "red_green",
    runner: allowed[0] ?? "",
    approvedScenarioNames: fixture.context.approved_scenario_names,
    approvedScenarios: fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
    checkUnitCommand: (argv) => checkCommand(argv, commands, language),
    trackedFiles: set,
    files: { root: "/plan-replay/project", exists: has, readText: () => undefined },
    ...(fixture.step === "split" && parent?.files !== undefined ? { parentTaskFiles: parent.files } : {}),
  };
}

/** FR179 (2): one verdict per fixture; a throw from accept counts as a rejection. */
export function replayAll(fixtures: readonly PlanReplyFixture[], accept: AcceptFn = acceptPlanReply): ReplayResult[] {
  return fixtures.map((f): ReplayResult => {
    const ctx = contextFor(f);
    if ("incomplete" in ctx) return { id: f.id, step: f.step, verdict: "context incomplete", missing: ctx.incomplete };
    try {
      const r = accept(f.reply, ctx);
      return r.ok ? { id: f.id, step: f.step, verdict: "accepted" } : { id: f.id, step: f.step, verdict: "rejected", reason: r.reasons[0] };
    } catch (e) {
      return { id: f.id, step: f.step, verdict: "rejected", reason: `The model call failed: ${e instanceof Error ? e.message : String(e)}` };
    }
  });
}

export function scoreLine(results: readonly ReplayResult[]): string {
  const n = results.filter((r) => r.verdict === "accepted").length;
  const k = results.filter((r) => r.verdict === "context incomplete").length;
  return `accepted ${n} of ${results.length}, ${k} context incomplete`;
}

/** FR179 (3): ids on the accepted list whose verdict is not "accepted" (an id with no fixture is lost too). */
export function gateLost(results: readonly ReplayResult[], acceptedIds: readonly string[]): string[] {
  const ok = new Set(results.filter((r) => r.verdict === "accepted").map((r) => r.id));
  return acceptedIds.filter((id) => !ok.has(id)).sort();
}
