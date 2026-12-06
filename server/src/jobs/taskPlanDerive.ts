/**
 * FR180 (2)-(3): the server fills each plan task's test_file and unit_test_command, so the job model names only
 * the goal, files and scenarios (PLAN_FORM_SCHEMA). Pure helpers; nothing calls them yet. Never mutates its input.
 * FR182 (3) is withdrawn by FR224: a goal naming another task's file of the same job is kept as written.
 */

import type { PlanFilesView } from "./planAccept";
import { isTestFile } from "./taskGuards";
import { pathKey } from "./projectPath";
import { isConfigOnlyTask, pathInsideWorktree, unitTestFilesInCommand } from "./taskPlan";
import { derivedTestName, fillRedGreenTestFiles, type TestFileFill } from "./taskPlanFillTestFile";

export interface DerivePlanOptions {
  /** A red/green job: every source task needs its own test file (FR118). */
  redGreen: boolean;
  runner: string;
  files: PlanFilesView;
  checkUnitCommand: (argv: string[]) => { ok: true } | { ok: false; reason: string };
  /** When given, a test file exists only if its path (no "./") is in this set; see validatePlan. */
  trackedFiles?: ReadonlySet<string>;
  /** FR224: more of the job's files (split mode: the job's allowed files); every task's files in the reply count as the job's too. */
  jobFiles?: readonly string[];
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
/** A derived change: the FR178 fills; `goal` / `goal_paths_removed` are FR182 (3)'s, withdrawn by FR224 and no longer set. */
export interface DerivedChange extends TestFileFill {
  goal?: string;
  goal_paths_removed?: string[];
}

const wordsOf = (command: string): string[] => command.trim().split(/\s+/).filter((w) => w !== "");

/** The task has the fields that can be derived from: goal, files and scenarios, the same shape validatePlan checks. */
const isDerivable = (t: Record<string, unknown>): boolean =>
  typeof t.goal === "string" && t.goal.trim() !== "" && isStringArray(t.files) && isStringArray(t.scenarios);

/** The same rule validatePlan uses for a test file that already exists (FR180 (3) b). */
function existsInProject(path: string, opts: DerivePlanOptions): boolean {
  return (
    pathInsideWorktree(path, opts.files.root) &&
    (opts.trackedFiles ? opts.trackedFiles.has(pathKey(path)) : opts.files.exists(path))
  );
}

/**
 * FR180 (3) c: a command is usable when it is "" (unless it must run the test file), or the checker allows it and
 * every test file it names is one of the job's files (FR224), the task's test file, or an existing file. A red/green source
 * task also needs the command to run its test file.
 */
function commandUsable(command: string, files: readonly string[], testFile: string, opts: DerivePlanOptions, mustRunTestFile: boolean): boolean {
  const argv = wordsOf(command);
  if (argv.length === 0) return !mustRunTestFile;
  if (!opts.checkUnitCommand(argv).ok) return false;
  const named = unitTestFilesInCommand(argv);
  if (mustRunTestFile && !named.some((f) => pathKey(f) === testFile)) return false;
  return named.every(
    (f) =>
      files.some((g) => pathKey(g) === pathKey(f)) ||
      (testFile !== "" && pathKey(f) === testFile) ||
      existsInProject(f, opts)
  );
}

/**
 * FR238 (1), (3): a red/green source task whose test_file is missing or invalid, and whose files list a test file, has that
 * test file moved out of files into test_file. It is the test file named for the first non-test file (derivedTestName), else
 * the only test file when there is exactly one; otherwise the task is returned as it is. Never mutates `task`.
 */
function moveOwnTestFileOut(task: Record<string, unknown>, root: string): Record<string, unknown> {
  const current = task.test_file;
  if (typeof current === "string" && current.trim() !== "" && pathInsideWorktree(current, root) && isTestFile(current)) return task;
  const files = task.files as string[];
  const testFiles = files.filter((f) => isTestFile(pathKey(f)));
  if (testFiles.length === 0) return task;
  const first = files.map((f) => pathKey(f)).find((f) => !isTestFile(f));
  if (first === undefined) return task;
  const derived = pathKey(derivedTestName(first));
  const chosen = testFiles.find((f) => pathKey(f) === derived) ?? (testFiles.length === 1 ? testFiles[0] : undefined);
  if (chosen === undefined || !pathInsideWorktree(chosen, root)) return task;
  return { ...task, files: files.filter((f) => pathKey(f) !== pathKey(chosen)), test_file: chosen };
}

/** FR180 (3) d: a red/green source task, with the FR178 fills first, then a command that does not run the test file replaced. */
function deriveRedGreenSource(task: Record<string, unknown>, opts: DerivePlanOptions, jobFiles: readonly string[]): Record<string, unknown> {
  const moved = moveOwnTestFileOut(task, opts.files.root);
  const withCommand = { ...moved, unit_test_command: typeof moved.unit_test_command === "string" ? moved.unit_test_command : "" };
  const filled = fillRedGreenTestFiles([withCommand], { worktreePath: opts.files.root, runner: opts.runner }).tasks[0] as Record<string, unknown>;
  const testFile = filled.test_file;
  if (typeof testFile !== "string" || testFile.trim() === "" || !pathInsideWorktree(testFile, opts.files.root) || !isTestFile(testFile)) {
    // no test file could be derived: validatePlan turns the task down for its real reason, so the command shape must not hide it
    return typeof task.unit_test_command === "string" ? task : withCommand;
  }
  const files = [...(filled.files as string[]), ...jobFiles];
  const command = filled.unit_test_command as string;
  const usable = commandUsable(command, files, pathKey(testFile), opts, true);
  return { ...filled, unit_test_command: usable ? command : `${opts.runner} ${testFile}` };
}

/**
 * FR180 (3) e, f: a config-only task in a red/green job gets test_file "" (absent stays absent); any other task keeps
 * its test_file as sent. The command is kept when usable, else "".
 */
function deriveOther(task: Record<string, unknown>, opts: DerivePlanOptions, jobFiles: readonly string[]): Record<string, unknown> {
  const next: Record<string, unknown> = { ...task };
  if (opts.redGreen && task.test_file !== undefined && task.test_file !== "") next.test_file = "";
  const command = typeof task.unit_test_command === "string" ? task.unit_test_command : "";
  const testFile = typeof next.test_file === "string" ? pathKey(next.test_file) : "";
  next.unit_test_command = commandUsable(command, [...(task.files as string[]), ...jobFiles], testFile, opts, false) ? command : "";
  return next;
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** FR182 (3): the whole-token pattern for `path` in a goal (not part of a longer path or file name). */
const wholeTokenPattern = (path: string): RegExp =>
  new RegExp(`(?<![A-Za-z0-9_./-])(?:\\./)?${escapeRegExp(path)}(?![A-Za-z0-9_/-])(?!\\.[A-Za-z0-9])`, "g");

/** FR193 (3): where `path` first appears in `goal` as a whole token (the FR182 (3) rule), or -1. */
export function goalNamesPathAt(goal: string, path: string): number {
  return wholeTokenPattern(pathKey(path)).exec(goal)?.index ?? -1;
}

/**
 * FR180 (2)-(3): derives test_file and unit_test_command for each plan task that has the fields it derives from.
 * Other tasks, and tasks needing no change, are returned as the same object. One change per task that changed.
 * Never mutates `tasks`.
 */
export function derivePlanFields(tasks: readonly unknown[], opts: DerivePlanOptions): { tasks: unknown[]; changes: DerivedChange[] } {
  const changes: DerivedChange[] = [];
  // FR224: the job's files, every task's files in the reply plus any the caller gives
  const jobFiles = [...(opts.jobFiles ?? []), ...tasks.flatMap((o) => (isPlainObject(o) && isStringArray(o.files) ? o.files : []))];
  const out = tasks.map((t, index) => {
    if (!isPlainObject(t) || !isDerivable(t)) return t;
    const next =
      opts.redGreen && !isConfigOnlyTask(t.files as string[]) ? deriveRedGreenSource(t, opts, jobFiles) : deriveOther(t, opts, jobFiles);
    const change: DerivedChange = { index };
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
export function derivePlanReply(reply: string, opts: DerivePlanOptions): { reply: unknown; changes: DerivedChange[] } {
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
export function derivedFieldsDetail(changes: readonly DerivedChange[]): string {
  return changes
    .map((c) => {
      const parts: string[] = [];
      if (c.test_file !== undefined) parts.push(c.test_file === "" ? `test_file ""` : `test_file ${c.test_file}`);
      if (c.unit_test_command !== undefined) {
        parts.push(`command ${c.unit_test_command === "" ? "(the project's own unit tests)" : c.unit_test_command}`);
      }
      if (c.goal_paths_removed !== undefined && c.goal_paths_removed.length > 0) {
        parts.push(`goal no longer names ${c.goal_paths_removed.join(", ")}`);
      }
      return `task ${c.index + 1}: ${parts.join(", ")}`;
    })
    .join("; ");
}
