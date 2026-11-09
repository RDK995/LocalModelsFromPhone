/**
 * FR180 (2)-(3): the server fills each plan task's test_file and unit_test_command, so the job model names only
 * the goal, files and scenarios (PLAN_FORM_SCHEMA). Pure helpers; nothing calls them yet. Never mutates its input.
 */

import type { PlanFilesView } from "./planAccept";
import { isTestFile } from "./taskGuards";
import { isConfigOnlyTask, pathInsideWorktree, unitTestFilesInCommand } from "./taskPlan";
import { fillRedGreenTestFiles, type TestFileFill } from "./taskPlanFillTestFile";

export interface DerivePlanOptions {
  /** A red/green job: every source task needs its own test file (FR118). */
  redGreen: boolean;
  runner: string;
  files: PlanFilesView;
  checkUnitCommand: (argv: string[]) => { ok: true } | { ok: false; reason: string };
  /** When given, a test file exists only if its path (no "./") is in this set; see validatePlan. */
  trackedFiles?: ReadonlySet<string>;
}

const stripDotSlash = (path: string): string => path.replace(/^(\.\/)+/, "");
const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const wordsOf = (command: string): string[] => command.trim().split(/\s+/).filter((w) => w !== "");

/** The task has the fields that can be derived from: goal, files and scenarios, the same shape validatePlan checks. */
const isDerivable = (t: Record<string, unknown>): boolean =>
  typeof t.goal === "string" && t.goal.trim() !== "" && isStringArray(t.files) && isStringArray(t.scenarios);

/** The same rule validatePlan uses for a test file that already exists (FR180 (3) b). */
function existsInProject(path: string, opts: DerivePlanOptions): boolean {
  return (
    pathInsideWorktree(path, opts.files.root) &&
    (opts.trackedFiles ? opts.trackedFiles.has(stripDotSlash(path)) : opts.files.exists(path))
  );
}

/**
 * FR180 (3) c: a command is usable when it is "" (unless it must run the test file), or the checker allows it and
 * every test file it names is one of the task's files, the task's test file, or an existing file. A red/green source
 * task also needs the command to run its test file.
 */
function commandUsable(command: string, files: string[], testFile: string, opts: DerivePlanOptions, mustRunTestFile: boolean): boolean {
  const argv = wordsOf(command);
  if (argv.length === 0) return !mustRunTestFile;
  if (!opts.checkUnitCommand(argv).ok) return false;
  const named = unitTestFilesInCommand(argv);
  if (mustRunTestFile && !named.some((f) => stripDotSlash(f) === testFile)) return false;
  return named.every(
    (f) =>
      files.some((g) => stripDotSlash(g) === stripDotSlash(f)) ||
      (testFile !== "" && stripDotSlash(f) === testFile) ||
      existsInProject(f, opts)
  );
}

/** FR180 (3) d: a red/green source task, with the FR178 fills first, then a command that does not run the test file replaced. */
function deriveRedGreenSource(task: Record<string, unknown>, opts: DerivePlanOptions): Record<string, unknown> {
  const withCommand = { ...task, unit_test_command: typeof task.unit_test_command === "string" ? task.unit_test_command : "" };
  const filled = fillRedGreenTestFiles([withCommand], { worktreePath: opts.files.root, runner: opts.runner }).tasks[0] as Record<string, unknown>;
  const testFile = filled.test_file;
  if (typeof testFile !== "string" || testFile.trim() === "" || !pathInsideWorktree(testFile, opts.files.root) || !isTestFile(testFile)) {
    // no test file could be derived: validatePlan turns the task down for its real reason, so the command shape must not hide it
    return typeof task.unit_test_command === "string" ? task : withCommand;
  }
  const files = filled.files as string[];
  const command = filled.unit_test_command as string;
  const usable = commandUsable(command, files, stripDotSlash(testFile), opts, true);
  return { ...filled, unit_test_command: usable ? command : `${opts.runner} ${testFile}` };
}

/**
 * FR180 (3) e, f: a config-only task in a red/green job gets test_file "" (absent stays absent); any other task keeps
 * its test_file as sent. The command is kept when usable, else "".
 */
function deriveOther(task: Record<string, unknown>, opts: DerivePlanOptions): Record<string, unknown> {
  const next: Record<string, unknown> = { ...task };
  if (opts.redGreen && task.test_file !== undefined && task.test_file !== "") next.test_file = "";
  const command = typeof task.unit_test_command === "string" ? task.unit_test_command : "";
  const testFile = typeof next.test_file === "string" ? stripDotSlash(next.test_file) : "";
  next.unit_test_command = commandUsable(command, task.files as string[], testFile, opts, false) ? command : "";
  return next;
}

/**
 * FR180 (2)-(3): derives test_file and unit_test_command for each plan task that has the fields it derives from.
 * Other tasks, and tasks needing no change, are returned as the same object. One change per task that changed.
 * Never mutates `tasks`.
 */
export function derivePlanFields(tasks: readonly unknown[], opts: DerivePlanOptions): { tasks: unknown[]; changes: TestFileFill[] } {
  const changes: TestFileFill[] = [];
  const out = tasks.map((t, index) => {
    if (!isPlainObject(t) || !isDerivable(t)) return t;
    const next =
      opts.redGreen && !isConfigOnlyTask(t.files as string[]) ? deriveRedGreenSource(t, opts) : deriveOther(t, opts);
    const change: TestFileFill = { index };
    if (next.test_file !== t.test_file) change.test_file = next.test_file as string;
    if (next.unit_test_command !== t.unit_test_command) change.unit_test_command = next.unit_test_command as string;
    if (change.test_file === undefined && change.unit_test_command === undefined) return t;
    changes.push(change);
    return next;
  });
  return { tasks: out, changes };
}

/**
 * FR180 (2): parses a plan reply and derives its tasks. A reply that is not JSON, or has no `tasks` array, is returned
 * as the original string with no changes, so validatePlan reports it as before.
 */
export function derivePlanReply(reply: string, opts: DerivePlanOptions): { reply: unknown; changes: TestFileFill[] } {
  let value: unknown;
  try {
    value = JSON.parse(reply);
  } catch {
    return { reply, changes: [] };
  }
  if (!isPlainObject(value) || !Array.isArray(value.tasks)) return { reply, changes: [] };
  const derived = derivePlanFields(value.tasks, opts);
  return { reply: { ...value, tasks: derived.tasks }, changes: derived.changes };
}

/** FR180 (2): one clause per change, task numbers 1-based, the same format as testFileAddedDetail; an empty command is named as the project's own unit tests. */
export function derivedFieldsDetail(changes: readonly TestFileFill[]): string {
  return changes
    .map((c) => {
      const parts: string[] = [];
      if (c.test_file !== undefined) parts.push(c.test_file === "" ? `test_file ""` : `test_file ${c.test_file}`);
      if (c.unit_test_command !== undefined) {
        parts.push(`command ${c.unit_test_command === "" ? "(the project's own unit tests)" : c.unit_test_command}`);
      }
      return `task ${c.index + 1}: ${parts.join(", ")}`;
    })
    .join("; ");
}
