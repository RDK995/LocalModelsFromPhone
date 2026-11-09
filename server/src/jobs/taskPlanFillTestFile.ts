/**
 * FR178 (1)-(2): a red/green task whose test_file is missing or invalid gets one derived from its first
 * non-test file, and a unit_test_command that does not run that test file gets it filled in. Pure helpers;
 * nothing calls them yet. Never mutates its input.
 */

import { isTestFile } from "./taskGuards";
import { isConfigOnlyTask, pathInsideWorktree, unitTestFilesInCommand } from "./taskPlan";
import { testNameFor } from "./taskPlanPlaceholder";

export interface TestFileFill {
  /** 0-based position of the task. */
  index: number;
  /** Present only when the test file changed; the new value. */
  test_file?: string;
  /** Present only when the command changed; the new value. */
  unit_test_command?: string;
}

const stripDotSlash = (path: string): string => path.replace(/^(\.\/)+/, "");
const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** A Python source file's test file is tests/test_<base>.py; any other file uses testNameFor. */
function derivedTestName(file: string): string {
  if (!file.endsWith(".py")) return testNameFor(file);
  const base = (file.split("/").pop() ?? file).slice(0, -".py".length);
  return `tests/test_${base}.py`;
}

/** The task has the fields a plan task must have (the same shape validatePlan checks). */
function isWellFormed(t: Record<string, unknown>): boolean {
  return typeof t.goal === "string" && t.goal.trim() !== "" && isStringArray(t.files) && typeof t.unit_test_command === "string" && isStringArray(t.scenarios);
}

/** Fills one well-formed red/green task; returns the task (the same object when nothing changed) and its change. */
function fillTask(task: Record<string, unknown>, index: number, opts: { worktreePath: string; runner: string }): { task: Record<string, unknown>; change?: TestFileFill } {
  const files = task.files as string[];
  const unchanged = { task };
  if (isConfigOnlyTask(files)) return unchanged;

  // Step 1: the test file.
  const current = task.test_file;
  let testFile = typeof current === "string" ? current : "";
  let replacedFrom: string | undefined;
  const valid =
    typeof current === "string" &&
    current.trim() !== "" &&
    pathInsideWorktree(current, opts.worktreePath) &&
    isTestFile(current);
  if (!valid) {
    const first = files.map(stripDotSlash).find((f) => !isTestFile(f));
    if (first === undefined) return unchanged;
    const derived = derivedTestName(first);
    if (files.some((f) => stripDotSlash(f) === stripDotSlash(derived))) return unchanged;
    if (typeof current === "string" && current !== "") replacedFrom = current;
    testFile = derived;
  }
  const testFileChanged = !valid;

  // Step 2: the command.
  const original = task.unit_test_command as string;
  const words = original.trim().split(/\s+/).filter((w) => w !== "");
  const named = unitTestFilesInCommand(words);
  let newWords = words;
  if (!named.some((f) => stripDotSlash(f) === stripDotSlash(testFile))) {
    if (replacedFrom !== undefined && words.some((w) => stripDotSlash(w) === stripDotSlash(replacedFrom!))) {
      newWords = words.map((w) => (stripDotSlash(w) === stripDotSlash(replacedFrom!) ? testFile : w));
    } else if (words.length === 0) {
      newWords = [`${opts.runner} ${testFile}`];
    } else if (named.length === 0) {
      newWords = [...words, testFile];
    }
  }
  const command = newWords.join(" ");
  const commandChanged = command !== original;
  if (!testFileChanged && !commandChanged) return unchanged;

  const next: Record<string, unknown> = { ...task };
  const change: TestFileFill = { index };
  if (testFileChanged) {
    next.test_file = testFile;
    change.test_file = testFile;
  }
  if (commandChanged) {
    next.unit_test_command = command;
    change.unit_test_command = command;
  }
  return { task: next, change };
}

/** FR178 (1)-(2): fills the test file and command of each red/green task that needs it. Never mutates `tasks`. */
export function fillRedGreenTestFiles(
  tasks: readonly unknown[],
  opts: { worktreePath: string; runner: string }
): { tasks: unknown[]; changes: TestFileFill[] } {
  const changes: TestFileFill[] = [];
  const out = tasks.map((t, index) => {
    if (!isPlainObject(t) || !isWellFormed(t)) return t;
    const filled = fillTask(t, index, opts);
    if (filled.change) changes.push(filled.change);
    return filled.task;
  });
  return { tasks: out, changes };
}

/**
 * FR178: parses a plan reply and fills its tasks. A reply that is not JSON, or has no `tasks` array, is returned
 * as the original string with no changes, so validatePlan reports it as before.
 */
export function fillRedGreenReply(reply: string, opts: { worktreePath: string; runner: string }): { reply: unknown; changes: TestFileFill[] } {
  let value: unknown;
  try {
    value = JSON.parse(reply);
  } catch {
    return { reply, changes: [] };
  }
  if (!isPlainObject(value) || !Array.isArray(value.tasks)) return { reply, changes: [] };
  const filled = fillRedGreenTestFiles(value.tasks, opts);
  return { reply: { ...value, tasks: filled.tasks }, changes: filled.changes };
}

/** One clause per change, task numbers 1-based, e.g. "task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx". */
export function testFileAddedDetail(changes: readonly TestFileFill[]): string {
  return changes
    .map((c) => {
      const parts: string[] = [];
      if (c.test_file !== undefined) parts.push(`test_file ${c.test_file}`);
      if (c.unit_test_command !== undefined) parts.push(`command ${c.unit_test_command}`);
      return `task ${c.index + 1}: ${parts.join(", ")}`;
    })
    .join("; ");
}
