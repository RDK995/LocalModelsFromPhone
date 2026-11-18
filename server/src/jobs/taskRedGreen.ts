/**
 * The red stage of a red/green task (FR118, component C16). Before a source task's code is written, the worker writes
 * only the task's test file. The server then checks that: the test file really changed, nothing else did, the test file
 * lints, and the task's unit tests fail (exit non-zero). A test that passes proves nothing. FR239 (1): when the caller passes
 * the one-file typecheck, it is a gate too, but only for type errors of the test's own (not the code the test imports, which is
 * not written yet). Each run is returned as a record for `job.checks` (check "red").
 */

import { existsSync, readFileSync, realpathSync, writeFileSync } from "fs";
import { join, posix } from "path";
import type { AllowListLanguage } from "./allowList";
import type { ProjectCommands } from "./projects";
import { CHECK_TIMEOUT_MS, REFUSED_EXIT_STATUS, run, unitTestArgv, words } from "./taskChecks";
import { filterRedTypecheck, redEditRepairs } from "./redEditCheck";
import { brokenRunnerNameOnly, crashBeforeTests, outsideEnoentReads } from "./redCrash";
import { redContentCheck, reject, type MatcherMessageChange } from "./redRules";
import { IMPORT_EXTENSIONS, resolveSpecifier, taskCodeFiles } from "./redTestShape";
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
  /** FR239 (2): matcher calls whose string message argument the server dropped (kept as a comment); absent when none. */
  messagesDropped?: MatcherMessageChange[];
  /** FR247 (1): exact text checks on container elements the server widened to "contains"; absent when none. */
  textWidened?: MatcherMessageChange[];
  /** FR207 (2): React root renders the server wrapped in act in the test; absent when none. */
  rootRendersWrapped?: string[];
  userEventsAwaited?: string[];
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

// FR239 (1): a typecheck line saying the checker cannot resolve the test runner itself (no bun:test types in the worktree).
const RUNNER_UNRESOLVED = /TS(2307|2792|2688|7016)\b.*['"](bun:test|bun|bun-types)['"]/;
const runnerUnresolved = (line: string): boolean => RUNNER_UNRESOLVED.test(line);

// FR239 (1): an import of a name a task code file does not export yet ("Module '"./greet.ts"' has no exported member 'shout'").
const MISSING_EXPORT = /TS(2305|2614|2724)\b.*Module '"([^"]+)"' has no exported member/;
const withoutCodeEnding = (p: string): string => {
  const e = posix.extname(p);
  return IMPORT_EXTENSIONS.includes(e) ? p.slice(0, p.length - e.length) : p;
};

/** FR239 (1): true when the line is a missing export of one of the task's code files, which the green stage writes. */
function missingTaskExport(line: string, testFile: string, taskFiles: readonly string[]): boolean {
  const specifier = MISSING_EXPORT.exec(line)?.[2];
  if (specifier === undefined || !(specifier.startsWith("./") || specifier.startsWith("../"))) return false;
  const path = resolveSpecifier(testFile, specifier);
  if (path === null) return false;
  const base = withoutCodeEnding(path);
  return taskCodeFiles(testFile, taskFiles).some((f) => withoutCodeEnding(f.replace(/^\.\//, "")) === base || withoutCodeEnding(f.replace(/^\.\//, "")) === `${base}/index`);
}

export async function checkRedStage(input: {
  worktree: string;
  testFile: string;
  unitTestCommand: string;
  commands: ProjectCommands;
  language: AllowListLanguage;
  /** The project's one-file lint command; `{file}` is replaced by the test file. Without `{file}` the whole command runs and only lines naming the file count. */
  lintFile: string;
  /** FR239 (1): the project's one-file typecheck command (`{file}` replaced by the test file); absent or empty keeps today's checks. */
  typecheckFile?: string;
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
    return { ok: false, runs, reason: reject("other-files-changed", testFile, others) };
  }
  if (!changed.includes(testFile)) {
    return { ok: false, runs, noTestChange: true, reason: reject("no-test-change", testFile) };
  }

  const testPath = join(worktree, testFile);
  let added: { importsAdded?: string[]; outOfTaskCheckerFault?: string[]; outOfTaskWarnings?: string[]; pathsCorrected?: { before: string; after: string }[]; endingsCorrected?: { before: string; after: string }[]; importsCorrected?: { before: string; after: string }[]; rootRendersWrapped?: string[]; userEventsAwaited?: string[]; messagesDropped?: MatcherMessageChange[]; textWidened?: MatcherMessageChange[] } = {};
  // FR239 (1): the test as the model wrote it, before the content stage's corrections; its repairs stay handled by the typecheck gate.
  const written = existsSync(testPath) ? readFileSync(testPath, "utf8") : "";
  if (existsSync(testPath)) {
    // FR181 (1), (2): the test must use the task's code and check something that can change; no lint or unit run otherwise.
    const content = redContentCheck({ testFile, source: readFileSync(testPath, "utf8"), taskFiles: input.taskFiles, fileOwners: input.fileOwners, outOfTask: input.outOfTask, laterJobFiles: input.laterJobFiles, existingFiles: await committedCodeFiles(worktree, testFile), packageName: packageNameOf(worktree), exists: (p) => existsSync(join(worktree, p)) });
    if (content.importsAdded.length > 0 || content.pathsCorrected !== undefined || content.endingsCorrected !== undefined || content.importsCorrected !== undefined || content.rootRendersWrapped !== undefined || content.userEventsAwaited !== undefined || content.messagesDropped !== undefined || content.textWidened !== undefined) {
      writeFileSync(testPath, content.source);
      if (content.importsAdded.length > 0) added = { importsAdded: content.importsAdded };
      if (content.pathsCorrected !== undefined) added = { ...added, pathsCorrected: content.pathsCorrected };
      if (content.endingsCorrected !== undefined) added = { ...added, endingsCorrected: content.endingsCorrected };
      if (content.importsCorrected !== undefined) added = { ...added, importsCorrected: content.importsCorrected };
      if (content.rootRendersWrapped !== undefined) added = { ...added, rootRendersWrapped: content.rootRendersWrapped };
      if (content.userEventsAwaited !== undefined) added = { ...added, userEventsAwaited: content.userEventsAwaited };
      if (content.messagesDropped !== undefined) added = { ...added, messagesDropped: content.messagesDropped };
      if (content.textWidened !== undefined) added = { ...added, textWidened: content.textWidened };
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
      return { ok: false, runs, output, lintMode: named ? "file" : "project", ...added, reason: reject("lint-failed", testFile, command, r.code) };
    }
  }

  // FR239 (1): the typecheck gate. A type error of the test's own (after what the red check repairs or accepts itself) turns it down.
  const typecheckArgv = words(input.typecheckFile ?? "").map((w) => w.split("{file}").join(testFile));
  if (typecheckArgv.length > 0 && existsSync(testPath)) {
    const tc = await run(typecheckArgv, worktree, timeoutMs);
    const tcCommand = typecheckArgv.join(" ");
    if (tc.timedOut) {
      runs.push({ command: tcCommand, exit_status: 1, output: `The typecheck of ${testFile} did not finish within ${timeoutMs} ms and was stopped.\n${tc.output}` });
    } else if (tc.code !== 0 && tc.output.split("\n").some((l) => l.includes(testFile))) {
      const repairsOf = async (source: string) => redEditRepairs({ testFile, source, taskFiles: input.taskFiles ?? [], exists: (p) => existsSync(join(worktree, p)), existingFiles: await committedCodeFiles(worktree, testFile), packageName: packageNameOf(worktree), fileOwners: input.fileOwners, laterJobFiles: input.laterJobFiles, outOfTask: input.outOfTask });
      // Handled = the repairs on the test as written UNION those on the corrected test (a line either set handles does not count).
      const corrected = filterRedTypecheck(tc.output, await repairsOf(readFileSync(testPath, "utf8"))).remaining;
      const remaining = filterRedTypecheck(corrected.join("\n"), await repairsOf(written)).remaining
        .filter((l) => !missingTaskExport(l, testFile, input.taskFiles ?? []))
        // A checker that cannot judge the test (it cannot resolve the test runner itself) never turns it down for that.
        .filter((l) => !runnerUnresolved(l));
      if (remaining.length > 0) {
        const output = failureOutputForModel(remaining.join("\n"), [testFile]);
        runs.push({ command: tcCommand, exit_status: tc.code, output });
        return { ok: false, runs, output, ...added, reason: reject("typecheck-failed", testFile, tcCommand) };
      }
      runs.push({ command: tcCommand, exit_status: 0, output: "" });
    } else {
      runs.push({ command: tcCommand, exit_status: 0, output: "" });
    }
  }

  const argv = unitTestArgv(input.unitTestCommand, input.commands);
  const command = argv.join(" ");
  const allowed = argv.length === 0 ? ({ ok: true } as const) : checkCommandInWorktree(worktree, argv, input.commands, input.language);
  if (!allowed.ok) {
    runs.push({ command, exit_status: REFUSED_EXIT_STATUS, output: allowed.reason });
    return { ok: false, runs, ...added, reason: reject("unit-command-refused", allowed.reason) };
  }
  if (argv.length === 0) {
    runs.push({ command, exit_status: 127, output: "The unit test command is empty." });
    return { ok: false, runs, reason: reject("unit-command-empty"), ...added };
  }
  const r = await run(argv, worktree, timeoutMs);
  if (r.timedOut) {
    const output = `The unit tests did not finish within ${timeoutMs} ms and were stopped.\n${r.output}`;
    runs.push({ command, exit_status: 1, output: failureOutputForModel(output, [testFile]) });
    return { ok: false, runs, ...added, reason: reject("unit-run-timeout", command, timeoutMs) };
  }
  if (r.code === 0) {
    runs.push({ command, exit_status: 0, output: "" });
    return { ok: false, runs, ...added, passedAtOnce: true, reason: reject("passed-at-once") };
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
  // Row red-held: none of the rows above turned the test down; the caller locks it.
  return { ok: true, runs, reason: "", ...added };
}
