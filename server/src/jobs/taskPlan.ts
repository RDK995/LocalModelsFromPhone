/**
 * The task plan for a job (FR68, component C16): the schema the job model answers in, the pure
 * check of its reply, and the rejection text sent back on a re-plan. No model is called here.
 */

import { existsSync } from "fs";
import { isAbsolute, resolve, sep } from "path";

export interface PlannedTask {
  goal: string;
  files: string[];
  unit_test_command: string;
  scenarios: string[];
}
export interface TaskPlan {
  tasks: PlannedTask[];
}

export const MAX_TASK_FILES = 2;

export const PLAN_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: {
          goal: { type: "string" },
          files: { type: "array", items: { type: "string" }, minItems: 1, maxItems: MAX_TASK_FILES },
          unit_test_command: { type: "string" },
          scenarios: { type: "array", items: { type: "string" } },
        },
        required: ["goal", "files", "unit_test_command", "scenarios"],
        additionalProperties: false,
      },
    },
  },
  required: ["tasks"],
  additionalProperties: false,
};

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** True when the path is relative, has no `..` part and stays inside the worktree. */
export function pathInsideWorktree(path: string, worktreePath: string): boolean {
  if (path.trim() === "" || isAbsolute(path) || path.split(/[\\/]/).includes("..")) return false;
  const root = resolve(worktreePath);
  const full = resolve(root, path);
  return full !== root && full.startsWith(root + sep);
}

/** Planning-prompt sentence for the unit test file check in validatePlan. */
export const UNIT_TEST_FILE_RULE = "The unit test command's test file must already exist in the project or be one of that task's own files.";

const SOURCE_EXT = /\.(py|ts|tsx|js|jsx|mjs|cjs)$/;

/** The test file paths a unit test command names: words ending in a source extension, cut at `::`, never a flag or the value after `-k`. */
export function unitTestFilesInCommand(argv: string[]): string[] {
  const files: string[] = [];
  argv.forEach((word, i) => {
    if (word.startsWith("-") || argv[i - 1] === "-k") return;
    const file = word.split("::")[0];
    if (file !== "" && SOURCE_EXT.test(file)) files.push(file);
  });
  return files;
}

const stripDotSlash = (p: string): string => p.replace(/^(\.\/)+/, "");

/** Never throws. `plan` may be the parsed reply or the raw reply text. */
export function validatePlan(
  plan: unknown,
  opts: {
    approvedScenarioNames: string[];
    worktreePath: string;
    /** When given, each task's unit_test_command (split into words) is checked; a refusal rejects the plan. */
    checkUnitCommand?: (argv: string[]) => { ok: true } | { ok: false; reason: string };
  }
): { ok: true; plan: TaskPlan } | { ok: false; reasons: string[] } {
  let value = plan;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return { ok: false, reasons: ["The reply was not JSON."] };
    }
  }
  const tasks = (value as { tasks?: unknown } | null)?.tasks;
  if (typeof value !== "object" || value === null || !Array.isArray(tasks) || tasks.length < 1) {
    return { ok: false, reasons: ['The reply must be JSON shaped {"tasks":[{"goal","files","unit_test_command","scenarios"}]} with at least one task.'] };
  }
  const reasons: string[] = [];
  const covered = new Set<string>();
  tasks.forEach((t: unknown, i) => {
    const n = i + 1;
    const task = t as Partial<PlannedTask> | null;
    if (
      typeof t !== "object" || t === null ||
      typeof task?.goal !== "string" || task.goal.trim() === "" ||
      !isStringArray(task.files) ||
      typeof task.unit_test_command !== "string" ||
      !isStringArray(task.scenarios)
    ) {
      reasons.push(`Task ${n} needs a goal (text), files (list of text), unit_test_command (text) and scenarios (list of text).`);
      return;
    }
    if (task.files.length < 1 || task.files.length > MAX_TASK_FILES) {
      reasons.push(`Task ${n} lists ${task.files.length} files; a task must list 1 to ${MAX_TASK_FILES}.`);
    }
    for (const f of task.files) {
      if (!pathInsideWorktree(f, opts.worktreePath)) {
        reasons.push(`Task ${n} names the file "${f}", which is absolute, contains "..", or is outside the project.`);
      }
    }
    const argv = task.unit_test_command.trim().split(/\s+/).filter((w) => w !== "");
    if (opts.checkUnitCommand && argv.length > 0) {
      const checked = opts.checkUnitCommand(argv);
      if (!checked.ok) reasons.push(`Task ${n}'s unit_test_command "${argv.join(" ")}" is not allowed. ${checked.reason}`);
    }
    for (const file of unitTestFilesInCommand(argv)) {
      const own = task.files.some((f) => stripDotSlash(f) === stripDotSlash(file));
      if (own) continue;
      if (pathInsideWorktree(file, opts.worktreePath) && existsSync(resolve(opts.worktreePath, file))) continue;
      reasons.push(
        `Task ${n}'s unit_test_command "${argv.join(" ")}" runs the test file "${file}", which does not exist yet and is not one of task ${n}'s files. A task's unit test file must already exist or be one of that task's files.`
      );
    }
    for (const s of task.scenarios) {
      if (opts.approvedScenarioNames.includes(s)) covered.add(s);
      else reasons.push(`Task ${n} names the scenario "${s}", which is not one of the approved scenarios.`);
    }
  });
  for (const name of opts.approvedScenarioNames) {
    if (!covered.has(name)) reasons.push(`The approved scenario "${name}" is not covered by any task.`);
  }
  if (reasons.length > 0) return { ok: false, reasons };
  return { ok: true, plan: { tasks: tasks as PlannedTask[] } };
}
