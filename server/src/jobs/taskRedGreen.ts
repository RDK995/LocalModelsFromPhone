/**
 * The red stage of a red/green task (FR118, component C16). Before a source task's code is written, the worker writes
 * only the task's test file. The server then checks that: the test file really changed, nothing else did, the test file
 * lints, and the task's unit tests fail (exit non-zero). A test that passes proves nothing. Typecheck is not a gate here,
 * because the code the test imports is not written yet. Each run is returned as a record for `job.checks` (check "red").
 */

import { existsSync, readFileSync, realpathSync, writeFileSync } from "fs";
import { join } from "path";
import type { AllowListLanguage } from "./allowList";
import type { ProjectCommands } from "./projects";
import { CHECK_TIMEOUT_MS, REFUSED_EXIT_STATUS, run, unitTestArgv, words } from "./taskChecks";
import { brokenRunnerNameOnly, crashBeforeTests, outsideEnoentReads } from "./redCrash";
import { redContentCheck, reject } from "./redRules";
import { IMPORT_EXTENSIONS } from "./redTestShape";
import { changedPaths, git, isTestFile } from "./taskGuards";
import { isConfigOnlyTask, type PlannedTask } from "./taskPlan";
import { failureOutputForModel } from "./trimOutput";
import { checkCommandInWorktree } from "./workerActions";

/** FR199 (2): true when the task names at least one scenario and every one it names is an approved keeps-working scenario. */
export function isKeepsWorkingOnlyTask(task: PlannedTask, keepsWorkingNames?: ReadonlySet<string> | readonly string[]): boolean {
  if (keepsWorkingNames === undefined || task.scenarios.length === 0) return false;
  const names = keepsWorkingNames instanceof Set ? keepsWorkingNames : new Set(keepsWorkingNames);
  return task.scenarios.every((s) => names.has(s));
}

/**
 * True when the job runs the red/green rule and this task is a source task with a test file; config-only tasks keep today's single flow.
 * FR199 (2): given the approved keeps-working names, a task whose scenarios are all keeps-working has nothing to build, so it is not red/green.
 */
export function usesRedGreen(taskRule: string | undefined, task: PlannedTask, keepsWorkingNames?: ReadonlySet<string> | readonly string[]): boolean {
  return taskRule === "red_green" && typeof task.test_file === "string" && task.test_file !== "" && !isConfigOnlyTask(task.files) && !isKeepsWorkingOnlyTask(task, keepsWorkingNames);
}

export interface RedRun {
  command: string;
  exit_status: number;
  output: string;
}

export interface RedResult {
  /** True when the red stage is as expected: the test file changed, nothing else did, it lints, and its tests fail. */
  ok: boolean;
  /** The plain reason sent to the worker on the next attempt; empty when ok. */
  reason: string;
  /** Every command that ran, in order. */
  runs: RedRun[];
  /** Set when the reason carries command output worth showing to the model (a lint failure). */
  output?: string;
  /** How the lint was run, for the summary: "the file" (the lint command takes {file}) or "the project" (output lines naming the file only). */
  lintMode?: "file" | "project";
  /** The bun:test names the server added to the test file's import (FR174 (2)); absent when nothing was added. */
  importsAdded?: string[];
  /** FR185 (3): task files the out-of-task check flagged and the server dropped; recorded as an event, never sent to the worker. */
  outOfTaskCheckerFault?: string[];
  /** FR189 (3): climbing test paths the server rewrote to stay inside the project; absent when none. */
  pathsCorrected?: { before: string; after: string }[];
  /** FR200 (1): test paths whose wrong file ending the server rewrote to the task file; absent when none. */
  endingsCorrected?: { before: string; after: string }[];
  /** FR211 (2): relative imports of a missing module the server rewrote to the one existing file exporting the names; absent when none. */
  importsCorrected?: { before: string; after: string }[];
  /** FR207 (2): React root renders the server wrapped in act in the test; absent when none. */
  rootRendersWrapped?: string[];
  /** FR197 (2): out-of-task paths let through under outOfTask "certain_only"; recorded as an event, never sent to the worker. */
  outOfTaskWarnings?: string[];
  /** FR205 (1): set only on the "passed before any code was written" turn-down, so the runner need not match the reason text. */
  passedAtOnce?: true;
  /** FR208 (1): set only on the "there was no test change" turn-down (test file unchanged or missing), so the runner need not match the reason text. */
  noTestChange?: true;
}

/** FR211 (2): the worktree's committed code files (not tests, not the test itself) and their text; only for a JS/TS test file. */
export async function committedCodeFiles(worktree: string, testFile: string): Promise<Map<string, string> | undefined> {
  if (!IMPORT_EXTENSIONS.some((e) => testFile.endsWith(e))) return undefined;
  const listed = await git(worktree, ["ls-files", "-z"]);
  if (listed.code !== 0) return undefined;
  const files = new Map<string, string>();
  for (const path of listed.out.split("\0")) {
    if (path === "" || path === testFile || isTestFile(path) || !IMPORT_EXTENSIONS.some((e) => path.endsWith(e))) continue;
    try {
      files.set(path, readFileSync(join(worktree, path), "utf8"));
    } catch {
      // a file that cannot be read is skipped
    }
  }
  return files;
}

/** FR212 (1): the worktree's package.json "name", or undefined when the file is missing, unreadable, not JSON or has no string name. */
export function packageNameOf(worktree: string): string | undefined {
  try {
    const name = (JSON.parse(readFileSync(join(worktree, "package.json"), "utf8")) as { name?: unknown } | null)?.name;
    return typeof name === "string" ? name : undefined;
  } catch {
    return undefined;
  }
}

export async function checkRedStage(input: {
  worktree: string;
  testFile: string;
  unitTestCommand: string;
  commands: ProjectCommands;
  language: AllowListLanguage;
  /** The project's one-file lint command; `{file}` is replaced by the test file. Without `{file}` the whole command runs and only lines naming the file count. */
  lintFile: string;
  timeoutMs?: number;
  /** The task's planned files. When given, a JS/TS red test that does not use them, checks only fixed values, has no checks, or always throws, is turned down before lint and unit run (FR181 (1), (2); FR183). */
  taskFiles?: readonly string[];
  /**
   * FR182 (2): path (without "./") -> 1-based number of the planned task that owns it. Used only to name the owning tasks in the
   * reason when a red test reads files this task may not create.
   */
  fileOwners?: ReadonlyMap<string, number>;
  /** FR184 (3): files the server itself set up for this task (bunfig.toml, the DOM preload file, manifests); they do not count as other changed files. */
  serverFiles?: readonly string[];
  /** FR197 (1): "certain_only" turns a test down for out-of-task reads only when that is certain; the rest become outOfTaskWarnings. */
  outOfTask?: "certain_only";
  /** FR197 (1): path -> 1-based number of a later job in the feature plan that owns it; used with "certain_only". */
  laterJobFiles?: ReadonlyMap<string, number>;
}): Promise<RedResult> {
  const { worktree, testFile } = input;
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  const runs: RedRun[] = [];
  const changed = await changedPaths(worktree);
  const others = changed.filter((p) => p !== testFile && !(input.serverFiles ?? []).includes(p));
  if (others.length > 0) {
    return { ok: false, runs, reason: `Red stage: only the test file ${testFile} may change, but ${others.join(", ")} also changed. Those changes were undone. Write only the test in ${testFile}.` };
  }
  if (!changed.includes(testFile)) {
    return { ok: false, runs, noTestChange: true, reason: `Red stage: there was no test change; ${testFile} is the same as before. Write or extend the test in ${testFile} so it fails until the task's code exists.` };
  }

  const testPath = join(worktree, testFile);
  let added: { importsAdded?: string[]; outOfTaskCheckerFault?: string[]; outOfTaskWarnings?: string[]; pathsCorrected?: { before: string; after: string }[]; endingsCorrected?: { before: string; after: string }[]; importsCorrected?: { before: string; after: string }[]; rootRendersWrapped?: string[] } = {};
  if (existsSync(testPath)) {
    // FR181 (1), (2): the test must use the task's code and check something that can change; no lint or unit run otherwise.
    const content = redContentCheck({ testFile, source: readFileSync(testPath, "utf8"), taskFiles: input.taskFiles, fileOwners: input.fileOwners, outOfTask: input.outOfTask, laterJobFiles: input.laterJobFiles, existingFiles: await committedCodeFiles(worktree, testFile), packageName: packageNameOf(worktree), exists: (p) => existsSync(join(worktree, p)) });
    if (content.importsAdded.length > 0 || content.pathsCorrected !== undefined || content.endingsCorrected !== undefined || content.importsCorrected !== undefined || content.rootRendersWrapped !== undefined) {
      writeFileSync(testPath, content.source);
      if (content.importsAdded.length > 0) added = { importsAdded: content.importsAdded };
      if (content.pathsCorrected !== undefined) added = { ...added, pathsCorrected: content.pathsCorrected };
      if (content.endingsCorrected !== undefined) added = { ...added, endingsCorrected: content.endingsCorrected };
      if (content.importsCorrected !== undefined) added = { ...added, importsCorrected: content.importsCorrected };
      if (content.rootRendersWrapped !== undefined) added = { ...added, rootRendersWrapped: content.rootRendersWrapped };
    }
    if (content.outOfTaskCheckerFault !== undefined) added = { ...added, outOfTaskCheckerFault: content.outOfTaskCheckerFault };
    if (content.outOfTaskWarnings !== undefined) added = { ...added, outOfTaskWarnings: content.outOfTaskWarnings };
    if (content.reason !== null) return { ok: false, runs, ...added, reason: content.reason };
  }

  const named = input.lintFile.includes("{file}");
  const lintArgv = words(input.lintFile).map((w) => w.split("{file}").join(testFile));
  if (lintArgv.length > 0) {
    const r = await run(lintArgv, worktree, timeoutMs);
    const command = lintArgv.join(" ");
    const mentions = r.output.split("\n").some((l) => l.includes(testFile));
    const failed = r.timedOut || (r.code !== 0 && (named || mentions));
    const output = r.timedOut ? `The lint of ${testFile} did not finish within ${timeoutMs} ms and was stopped.\n${r.output}` : failureOutputForModel(r.output, [testFile]);
    runs.push({ command, exit_status: r.timedOut ? 1 : failed ? r.code : 0, output: failed ? output : "" });
    if (failed) {
      return { ok: false, runs, output, lintMode: named ? "file" : "project", ...added, reason: `Red stage: the lint of ${testFile} failed (${command}, exit ${r.code}). Fix the lint errors in the test file.` };
    }
  }

  const argv = unitTestArgv(input.unitTestCommand, input.commands);
  const command = argv.join(" ");
  const allowed = argv.length === 0 ? ({ ok: true } as const) : checkCommandInWorktree(worktree, argv, input.commands, input.language);
  if (!allowed.ok) {
    runs.push({ command, exit_status: REFUSED_EXIT_STATUS, output: allowed.reason });
    return { ok: false, runs, ...added, reason: `Red stage: the unit test command could not run. ${allowed.reason}` };
  }
  if (argv.length === 0) {
    runs.push({ command, exit_status: 127, output: "The unit test command is empty." });
    return { ok: false, runs, reason: "Red stage: the unit test command is empty, so the test could not be shown to fail.", ...added };
  }
  const r = await run(argv, worktree, timeoutMs);
  if (r.timedOut) {
    const output = `The unit tests did not finish within ${timeoutMs} ms and were stopped.\n${r.output}`;
    runs.push({ command, exit_status: 1, output: failureOutputForModel(output, [testFile]) });
    return { ok: false, runs, ...added, reason: `Red stage: the unit tests (${command}) did not finish within ${timeoutMs} ms, so the test could not be shown to fail.` };
  }
  if (r.code === 0) {
    runs.push({ command, exit_status: 0, output: "" });
    return { ok: false, runs, ...added, passedAtOnce: true, reason: "Red stage: the new test passed before any code was written, so it does not test the change. Write a test that fails until the task's code exists." };
  }
  const shown = failureOutputForModel(r.output, [testFile]);
  runs.push({ command, exit_status: r.code, output: shown });
  const crash = crashBeforeTests(r.output);
  if (crash !== null) return { ok: false, runs, output: shown, reason: reject("crash-before-tests", testFile, crash), ...added };
  // FR181 (4): a run that fails only because a bun:test name is missing from the runner is a crash too.
  const broken = brokenRunnerNameOnly(r.output);
  if (broken !== null) return { ok: false, runs, output: shown, reason: reject("broken-runner-name", testFile, broken), ...added };
  // FR189 (4): a run whose only failures are reads of files outside the project can never pass, so it is not a valid red.
  const roots = [worktree];
  try {
    roots.push(realpathSync(worktree));
  } catch {
    // the raw path alone is used
  }
  // FR214: any failing test that reads a missing file outside the project (relative paths resolved against the worktree) can never pass.
  const outside = outsideEnoentReads(r.output, roots, worktree);
  if (outside !== null) return { ok: false, runs, output: shown, reason: reject("outside-read", testFile, outside), ...added };
  return { ok: true, runs, reason: "", ...added };
}
