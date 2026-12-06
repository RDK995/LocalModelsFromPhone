/**
 * The task plan for a job (FR68, component C16): the schema the job model answers in, the pure
 * check of its reply, and the rejection text sent back on a re-plan. No model is called here.
 */

import { existsSync } from "fs";
import { isAbsolute, resolve, sep } from "path";
import { isTestFile, JS_TS_EXTS } from "./taskGuards";
import { pathKey } from "./projectPath";

export interface PlannedTask {
  goal: string;
  files: string[];
  unit_test_command: string;
  scenarios: string[];
  /** FR118: the task's own unit test file, outside the 2-file cap; "" or absent on a config-only task and on jobs planned before the red/green rule. */
  test_file?: string;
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

/** FR118: the plan schema of a red/green job: PLAN_SCHEMA plus a required `test_file` per task (not counted in the 2 files). */
export const RED_GREEN_PLAN_SCHEMA: Record<string, unknown> = (() => {
  const item = (PLAN_SCHEMA.properties as any).tasks.items;
  return {
    ...PLAN_SCHEMA,
    properties: {
      tasks: {
        ...(PLAN_SCHEMA.properties as any).tasks,
        items: {
          ...item,
          properties: { ...item.properties, test_file: { type: "string" } },
          required: [...item.required, "test_file"],
        },
      },
    },
  };
})();

/**
 * FR180 (1): the smaller plan form a job model answers in. The server derives each task's test_file and
 * unit_test_command (taskPlanDerive.ts); the model names only the goal, files and scenarios.
 */
export const PLAN_FORM_SCHEMA: Record<string, unknown> = {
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
          scenarios: { type: "array", items: { type: "string" } },
        },
        required: ["goal", "files", "scenarios"],
        additionalProperties: false,
      },
    },
  },
  required: ["tasks"],
  additionalProperties: false,
};

const CONFIG_EXT = /\.(json|jsonc|yaml|yml|toml|ini|cfg|conf|env|lock)$/;
const STYLE_EXT = /\.(css|scss|sass|less)$/;
const DOC_EXT = /\.(md|mdx|rst|txt)$/;
const CONFIG_NAME = /^(\.env.*|\.eslintrc.*|\.prettierrc.*|\.npmrc|\.nvmrc|\.editorconfig|\.gitignore|\.gitattributes|.+\.config\.(js|cjs|mjs|ts))$/;

/** FR118: true when every file is config, settings, style or documentation, decided by path only. An empty list is false. */
export function isConfigOnlyTask(files: string[]): boolean {
  if (files.length === 0) return false;
  return files.every((f) => {
    const path = pathKey(f);
    const name = path.split("/").pop() ?? path;
    return path.startsWith("docs/") || CONFIG_NAME.test(name) || CONFIG_EXT.test(name) || STYLE_EXT.test(name) || DOC_EXT.test(name);
  });
}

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

/** Planning-prompt sentence for the test-only-task check in validatePlan. */
export const NEW_TEST_SAME_TASK_RULE = "A new test goes in the same task as the code it tests, never in a later task on its own.";

/** Planning-prompt sentences for a red/green job (FR118); validatePlan({ redGreen: true }) checks them. */
export const RED_GREEN_TEST_FILE_RULE = "Each task names its unit test file in test_file.";
export const RED_GREEN_TEST_COMMAND_RULE = "The task's unit test command must run that test file.";
export const RED_GREEN_TEST_NOT_COUNTED_RULE = "The test file does not count toward the 2 files.";
export const RED_GREEN_CONFIG_ONLY_RULE = 'A task that changes only config, settings, style or documentation files gives test_file as "".';

const SOURCE_EXT = new RegExp(`\\.(py|${JS_TS_EXTS.join("|")})$`);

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


/** Never throws. `plan` may be the parsed reply or the raw reply text. */
export function validatePlan(
  plan: unknown,
  opts: {
    approvedScenarioNames: string[];
    worktreePath: string;
    /** When given, each task's unit_test_command (split into words) is checked; a refusal rejects the plan. */
    checkUnitCommand?: (argv: string[]) => { ok: true } | { ok: false; reason: string };
    /**
     * When given, a test file counts as existing only if its path (relative to the worktree, no "./") is in this set,
     * for the unit test file check and the test-only task check; a file merely on disk does not. When absent the disk decides.
     */
    trackedFiles?: ReadonlySet<string>;
    /** FR118: also check each source task's own `test_file` (outside the 2-file cap). Absent or false: the old checks only. */
    redGreen?: boolean;
    /** FR224: more of the job's files (split mode: the job's allowed files); every task's files in `plan` count as the job's too. */
    jobFiles?: readonly string[];
  }
): { ok: true; plan: TaskPlan } | { ok: false; reasons: string[] } {
  let value = plan;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return { ok: false, reasons: ["The reply was not JSON. Reply with only the JSON plan and no other text."] };
    }
  }
  const tasks = (value as { tasks?: unknown } | null)?.tasks;
  if (typeof value !== "object" || value === null || !Array.isArray(tasks) || tasks.length < 1) {
    return { ok: false, reasons: ['The reply must be JSON shaped {"tasks":[{"goal","files","unit_test_command","scenarios"}]} with at least one task. Reply with one JSON object whose "tasks" list holds at least one task.'] };
  }
  const reasons: string[] = [];
  const covered = new Set<string>();
  // FR224: the job's files, the union of every task's files here and any the caller gives; a unit test file among them need not exist yet
  const jobFiles = new Set(
    [...(opts.jobFiles ?? []), ...tasks.flatMap((t: unknown) => {
      const files = (t as { files?: unknown } | null)?.files;
      return isStringArray(files) ? files : [];
    })].map((f) => pathKey(f))
  );
  const wellFormed: (PlannedTask | null)[] = [];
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
      reasons.push(`Task ${n} needs a goal (text), files (list of text), unit_test_command (text) and scenarios (list of text). Give task ${n} all four fields with those types.`);
      wellFormed.push(null);
      return;
    }
    wellFormed.push(task as PlannedTask);
    const rgTestFile = opts.redGreen && typeof task.test_file === "string" && task.test_file !== "" ? task.test_file : null;
    if (task.files.length < 1 || task.files.length > MAX_TASK_FILES) {
      reasons.push(`Task ${n} lists ${task.files.length} files; a task must list 1 to ${MAX_TASK_FILES}. Give task ${n} 1 to ${MAX_TASK_FILES} files: list the file it changes, or move extra files into another task.`);
    }
    for (const f of task.files) {
      if (!pathInsideWorktree(f, opts.worktreePath)) {
        reasons.push(`Task ${n} names the file "${f}", which is absolute, contains "..", or is outside the project. Use a path relative to the project folder, such as "src/name.ts", with no "..".`);
      }
    }
    if (opts.redGreen && !isConfigOnlyTask(task.files) && !(task.files.length > 0 && task.files.every((f) => isTestFile(f)))) {
      const tf = task.test_file;
      const command = task.unit_test_command.trim().split(/\s+/).filter((w) => w !== "");
      if (typeof tf !== "string" || tf.trim() === "") {
        reasons.push(`Task ${n} has no test_file. Give task ${n} a test_file: the unit test file for its change, separate from its files.`);
      } else if (!pathInsideWorktree(tf, opts.worktreePath)) {
        reasons.push(`Task ${n}'s test_file "${tf}" is absolute, contains "..", or is outside the project. Use a path relative to the project folder, such as "tests/test_name.py", with no "..".`);
      } else if (!isTestFile(tf)) {
        reasons.push(`Task ${n}'s test_file "${tf}" is not a test file. Name a test file, such as "name.test.ts", "name.test.tsx" or "test_name.py".`);
      } else if (task.files.some((f) => pathKey(f) === pathKey(tf))) {
        reasons.push(`Task ${n}'s test_file "${tf}" is also listed in its files. Remove "${tf}" from task ${n}'s files; the test file goes only in test_file.`);
      } else if (!unitTestFilesInCommand(command).some((f) => pathKey(f) === pathKey(tf))) {
        reasons.push(`Task ${n}'s unit_test_command "${command.join(" ")}" does not run the test_file "${tf}". Make task ${n}'s unit_test_command run "${tf}".`);
      }
    }
    const argv = task.unit_test_command.trim().split(/\s+/).filter((w) => w !== "");
    if (opts.checkUnitCommand && argv.length > 0) {
      const checked = opts.checkUnitCommand(argv);
      if (!checked.ok) reasons.push(`Task ${n}'s unit_test_command "${argv.join(" ")}" is not allowed. ${checked.reason} Use one of the allowed unit test commands named in the instructions.`);
    }
    const exists = (f: string): boolean =>
      pathInsideWorktree(f, opts.worktreePath) &&
      (opts.trackedFiles ? opts.trackedFiles.has(pathKey(f)) : existsSync(resolve(opts.worktreePath, f)));
    for (const file of unitTestFilesInCommand(argv)) {
      const inJob = jobFiles.has(pathKey(file)) || (rgTestFile !== null && pathKey(rgTestFile) === pathKey(file));
      if (inJob) continue;
      if (exists(file)) continue;
      reasons.push(
        `Task ${n}'s unit_test_command "${argv.join(" ")}" runs the test file "${file}", which does not exist yet and is not one of task ${n}'s files. A task's unit test file must already exist or be one of that task's files. Add "${file}" to task ${n}'s files, or run a test file that already exists.`
      );
    }
    if (task.files.length > 0 && task.files.every((f) => isTestFile(f))) {
      const earlier = wellFormed.slice(0, i);
      const listed = new Set(earlier.flatMap((e) => (e ? e.files.map((p) => pathKey(p)) : [])));
      const allNew = task.files.every((f) => !listed.has(pathKey(f)) && !exists(f));
      let j = -1;
      for (let x = i - 1; x >= 0; x--) {
        if (wellFormed[x]?.files.some((f) => !isTestFile(f))) {
          j = x + 1;
          break;
        }
      }
      if (allNew && j > 0) {
        const list = task.files.map((f) => `"${f}"`).join(", ");
        reasons.push(
          `Task ${n} only adds the new test file(s) ${list} for code that task ${j} changes; a test added after its code cannot fail first. Put a new test in the same task as the code it tests: list it in task ${j}'s files, have task ${j}'s unit_test_command run it, and move task ${n}'s scenarios to task ${j}.`
        );
      }
    }
    for (const s of task.scenarios) {
      if (opts.approvedScenarioNames.includes(s)) covered.add(s);
      else reasons.push(`Task ${n} names the scenario "${s}", which is not one of the approved scenarios. Use the exact name of an approved scenario, or remove "${s}" from task ${n}.`);
    }
  });
  for (const name of opts.approvedScenarioNames) {
    if (!covered.has(name)) reasons.push(`The approved scenario "${name}" is not covered by any task. Add "${name}" to the scenarios of the task that delivers it.`);
  }
  if (reasons.length > 0) return { ok: false, reasons };
  return { ok: true, plan: { tasks: tasks as PlannedTask[] } };
}

/**
 * FR170: a scenario named by task i and by a later task j that shares no file with i is removed from i, so an earlier
 * task is never gated on files it may not touch. FR224: no longer part of plan acceptance (a task may touch any job file). The last task naming the scenario always keeps it. Never mutates the input.
 * `moved` has one entry per removal; `from` and `to` are 1-based task numbers (`to` is the last task naming the scenario).
 */
export function gateSharedScenariosLate(tasks: PlannedTask[]): {
  tasks: PlannedTask[];
  moved: { scenario: string; from: number; to: number }[];
} {
  const moved: { scenario: string; from: number; to: number }[] = [];
  const out = tasks.map((t, i) => {
    const scenarios = t.scenarios.filter((s) => {
      const later = tasks.map((_, j) => j).filter((j) => j > i && tasks[j].scenarios.includes(s));
      if (later.length === 0) return true;
      const sharesNoFile = later.some((j) => !tasks[j].files.some((f) => t.files.some((g) => pathKey(g) === pathKey(f))));
      if (!sharesNoFile) return true;
      moved.push({ scenario: s, from: i + 1, to: later[later.length - 1] + 1 });
      return false;
    });
    return { ...t, scenarios };
  });
  return { tasks: out, moved };
}
