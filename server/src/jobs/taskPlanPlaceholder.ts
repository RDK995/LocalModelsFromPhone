/**
 * FR173: the kit placeholder test file is replaced by a real test file named after the task's first
 * non-test source file, and a tsconfig.json is added to tasks that write .tsx files when the
 * project's tsconfig.json cannot compile JSX. Pure helpers; nothing calls them yet.
 */

import { existsSync, readFileSync } from "fs";
import { join } from "path";
import type { PlannedTask } from "./taskPlan";
import { isConfigOnlyTask } from "./taskPlan";
import { isTestFile, JS_TS_EXTS } from "./taskGuards";

export const KIT_PLACEHOLDER_TEST = "kit-placeholder.test.ts";

const SOURCE_EXT = new RegExp(`\\.(${JS_TS_EXTS.join("|")})$`);
const stripDotSlash = (path: string): string => path.replace(/^(\.\/)+/, "");
const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The test file name for a source file: `.test` before a JS/TS extension, else the last extension dropped and `.test.ts` added. */
export function testNameFor(file: string): string {
  const slash = file.lastIndexOf("/");
  const dir = file.slice(0, slash + 1);
  const name = file.slice(slash + 1);
  const ext = name.match(SOURCE_EXT);
  if (ext) return `${dir}${name.slice(0, -ext[0].length)}.test${ext[0]}`;
  return `${dir}${name.replace(/(?<=.)\.[^.]*$/, "")}.test.ts`;
}

/** FR173 (1): a task whose test_file is the kit placeholder gets a test file named after its first non-test file. */
export function setPlaceholderTestFiles(tasks: PlannedTask[]): {
  tasks: PlannedTask[];
  changed: { index: number; from: string; to: string }[];
} {
  const changed: { index: number; from: string; to: string }[] = [];
  const out = tasks.map((task, index) => {
    if (stripDotSlash(task.test_file ?? "") !== KIT_PLACEHOLDER_TEST || isConfigOnlyTask(task.files)) return task;
    const first = task.files.map(stripDotSlash).find((f) => !isTestFile(f));
    if (first === undefined) return task;
    const to = testNameFor(first);
    changed.push({ index, from: task.test_file ?? "", to });
    return { ...task, test_file: to, unit_test_command: `bun test ${to}` };
  });
  return { tasks: out, changed };
}

/** FR173 (2): when the worktree's tsconfig.json cannot compile .tsx, tasks writing a .tsx file also list tsconfig.json. */
export function addTsconfigForTsx(
  tasks: PlannedTask[],
  worktree: string,
  view: { exists(path: string): boolean; readText(path: string): string | undefined } = {
    exists: (path) => existsSync(join(worktree, path)),
    readText: (path) => readFileSync(join(worktree, path), "utf8"),
  },
): {
  tasks: PlannedTask[];
  added: number[];
} {
  const unchanged = { tasks, added: [] as number[] };
  if (!view.exists("tsconfig.json")) return unchanged;
  let parsed: unknown;
  try {
    const text = view.readText("tsconfig.json");
    if (text === undefined) return unchanged;
    parsed = JSON.parse(text);
  } catch {
    return unchanged;
  }
  if (!isPlainObject(parsed)) return unchanged;
  const co = isPlainObject(parsed.compilerOptions) ? parsed.compilerOptions : {};
  const lib = co.lib;
  const cannotCompileTsx = co.jsx === undefined || (Array.isArray(lib) && !lib.some((x) => typeof x === "string" && x.toLowerCase() === "dom"));
  if (!cannotCompileTsx) return unchanged;

  const added: number[] = [];
  const out = tasks.map((task, index) => {
    const files = task.files.map(stripDotSlash);
    if (!files.some((f) => f.endsWith(".tsx")) || files.includes("tsconfig.json")) return task;
    added.push(index);
    return { ...task, files: [...task.files, "tsconfig.json"] };
  });
  return { tasks: out, added };
}

/** One clause per change, e.g. "task 1: kit-placeholder.test.ts -> src/main.test.tsx". */
export function testFileSetDetail(changed: { index: number; from: string; to: string }[]): string {
  return changed.map((c) => `task ${c.index + 1}: ${c.from} -> ${c.to}`).join("; ");
}

/** e.g. "tsconfig.json added to task 1, task 3". */
export function tsconfigAddedDetail(added: number[]): string {
  return `tsconfig.json added to ${added.map((i) => `task ${i + 1}`).join(", ")}`;
}
