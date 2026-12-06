/**
 * FR222: the red stage's rules table. This is the one place a red-stage decision (accept, reject, repair, warn) and its plain
 * reason are made: each row says what the rule detects, its decision and its reason (the text, or the function that builds the
 * exact string the server sends or records). The red*.ts modules hold only the detectors (what is found); the red stage, the
 * plan replay and the corpus all decide through this module, so they judge a test the same way.
 *
 * To add a rule: write its detector in its own module (pure: what is found, no reason text), append a row to ROWS below with a
 * new stable id, its module, plain `detects`, its decision and its reason builder, and have the caller take the decision and
 * reason from the row (`reject(id, ...)`, `ruleReason(id, ...)`, `ruleFeedback(id, ...)`). Rows are listed in the order the
 * red stage applies them; redContentCheck below is that order for the content stage, then come the run-stage rows.
 *
 * Not rows (they are not red-stage decisions): the shape of a red check record (taskRedGreen.ts runs, redIsolation.ts
 * isolationCheckRecord, which records a run's output only when it failed), the job's state transitions around a decision
 * (resetting the worktree, removing the test file, the ladder, events' timestamps and the generic check_failed event) and the
 * red gate's own event lines in jobs.ts (its verdicts are the gate rows below).
 */

import { posix } from "path";
import { correctFileEndings, type EndingCorrection } from "./redEndings";
import { correctTaskFileImports, findTaskFileImportMismatch } from "./redTaskFileImport";
import { correctMissingImports, exportingFiles, importedNames, type ImportCorrection } from "./redMissingImport";
import { wrapRootRenders } from "./redRootRender";
import { awaitUserEvents } from "./redUserEvent";
import { unrenderedPropsComponent } from "./redUnrenderedProps";
import { addMissingBunTestImports } from "./redCrash";
import { findClimbingPaths, type PathCorrection, type UncorrectableClimb } from "./redPaths";
import { pathKey } from "./projectPath";
import { contradictsLockedTest, crashBeforeAssertion, missingUncreatableFile, outsideProjectRead } from "./redDispute";
import {
  alwaysThrowingTests,
  flaggedImportSpecifiers,
  hasNoChecks,
  onlyFixedValueChecks,
  outOfTaskCertainty,
  outOfTaskFaults,
  outOfTaskPaths,
  taskCodeFiles,
  testUsesTaskFiles,
} from "./redTestShape";

export type RedDecision = "accept" | "reject" | "repair" | "warn";

export interface RedRule {
  /** Stable name of the rule; never reused. */
  readonly id: string;
  /** The module whose detector finds what the rule is about (e.g. "redTestShape"). */
  readonly module: string;
  /** Plain text: what the rule detects. */
  readonly detects: string;
  readonly decision: RedDecision;
  /** The plain reason: the text itself, or the function that builds the exact string the server produces (a rejection's reason; a repair's event detail). */
  readonly reason: string | ((...args: never[]) => string);
  /** For a repair the model is told about: the function that builds that sentence. */
  readonly feedback?: (...args: never[]) => string;
}

// ---- reason builders (the exact strings the server produces) ----

/** FR174 (1): the plain red-stage rejection reason for a test file that crashed before any test ran. */
export function crashReason(testFile: string, errorLine: string): string {
  return `Red stage: ${testFile} crashed before any test ran (${errorLine}). Fix the test file so its tests run and fail on the missing code.`;
}

/** FR189 (4): the plain rejection reason for a red test whose only failures are reads of files outside the project. */
export function outsideEnoentReason(testFile: string, missing: readonly string[]): string {
  return `Red stage: every failure in ${testFile} is a read of a file outside the job's project folder (${missing.join(", ")}), so the test can never pass. Read files from the test's own folder inside the project instead.`;
}

/** FR214: the plain rejection reason for a red run in which some test reads a missing file outside the project. */
export function outsideReadsReason(testFile: string, reads: readonly { path: string; test: string | null }[]): string {
  const named = reads.map((read) => (read.test === null ? read.path : `${read.path} (test "${read.test}")`)).join("; ");
  return `Red stage: ${testFile} reads a file outside the job's project folder: ${named}. A read outside the project can never pass. Read files by a path from the project root (such as "package.json") or from import.meta.dir.`;
}

/** Event detail for red_test_imports_added. taskNumber is 1-based. */
export function importsAddedDetail(taskNumber: number, testFile: string, names: string[]): string {
  return `task ${taskNumber}: ${testFile}: added ${names.join(", ")} to its bun:test import`;
}

/** Event detail for red_test_paths_corrected (FR189 (3)). taskNumber is 1-based. */
export function pathsCorrectedDetail(taskNumber: number, testFile: string, corrections: readonly { before: string; after: string }[]): string {
  return `task ${taskNumber}: ${testFile}: ${corrections.map((c) => `${c.before} -> ${c.after}`).join("; ")} (the path climbed above the project)`;
}

/** The plain sentence the model is told when the server changed its test's paths (FR189 (3)). */
export function pathsCorrectedFeedback(testFile: string, corrections: readonly { before: string; after: string }[]): string {
  return `The server changed ${testFile}: ${corrections.map((c) => `${c.before} now reads ${c.after}`).join("; ")}, because '..' pointed outside the project.`;
}

/** FR189 (2): the plain rejection reason for a climbing path call that cannot be rewritten. */
export function climbingPathReason(testFile: string, climb: UncorrectableClimb): string {
  return `Red stage: ${testFile} builds the path ${climb.call}, which points outside the project (above the project's root folder), so it can never be found. Use ${climb.form} instead, and name only files that are in the project.`;
}

// FR223: the plain sentences of the red-test dispute. Rows below; decideDispute (after the table) applies the four fixed rules.

/** FR223: the sentence the red stage is told when it rewrites a locked test that was found wrong. */
export function disputeFeedback(testFile: string, rule: string, reason: string): string {
  return `The locked test ${testFile} was found wrong (${rule}): ${reason.replace(/\.$/, "")}. Write a new red test for the same scenario that avoids this.`;
}

/** FR223: two green attempts failed the same way against the locked test. taskNumber is 1-based. */
export function sameFailureReason(taskNumber: number, attemptA: number, attemptB: number, testFile: string, signature: string): string {
  return `task ${taskNumber}: green attempts ${attemptA} and ${attemptB} failed the same way against the locked test ${testFile}: ${signature}`;
}

/** FR223: what the dispute's decision did. */
const DISPUTE_WRONG = "wrong: the test is unlocked and a new red test is written for the same scenario";
const DISPUTE_UNDECIDED = "undecided: the test stays locked";

/** FR223: event detail for red_test_dispute_decided: the decider (a dispute rule id, or "none") and the outcome. taskNumber is 1-based. */
export function disputeDecidedDetail(taskNumber: number, testFile: string, decision: { rule: string; reason: string } | null): string {
  return decision === null
    ? `task ${taskNumber}: the dispute of the locked test ${testFile} was decided by none (${DISPUTE_UNDECIDED})`
    : `task ${taskNumber}: the dispute of the locked test ${testFile} was decided by ${decision.rule} (${DISPUTE_WRONG}): ${decision.reason}`;
}

/** FR223 (second part): the review model's decision on a dispute no fixed rule decided; "unreadable" when its reply could not be read. */
export type DisputeReviewOutcome = { verdict: "wrong" | "right"; reason: string } | "unreadable";

/** FR223 (second part): event detail for red_test_dispute_decided when the review model decided. taskNumber is 1-based. */
export function disputeReviewDecidedDetail(taskNumber: number, testFile: string, outcome: DisputeReviewOutcome): string {
  const head = `task ${taskNumber}: the dispute of the locked test ${testFile} was decided by review model`;
  if (outcome === "unreadable") return `${head} (unreadable verdict: the test stays locked)`;
  return outcome.verdict === "wrong" ? `${head} (${DISPUTE_WRONG}): ${outcome.reason}` : `${head} (right: the test stays locked): ${outcome.reason}`;
}

/** FR223 (second part): reads the review model's reply: JSON {"verdict": "wrong" | "right", "reason": non-empty string}; null when unreadable. */
export function parseDisputeVerdict(text: string): { verdict: "wrong" | "right"; reason: string } | null {
  let value: unknown;
  try {
    value = JSON.parse(text.trim());
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { verdict, reason } = value as { verdict?: unknown; reason?: unknown };
  if (verdict !== "wrong" && verdict !== "right") return null;
  if (typeof reason !== "string" || reason.trim() === "") return null;
  return { verdict, reason: reason.trim() };
}

/**
 * FR223: true when the job's events already hold a dispute of task `taskNumber` (1-based) against the locked test `testFile`. Matches the
 * dispute-same-failure row's detail, which starts `task N: green attempts ...against the locked test PATH: `.
 */
export function disputeOpenedFor(events: readonly { kind: string; detail?: string }[], taskNumber: number, testFile: string): boolean {
  return events.some((e) => e.kind === "red_test_dispute" && (e.detail ?? "").startsWith(`task ${taskNumber}: `) && (e.detail ?? "").includes(` against the locked test ${testFile}: `));
}

// FR191 (2): extensions of files a test reads rather than imports.
const NON_IMPORTABLE_EXTENSIONS = [".html", ".htm", ".css", ".scss", ".sass", ".less", ".json", ".md", ".txt", ".svg"];

/** FR181 (1): the red-stage rejection when the test does not use the task's code. `files` are the candidates. */
export function usesNoTaskFileReason(testFile: string, files: readonly string[]): string {
  const onlyNonImportable =
    files.length > 0 && files.every((f) => NON_IMPORTABLE_EXTENSIONS.includes(posix.extname(f).toLowerCase()));
  const instruction = onlyNonImportable
    ? `Read ${files.join(", ")} in the test file.`
    : "Import the code under test in the test file.";
  return `Red stage: ${testFile} does not use ${files.join(", ")}, so it cannot fail because that code is missing. ${instruction}`;
}

/** FR181 (2): the red-stage rejection when every check compares fixed values. */
export function fixedValuesReason(testFile: string): string {
  return `Red stage: every check in ${testFile} compares fixed values, so it can never pass. Check what the task's code does.`;
}

/** FR183 (3): the red-stage rejection when the test has no checks at all. */
export function noChecksReason(testFile: string): string {
  return `Red stage: ${testFile} has no checks, so it can never pass. Check what the task's code does with expect(...).`;
}

/** FR183 (4): the red-stage rejection when the test body always throws. `names` are the always-throwing tests. */
export function alwaysThrowsReason(testFile: string, names: readonly string[]): string {
  return `Red stage: ${testFile} always throws in ${names.map((n) => `"${n}"`).join(", ")}, so it can never pass. Check what the task's code does with expect(...).`;
}

/**
 * FR182 (2): the red-stage rejection for out-of-task paths. `owners` maps a path to the 1-based number
 * of the task that owns it; when any path has an owner, the owner task numbers are named.
 */
export function outOfTaskReason(
  testFile: string,
  paths: readonly string[],
  taskFiles: readonly string[],
  owners?: ReadonlyMap<string, number>,
): string {
  const test = pathKey(testFile);
  const files = taskFiles.filter((f) => pathKey(f) !== test);
  const nums = [...new Set(paths.map((p) => owners?.get(p) ?? owners?.get(pathKey(p))).filter((n): n is number => n !== undefined))];
  const owned = nums.length === 0 ? "" : ` (they belong to task ${nums.join(", task ")})`;
  return `Red stage: ${testFile} reads ${paths.join(", ")}, which this task may not create${owned}. Test only this task's files: ${files.join(", ")}.`;
}

/** FR197 (1), (5): the certain-only rejection: outOfTaskReason, naming the later jobs that own paths when there are any. */
function outOfTaskCertainReason(
  testFile: string,
  certain: readonly string[],
  taskFiles: readonly string[],
  owners: ReadonlyMap<string, number> | undefined,
  jobs: readonly number[],
): string {
  const reason = outOfTaskReason(testFile, certain, taskFiles, owners);
  if (jobs.length === 0) return reason;
  const tail = ". Test only this task's files: ";
  const at = reason.lastIndexOf(tail);
  const bracket = ` (they belong to job ${jobs.join(", job ")})`;
  return reason.slice(0, at) + bracket + reason.slice(at);
}

const endingFilesOf = (corrections: readonly EndingCorrection[]): string[] => [...new Set(corrections.map((c) => pathKey(c.after)))];

/** Event detail for red_test_paths_corrected when file endings were corrected (FR200 (1)). taskNumber is 1-based. */
export function endingsCorrectedDetail(taskNumber: number, testFile: string, corrections: readonly EndingCorrection[]): string {
  const files = endingFilesOf(corrections);
  return `task ${taskNumber}: ${testFile}: ${corrections.map((c) => `${c.before} -> ${c.after}`).join("; ")} (the file ending did not match the task file${files.length > 1 ? "s" : ""} ${files.join(", ")})`;
}

/** The plain sentence the model is told when the server changed a file ending in its test (FR200 (1)). */
export function endingsCorrectedFeedback(testFile: string, corrections: readonly EndingCorrection[]): string {
  const files = endingFilesOf(corrections);
  return `The server changed ${testFile}: ${corrections.map((c) => `${c.before} now reads ${c.after}`).join("; ")}, because the task's ${files.length > 1 ? "files are" : "file is"} ${files.join(", ")}.`;
}

/** FR200 (1): the plain rejection reason when a wrong file ending could stand for more than one task file. */
export function endingsAmbiguousReason(testFile: string, named: string, candidates: readonly string[]): string {
  return `Red stage: ${testFile} names ${named}, which is not a task file, and more than one task file could be meant (${candidates.join(" and ")}), so the server cannot tell which. Name the one task file you mean, with its exact file ending.`;
}

/** Event detail for red_test_paths_corrected when an import was corrected (FR211 (2), FR212 (1)). taskNumber is 1-based. */
export function importsCorrectedDetail(taskNumber: number, testFile: string, corrections: readonly ImportCorrection[]): string {
  return `task ${taskNumber}: ${testFile}: ${corrections.map((c) => `"${c.before}" -> "${c.after}"`).join("; ")}`;
}

/** The plain sentence the model is told when the server changed an import in its test (FR211 (2)). */
export function importsCorrectedFeedback(testFile: string, corrections: readonly ImportCorrection[]): string {
  return `The server changed ${testFile}: ${corrections.map((c) => `"${c.before}" now reads "${c.after}"`).join("; ")}, because the module it imported does not exist.`;
}

/**
 * FR211 (3): the reason for imports of modules that do not exist and that this task may not create: what is imported, then
 * (when the names are known and existing files export them) where they are exported, then the task's files.
 */
export function missingImportReason(input: {
  testFile: string;
  source: string;
  specifiers: readonly string[];
  taskFiles: readonly string[];
  existingFiles?: ReadonlyMap<string, string>;
}): string {
  const { testFile, source, specifiers, taskFiles, existingFiles } = input;
  const test = pathKey(testFile);
  const files = taskFiles.filter((f) => pathKey(f) !== test);
  const many = specifiers.length > 1;
  let reason = `Red stage: ${testFile} imports ${specifiers.join(", ")}, which ${many ? "do" : "does"} not exist and which this task may not create.`;
  for (const specifier of specifiers) {
    const names = existingFiles === undefined ? null : importedNames(source, specifier);
    const where = names === null || existingFiles === undefined ? [] : exportingFiles(testFile, names, existingFiles);
    if (names !== null && where.length > 0) reason += ` ${names.join(", ")} are exported by ${where.join(", ")}; import from there.`;
  }
  return `${reason} Test only this task's files: ${files.join(", ")}.`;
}

/** FR212 (2): the reason when the test uses no task file and an unresolved import could stand for the task's one code file (`file`); `right` is the import to write. */
export function taskFileImportReason(testFile: string, specifier: string, file: string, right: string, taskFiles: readonly string[]): string {
  return `Red stage: ${testFile} imports "${specifier}", which is not ${file}; import it as "${right}". ${usesNoTaskFileReason(testFile, taskCodeFiles(testFile, taskFiles))}`;
}

/** The fixed reason a test is turned down at red when a root render cannot be wrapped with certainty (FR207 (2)). */
export function rootRenderReason(testFile: string): string {
  return `Red stage: ${testFile}: \`root.render\` in React 18 is asynchronous; wrap it in \`act(() => ...)\` imported from \`react\`.`;
}

/** Event detail for red_test_paths_corrected when root renders were wrapped. taskNumber is 1-based. */
export function rootRendersWrappedDetail(taskNumber: number, testFile: string, wrapped: readonly string[]): string {
  return `task ${taskNumber}: ${testFile}: wrapped ${wrapped.length} root render(s) in act`;
}

/** The plain sentence the model is told when the server wrapped root renders in its test. */
export function rootRendersWrappedFeedback(): string {
  return "`root.render` in React 18 is asynchronous; it was wrapped in `act(() => ...)` imported from `react`";
}

/** The fixed reason a test is turned down at red when a user-event call cannot be awaited with certainty (FR253 (4)). */
export function userEventReason(testFile: string): string {
  return `Red stage: ${testFile}: a \`@testing-library/user-event\` call cannot be awaited with certainty; call it directly inside the \`test(...)\` or \`it(...)\` callback and \`await\` it.`;
}

/** Event detail for red_test_paths_corrected when user-event calls were awaited. taskNumber is 1-based. */
export function userEventsAwaitedDetail(taskNumber: number, testFile: string, awaited: readonly string[]): string {
  return `task ${taskNumber}: ${testFile}: awaited ${awaited.length} user-event call(s)`;
}

/** The plain sentence the model is told when the server awaited user-event calls in its test. */
export function userEventsAwaitedFeedback(): string {
  return "user-event calls return promises; they were awaited";
}

/** FR205 (2): the red-stage rejection when the test reads .props from `name`, which is never rendered. */
export function unrenderedPropsReason(testFile: string, name: string): string {
  return `Red stage: ${testFile}: the test reads .props from <${name} />, which is never rendered: an element only holds the props you passed it, so this check can never pass. Render it (for example with @testing-library/react's render) and look for what is on the page.`;
}

/**
 * FR239 (2): one matcher call whose message argument was dropped. `line`..`endLine` are the lines the call spans in the test
 * as the model wrote it (what the per-edit typecheck reports against); `correctedLine` is its first line in the corrected file
 * the model sees next. dropMatcherMessages alone sets all three to the lines of the source it was given.
 */
export interface MatcherMessageChange {
  line: number;
  endLine: number;
  correctedLine: number;
  before: string;
  after: string;
}

/** Event detail for red_test_paths_corrected when matcher message arguments were dropped (FR239 (2)). taskNumber is 1-based. */
export function matcherMessageDroppedDetail(taskNumber: number, testFile: string, changes: readonly MatcherMessageChange[]): string {
  return `task ${taskNumber}: ${testFile}: ${changes.map((c) => `line ${c.correctedLine}: ${c.before} -> ${c.after}`).join("; ")} (the message argument was kept as a comment at the end of the line)`;
}

/** The plain sentence the model is told when the server dropped message arguments from matcher calls in its test (FR239 (2)). */
export function matcherMessageDroppedFeedback(testFile: string, changes: readonly MatcherMessageChange[]): string {
  return `The server changed ${testFile}: ${changes.map((c) => `line ${c.correctedLine}: ${c.before} now reads ${c.after}`).join("; ")}, because bun:test matchers take no message argument and the extra argument does not typecheck. Each message is kept as a comment at the end of its line.`;
}

/** Event detail for red_test_paths_corrected when exact text checks on container elements were widened to "contains" (FR247 (1)). taskNumber is 1-based. */
export function containerTextWidenedDetail(taskNumber: number, testFile: string, changes: readonly MatcherMessageChange[]): string {
  return `task ${taskNumber}: ${testFile}: ${changes.map((c) => `line ${c.correctedLine}: ${c.before} -> ${c.after}`).join("; ")} (an exact whole-text check on a container element was widened to "contains")`;
}

/** The plain sentence the model is told when the server widened exact text checks on container elements in its test (FR247 (1)). */
export function containerTextWidenedFeedback(testFile: string, changes: readonly MatcherMessageChange[]): string {
  return `The server changed ${testFile}: ${changes.map((c) => `line ${c.correctedLine}: ${c.before} now reads ${c.after}`).join("; ")}, because the text of a list, row or other container also holds the text of what is inside it, so the check now asks that the text contains the value instead of equals it.`;
}

/**
 * FR213 (2): the line that says the red check handles what the typecheck of a test file reports. `onlyHandled` is true when
 * nothing else in that file's typecheck output remains; the lists are what the red check handles (names it adds to the
 * bun:test import, globals bun test supplies, specifier rewrites, task code files the green stage writes).
 */
export function typecheckHandledLine(
  testFile: string,
  onlyHandled: boolean,
  handled: {
    addedNames: readonly string[];
    supplied: readonly string[];
    rewrites: readonly { before: string; after: string }[];
    kept: readonly { specifier: string; file: string }[];
    /** FR239 (2): matcher calls whose message argument the red check drops. */
    messages?: readonly MatcherMessageChange[];
  },
): string {
  const clauses = [
    ...(handled.addedNames.length > 0 ? [`the server adds ${handled.addedNames.join(", ")} to the bun:test import`] : []),
    ...(handled.supplied.length > 0 ? [`bun test supplies ${handled.supplied.join(", ")} when it runs the test`] : []),
    ...handled.rewrites.map((w) => `the server rewrites "${w.before}" to "${w.after}"`),
    ...handled.kept.map((k) => `"${k.specifier}" is ${k.file}, the code the green stage writes, so keep the import`),
    ...(handled.messages ?? []).map((m) => `the server drops the message argument on line ${m.line} (${m.before} becomes ${m.after}) and keeps it as a comment`),
  ];
  const lead = onlyHandled ? `The typecheck check of ${testFile} found only what the red check handles` : "The red check also handles";
  return `${lead}: ${clauses.join("; ")}.`;
}

// ---- red gate reason builders (redGate, redGateTypescript, redGatePython): the exact detail strings of each GateFailure ----

/** The reason sent to the model when an existing scenario using a replaced library step does not pass (FR84). `how` is e.g. `failed: <message>`. */
export function existingScenarioDetail(scenario: string, file: string, step: string, how: string): string {
  return `Existing scenario "${scenario}" (${file}) uses the replaced library step and must still pass, but step "${step}" ${how}. Fix the replacement so the project's existing behaviour still passes.`;
}

/** The reason sent to the model when a keeps_working scenario does not pass (M51n). `how` is e.g. `failed: <message>`. */
export function keepsWorkingDetail(scenario: string, step: string, how: string): string {
  return `Scenario "${scenario}" is labelled keeps_working, so it must pass now, but step "${step}" ${how}. Fix the step definitions so this existing behaviour passes.`;
}

function gateTimeoutDetail(stage: string, timeoutMs: number): string {
  return `The ${stage} did not finish within ${timeoutMs} ms and was stopped.`;
}

function gateTypecheckDetail(code: number, truncatedOutput: string): string {
  return `The typecheck failed (exit ${code}).\n${truncatedOutput}`;
}

function gateStepFileUnreadableDetail(file: string, why: string): string {
  return `Cannot read the step file ${file}: ${why}`;
}

function gatePythonLintDetail(code: number, truncatedOutput: string): string {
  return `The Python lint could not read the step file (exit ${code}).\n${truncatedOutput}`;
}

function gateNoAssertionDetail(step: string, file: string): string {
  return `The Then step "${step}" in ${file} has no assertion.`;
}

function gateStepsNotLoadedDetail(code: number, truncatedOutput: string): string {
  return `The step files could not be loaded (exit ${code}).\n${truncatedOutput}`;
}

function gateScenariosNotRunDetail(code: number, truncatedOutput: string): string {
  return `The scenarios did not run (exit ${code}).\n${truncatedOutput}`;
}

/** `status` is the lower-case runner status of the step (undefined, pending, ambiguous). */
function gateStepStatusDetail(step: string, status: string): string {
  return `Step "${step}" is ${status}.`;
}

function gateStepUndefinedOrPendingDetail(step: string): string {
  return `Step "${step}" is undefined or pending.`;
}

function gateStepPendingErrorDetail(step: string): string {
  return `Step "${step}" is pending (NotImplementedError).`;
}

function gatePassedDetail(scenario: string): string {
  return `Scenario "${scenario}" passed. It must fail first.`;
}

function gateGivenWhenEndedDetail(step: string, status: string): string {
  return `Step "${step}" ended ${status}.`;
}

function gateGivenWhenFailedDetail(step: string, message: string): string {
  return `Step "${step}" failed before any Then step: ${message}`;
}

function gateGivenWhenEndedBeforeThenDetail(step: string, status: string, error: string): string {
  return `Step "${step}" ended ${status} before any Then step could fail: ${error}`;
}

function gateThenNotAssertionDetail(step: string, message: string): string {
  return `Then step "${step}" failed with an error that is not an assertion failure: ${message}`;
}

// ---- the task red stage's file, run and lifecycle decisions (checkRedStage in taskRedGreen.ts, the red stage in jobs.ts) ----

/** FR118: the plain rejection when files other than the test file changed in the red stage. */
export function otherFilesChangedReason(testFile: string, others: readonly string[]): string {
  return `Red stage: only the test file ${testFile} may change, but ${others.join(", ")} also changed. Those changes were undone. Write only the test in ${testFile}.`;
}

/** FR208 (1): the plain rejection when the test file is unchanged or missing. */
export function noTestChangeReason(testFile: string): string {
  return `Red stage: there was no test change; ${testFile} is the same as before. Write or extend the test in ${testFile} so it fails until the task's code exists.`;
}

/** FR118: the plain rejection when the lint of the test file failed. */
export function lintFailedReason(testFile: string, command: string, code: number): string {
  return `Red stage: the lint of ${testFile} failed (${command}, exit ${code}). Fix the lint errors in the test file.`;
}

/** FR239 (1): the plain rejection when the typecheck of the test file reported errors the red check does not handle itself. */
export function typecheckFailedReason(testFile: string, command: string): string {
  return `Red stage: the typecheck of ${testFile} failed (${command}). Fix the type errors in the test file ${testFile}.`;
}

/** FR118: the plain rejection when the unit test command was refused. `refusal` is the refusal's own reason. */
export function unitCommandRefusedReason(refusal: string): string {
  return `Red stage: the unit test command could not run. ${refusal}`;
}

/** FR118: the plain rejection when the unit tests did not finish in time. */
export function unitTimeoutReason(command: string, timeoutMs: number): string {
  return `Red stage: the unit tests (${command}) did not finish within ${timeoutMs} ms, so the test could not be shown to fail.`;
}

/** FR118: the plain rejection when the job's project cannot be found, so the red stage cannot be checked. */
export function projectMissingReason(project: string): string {
  return `Project "${project}" can no longer be found, so the red stage cannot be checked.`;
}

/** FR208 (2): event detail for red_no_test_change (the first no-test-change finish bounced inside the attempt). taskNumber is 1-based. */
export function noTestChangeBounceDetail(taskNumber: number, testFile: string): string {
  return `task ${taskNumber}: ${testFile} was not written; the worker was told and goes on`;
}

/** FR208 (2): what the worker is told after a bounced no-test-change finish. `editForm` is the test file's edit-form note. */
export function noTestChangeBounceFeedback(reason: string, testFile: string, editForm: string): string {
  return `${reason}\n${testFile} has not been written yet. Send an edit action for ${testFile} with a failing test, then send finish.\nEdit form: ${editForm}`;
}

/** M63zza / FR147: what the worker is told when its unit run fails in the red stage (appended to the run's own text). */
export function redUnitFailureFeedback(): string {
  return `This is the red stage: the test failing now is what is wanted. Send {"action":"finish","summary"} to have the red stage checked and move on to the green stage, where you write the code.`;
}

/** FR118: the red stage's stage detail (and, after "task N: ", its red_passed event detail) when red held. */
export function redHeldDetail(testFile: string): string {
  return `${testFile} fails as expected`;
}

/** FR118: the first sentence the worker is told when red held and the test is locked. */
export function redHeldFeedback(testFile: string): string {
  return `The red stage passed: ${testFile} fails because the code is not written yet. It is now protected.`;
}

/** FR205 (1): event detail for task_already_done. taskNumber is 1-based. */
export function alreadyDoneDetail(taskNumber: number): string {
  return `task ${taskNumber}: its checks already pass after an earlier task's commit; nothing to build; the new test is kept`;
}

/** FR233 (1): event detail for red_partly_done. taskNumber is 1-based; scenarios are the task's frozen scenarios still failing. */
export function partlyDoneDetail(taskNumber: number, testFile: string, scenarios: readonly string[]): string {
  return `task ${taskNumber}: ${testFile} passes already after an earlier task's commit, and only this task's scenarios ${scenarios.map((n) => `"${n}"`).join(", ")} still fail; the test is kept and protected, and the task goes to green on those scenarios`;
}

/** FR233 (1): the first sentence the worker is told when a partly-done red is held; the failing scenario output follows it. */
export function partlyDoneFeedback(testFile: string, scenarios: readonly string[]): string {
  return `The red stage passed: ${testFile} passes already because an earlier task wrote part of this task's code. It is now protected. What is still missing: the task's scenarios ${scenarios.map((n) => `"${n}"`).join(", ")} fail. Make them pass. Their failure:`;
}

/**
 * FR233 (2): the first failing line of a failed task check run's output (as runTaskChecks returns it, headed by
 * "The <check> check failed (...)."; the header line itself is skipped), trimmed: the first line marked failed (✖, ✗ or ×);
 * else, for the scenarios check, the first scenario step line (it starts with Given, When, Then, And or But: the runner lists
 * the failing step); else the first line saying error or fail; else the first non-empty line. Pure.
 */
export function firstFailingLine(output: string, check?: string): string {
  const lines = output.split("\n").slice(1).map((l) => l.trim()).filter((l) => l !== "");
  return (
    lines.find((l) => /[✖✗×]/.test(l)) ??
    (check === "scenarios" ? lines.find((l) => /^(Given|When|Then|And|But)\s/.test(l)) : undefined) ??
    lines.find((l) => /error|fail/i.test(l)) ??
    lines[0] ??
    output.split("\n")[0].trim()
  );
}

/** FR233 (2): the one line added to a passed-at-once turn-down after the already-done check ran and failed. */
export function alreadyDoneCheckFailedLine(output: string, check?: string): string {
  return `The task's checks were run because an earlier task already wrote one of its files; the first failing line: ${firstFailingLine(output, check)}`;
}

/** FR251 (2): the one line added to a passed-at-once turn-down when the already-done checks passed but the file guard refused the change. */
export function alreadyDoneGuardRefusedLine(output: string): string {
  return `The task's checks were run because an earlier task already wrote one of its files and they all passed, but the file guard refused the change: ${output.trim().split("\n").map((l) => l.trim()).filter(Boolean).join(" ")}`;
}

/** FR205 (1): the red stage's stage detail when the task turned out already done. */
export function alreadyDoneStageDetail(testFile: string): string {
  return `${testFile} passes already; nothing to build`;
}

/** FR185 (3): event detail for out_of_task_checker_fault. taskNumber is 1-based. */
export function outOfTaskCheckerFaultDetail(taskNumber: number, files: readonly string[]): string {
  return `task ${taskNumber}: the out-of-task check flagged the task's own files ${files.join(", ")}; dropped`;
}

/** FR197 (2): event detail for red_out_of_task_warning. taskNumber is 1-based. */
export function outOfTaskWarningDetail(taskNumber: number, testFile: string, paths: readonly string[]): string {
  return `task ${taskNumber}: ${testFile} reads ${paths.join(", ")}, which no task owns; let through`;
}

/** FR200 (2): event detail for red_test_scenarios_clash. taskNumber is 1-based. */
export function scenariosClashDetail(taskNumber: number, testFile: string): string {
  return `task ${taskNumber}: ${testFile} and the approved scenarios ask for different things; the test goes back to red`;
}

/** FR200 (2): what the worker is told when its test went back to red for clashing with the frozen scenarios. */
export function scenariosClashFeedback(testFile: string, unit: string, scenarios: string, editForm: string): string {
  return `${testFile} and the approved scenarios ask for different things, so ${testFile} was removed and this is the red stage again.\nThe unit check: ${unit}\nThe scenarios check: ${scenarios}\nThe test must agree with the frozen scenarios: the approved scenarios are fixed and cannot change. Write a new failing test in ${testFile} that agrees with them. When your test fails because the code is missing, send finish.\nEdit form: ${editForm}`;
}

const quotedNames = (names: readonly string[]): string => names.map((n) => `"${n}"`).join(", ");

/** FR201 (2): event detail for red_test_isolation_clash. taskNumber is 1-based; `names` pass alone. */
export function isolationClashDetail(taskNumber: number, testFile: string, names: readonly string[]): string {
  return `task ${taskNumber}: ${testFile}: ${quotedNames(names)} passes alone but fails after the other tests; the test goes back to red`;
}

/** FR201 (2): what the worker is told when its test went back to red for sharing state between tests. */
export function isolationClashFeedback(testFile: string, names: readonly string[], unit: string, editForm: string): string {
  return `${testFile} has tests that share state, so ${testFile} was removed and this is the red stage again.\n${quotedNames(names)} passes alone but fails after the other tests in the file.\nThe unit check:\n${unit}\nThe tests share state (for example a list of calls that is never cleared). Reset shared mocks and recorded calls in beforeEach so every test starts clean. Write a new failing test in ${testFile}. When your test fails because the code is missing, send finish.\nEdit form: ${editForm}`;
}

/** FR201 (3) / FR205 (3): event detail for red_test_send_back. taskNumber is 1-based. */
export function redSendBackDetail(taskNumber: number, testFile: string): string {
  return `task ${taskNumber}: ${testFile} could not be passed and the worker asked to change it; the test goes back to red`;
}

/** FR201 (3) / FR205 (3): the ladder failure reason the next red attempt is given. `unit` is the last unit failure (first 20 lines). */
export function redSendBackFeedback(testFile: string, unit: string): string {
  return `${testFile} could not be passed and the worker asked to change it, so ${testFile} was removed and this is the red stage again.\nThe last unit failure:\n${unit}\nIf this task's goal overturns an assertion of an earlier task, the new test may change that earlier assertion; the frozen scenarios stay as they are. Write a new failing test in ${testFile}.`;
}

/** FR239 (3): event detail for red_test_send_back when the locked test has type errors of its own. taskNumber is 1-based. */
export function lockedTypecheckDetail(taskNumber: number, testFile: string): string {
  return `task ${taskNumber}: the locked test ${testFile} has type errors of its own, which the code cannot fix; the test goes back to red`;
}

/** FR239 (3): what the worker is told when the locked test has type errors of its own. `typecheck` is the failing typecheck output (first 20 lines). */
export function lockedTypecheckFeedback(testFile: string, typecheck: string): string {
  return `${testFile} has type errors of its own that no code change can fix, so ${testFile} was removed and this is the red stage again.\nThe typecheck output:\n${typecheck}\nWrite a new failing test in ${testFile} with no type errors. When your test fails because the code is missing, send finish.`;
}

/** FR249 (4): event detail for red_test_send_back when the red test's test id is not the one the approved scenarios name. taskNumber is 1-based. */
export function redTestIdDetail(taskNumber: number, testFile: string, scenarioId: string): string {
  return `task ${taskNumber}: ${testFile} uses a test id that is not the approved scenarios' test id ${scenarioId}; the test goes back to red`;
}

/** FR249 (4): what the worker is told when its red test uses a test id that is not the scenarios' one. */
export function redTestIdFeedback(testFile: string, scenarioId: string, used: string): string {
  return `The approved checks name the test id ${scenarioId}; your test uses ${used}. Use ${scenarioId}. ${testFile} was removed and this is the red stage again; write a new failing test in ${testFile} with that test id.`;
}

// ---- the table ----

const ROWS = {
  // File checks (checkRedStage, before the content stage).
  "project-missing": {
    module: "taskRedGreen",
    detects: "The job's project can no longer be found, so there are no commands to check the red stage with.",
    decision: "reject",
    reason: projectMissingReason,
  },
  "other-files-changed": {
    module: "taskRedGreen",
    detects: "Files other than the test file (and the server's own set-up files) changed in the red stage (FR118, FR184 (3)).",
    decision: "reject",
    reason: otherFilesChangedReason,
  },
  "no-test-change": {
    module: "taskRedGreen",
    detects: "The test file is unchanged or missing (FR208 (1)).",
    decision: "reject",
    reason: noTestChangeReason,
  },
  "no-test-change-bounce": {
    module: "taskRedGreen",
    detects: "The first no-test-change finish of an attempt: sent back inside the attempt, with no ladder step, stage or check entry (FR208 (2)).",
    decision: "reject",
    reason: noTestChangeBounceDetail,
    feedback: noTestChangeBounceFeedback,
  },
  // Content stage (redContentCheck), in the order it applies them.
  "bun-test-imports-added": {
    module: "redCrash",
    detects: "A JS/TS test calls bun:test names (describe, it, test, expect, ...) it does not import, or imports them from 'expect', 'vitest' or '@jest/globals' (FR174 (2), FR181 (3), FR218 (1)).",
    decision: "repair",
    reason: importsAddedDetail,
  },
  "climbing-path-corrected": {
    module: "redPaths",
    detects: "A path built from the test's own folder climbs above the project root, and the file it names is a task file or exists (FR189 (1), FR204).",
    decision: "repair",
    reason: pathsCorrectedDetail,
    feedback: pathsCorrectedFeedback,
  },
  "climbing-path-outside": {
    module: "redPaths",
    detects: "A path built from the test's own folder climbs above the project root and names no task file and no existing file (FR189 (2)).",
    decision: "reject",
    reason: climbingPathReason,
  },
  "file-endings-corrected": {
    module: "redEndings",
    detects: "A path in a string literal names a task file with the wrong JavaScript/TypeScript file ending, and exactly one task file in that folder has that base name (FR200 (1)).",
    decision: "repair",
    reason: endingsCorrectedDetail,
    feedback: endingsCorrectedFeedback,
  },
  "file-endings-ambiguous": {
    module: "redEndings",
    detects: "A path with the wrong JavaScript/TypeScript file ending could stand for more than one task file (FR200 (1)).",
    decision: "reject",
    reason: endingsAmbiguousReason,
  },
  "task-file-import-corrected": {
    module: "redTaskFileImport",
    detects: "An import of the task's own new code file by a wrong path (or as the package root) names exactly one task code file (FR212 (1)); reported with the missing-import corrections.",
    decision: "repair",
    reason: importsCorrectedDetail,
    feedback: importsCorrectedFeedback,
  },
  "missing-import-corrected": {
    module: "redMissingImport",
    detects: "A relative import of a missing module names exports that exactly one existing project file has (FR211 (2)).",
    decision: "repair",
    reason: importsCorrectedDetail,
    feedback: importsCorrectedFeedback,
  },
  "root-render-wrapped": {
    module: "redRootRender",
    detects: "A bare React 18 root render (root.render(...), createRoot(div).render(...)) is not inside act (FR207 (2)).",
    decision: "repair",
    reason: rootRendersWrappedDetail,
    feedback: rootRendersWrappedFeedback,
  },
  "user-event-awaited": {
    module: "redContent",
    detects: "A floating @testing-library/user-event call (user.click(...), userEvent.type(...), ...) is not awaited; it is awaited and its test() / it() callback made async (FR253 (1)).",
    decision: "repair",
    reason: userEventsAwaitedDetail,
    feedback: userEventsAwaitedFeedback,
  },
  "matcher-message-dropped": {
    module: "redRules",
    detects: "A one-argument bun:test matcher (toBe, toEqual, toStrictEqual, toContain, toMatch, toHaveLength, toBeGreaterThan, toBeLessThan, toBeGreaterThanOrEqual, toBeLessThanOrEqual, toBeInstanceOf) has a plain string literal as a second argument; the argument is dropped and kept as a trailing comment (FR239 (2)).",
    decision: "repair",
    reason: matcherMessageDroppedDetail,
    feedback: matcherMessageDroppedFeedback,
  },
  "container-text-widened": {
    module: "redRules",
    detects: "An exact whole-text check (expect(x.textContent).toBe / toEqual with a string literal) on a name bound by querySelector / querySelectorAll to a container tag (li, ul, ol, div, tr, section, form, main, article) is widened to toContain (FR247 (1)).",
    decision: "repair",
    reason: containerTextWidenedDetail,
    feedback: containerTextWidenedFeedback,
  },
  "root-render-uncertain": {
    module: "redRootRender",
    detects: "A bare React 18 root render cannot be wrapped in act with certainty (FR207 (2)).",
    decision: "reject",
    reason: rootRenderReason,
  },
  "user-event-uncertain": {
    module: "redContent",
    detects: "A floating @testing-library/user-event call cannot be awaited with certainty (inside a nested non-async function, or no enclosing test() / it() callback) (FR253 (4)).",
    decision: "reject",
    reason: userEventReason,
  },
  "task-file-import-named": {
    module: "redTaskFileImport",
    detects: "The test uses no task file, and its first unresolved relative or package-name import could stand for the task's one importable code file (FR212 (2)).",
    decision: "reject",
    reason: taskFileImportReason,
  },
  "uses-no-task-file": {
    module: "redTestShape",
    detects: "The test does not use any of the task's code files (FR181 (1), FR191); checked after redTaskFileImport's named-import reason.",
    decision: "reject",
    reason: usesNoTaskFileReason,
  },
  "fixed-values-only": {
    module: "redTestShape",
    detects: "Every expect(...) in the test compares a fixed value (FR181 (2)).",
    decision: "reject",
    reason: fixedValuesReason,
  },
  "always-throws": {
    module: "redTestShape",
    detects: "A test body throws at its own top level, so it always throws (FR183 (2)).",
    decision: "reject",
    reason: alwaysThrowsReason,
  },
  "no-checks": {
    module: "redTestShape",
    detects: "The test has no expect, assert, expectTypeOf or matcher call and no conditional throw (FR183 (1)).",
    decision: "reject",
    reason: noChecksReason,
  },
  "unrendered-props": {
    module: "redUnrenderedProps",
    detects: "The test reads .props from an element of an imported capitalised component that it never renders (FR205 (2)).",
    decision: "reject",
    reason: unrenderedPropsReason,
  },
  "out-of-task-checker-fault": {
    module: "redTestShape",
    detects: "The out-of-task check flagged one of the task's own files (FR185 (3), FR195 (2)).",
    decision: "accept",
    reason: outOfTaskCheckerFaultDetail,
  },
  "out-of-task-uncertain": {
    module: "redTestShape",
    detects: "Under outOfTask \"certain_only\", the test reads a missing project file that does not climb out, is not owned by another task and is not in a later job (FR197 (2)).",
    decision: "warn",
    reason: outOfTaskWarningDetail,
  },
  "out-of-task-certain": {
    module: "redTestShape",
    detects: "Under outOfTask \"certain_only\", the test reads a missing project file that climbs out, is owned by another task or belongs to a later job (FR197 (1), (5)).",
    decision: "reject",
    reason: outOfTaskCertainReason,
  },
  "missing-import-no-owner": {
    module: "redContent",
    detects: "Under outOfTask \"certain_only\" with no certain out-of-task path, the test imports a missing relative module that no task and no later job owns (FR211 (3)).",
    decision: "reject",
    reason: missingImportReason,
  },
  "out-of-task-read": {
    module: "redTestShape",
    detects: "The test reads project files this task may not create and that do not exist (FR182 (1), (2)).",
    decision: "reject",
    reason: outOfTaskReason,
  },
  // Edit-time check (redEditCheck) and isolation (redIsolation): worked out in memory or recorded, not turned down.
  "edit-typecheck-handled": {
    module: "redEditCheck",
    detects: "A typecheck error in a red test file that the red check itself repairs or that bun test supplies: names added to the bun:test import, bun:test globals, rewritten specifiers, task code files the green stage writes (FR213 (1), (2)).",
    decision: "accept",
    reason: typecheckHandledLine,
  },
  // Run stage (checkRedStage): lint, the unit run, then the rules for a unit run that failed.
  "lint-failed": {
    module: "taskRedGreen",
    detects: "The lint of the test file failed or timed out (with {file}: any failure; without: a failure on a line naming the file).",
    decision: "reject",
    reason: lintFailedReason,
  },
  "typecheck-failed": {
    module: "taskRedGreen",
    detects: "The one-file typecheck of the test file reported a type error on a line naming the file that the red check does not handle itself (FR239 (1)); a timeout or a checker that names no line of the file never turns the test down.",
    decision: "reject",
    reason: typecheckFailedReason,
  },
  "unit-command-refused": {
    module: "taskRedGreen",
    detects: "The unit test command is not allowed in the worktree.",
    decision: "reject",
    reason: unitCommandRefusedReason,
  },
  "unit-command-empty": {
    module: "taskRedGreen",
    detects: "The unit test command is empty.",
    decision: "reject",
    reason: (): string => "Red stage: the unit test command is empty, so the test could not be shown to fail.",
  },
  "unit-run-timeout": {
    module: "taskRedGreen",
    detects: "The unit tests did not finish within the time limit and were stopped.",
    decision: "reject",
    reason: unitTimeoutReason,
  },
  "passed-at-once": {
    module: "taskRedGreen",
    detects: "The unit tests passed before any code was written (FR205 (1)).",
    decision: "reject",
    reason: (): string => "Red stage: the new test passed before any code was written, so it does not test the change. Write a test that fails until the task's code exists.",
  },
  "crash-before-tests": {
    module: "redCrash",
    detects: "The test file crashed while loading, before any test ran (FR174 (1)).",
    decision: "reject",
    reason: crashReason,
  },
  "broken-runner-name": {
    module: "redCrash",
    detects: "Every error in the failing run is a bun:test name the runner does not provide (FR181 (4)).",
    decision: "reject",
    reason: crashReason,
  },
  "outside-read": {
    module: "redCrash",
    detects: "A failing test reads a missing file outside the job's project folder (FR214).",
    decision: "reject",
    reason: outsideReadsReason,
  },
  "red-held": {
    module: "redLock",
    detects: "The test file changed alone, lints, and its unit tests fail for none of the reasons above: red held and the test is locked (FR118).",
    decision: "accept",
    reason: redHeldDetail,
    feedback: redHeldFeedback,
  },
  // The red stage in jobs.ts: while the worker writes the test, and after red held.
  "red-unit-failure-wanted": {
    module: "jobs",
    detects: "In the red stage, a worker command or check that runs the task's unit test command fails (M63zza, FR147).",
    decision: "accept",
    reason: "A failing unit run is what red wants: the turn is not an error, and the worker is told to finish.",
    feedback: redUnitFailureFeedback,
  },
  "already-done": {
    module: "jobs",
    detects: "The red test passed at once, an earlier task of the job lists one of this task's files, the task's checks pass and the guard commits (FR205 (1)).",
    decision: "accept",
    reason: alreadyDoneDetail,
  },
  "red-partly-done": {
    module: "jobs",
    detects: "The red test passed at once, an earlier task of the job lists or committed one of this task's files, and the task's checks fail only at the scenarios check, every failing scenario being one of this task's frozen scenarios: red held, the test is locked and the task goes to green on those scenarios (FR233 (1)).",
    decision: "accept",
    reason: partlyDoneDetail,
    feedback: partlyDoneFeedback,
  },
  "scenarios-clash": {
    module: "jobs",
    detects: "After a failed green check, the locked red test and the frozen scenarios cannot both pass: each failed while the other passed (FR200 (2)).",
    decision: "reject",
    reason: scenariosClashDetail,
    feedback: scenariosClashFeedback,
  },
  "isolation-clash": {
    module: "redIsolation",
    detects: "After a failed green unit check under a locked bun test red test, a failing test that had another result before it passes when run alone: the file leaks state (FR201 (1), (2)).",
    decision: "reject",
    reason: isolationClashDetail,
    feedback: isolationClashFeedback,
  },
  "refused-edit-send-back": {
    module: "jobs",
    detects: "In the green stage the worker's edit of the locked test was refused, the test has not gone back to red and has no scenarios clash, and the attempt is the third or ended in the loop guard (FR201 (3)).",
    decision: "reject",
    reason: redSendBackDetail,
    feedback: redSendBackFeedback,
  },
  "forced-red-send-back": {
    module: "jobs",
    detects: "The task's accepted red test followed a passed-at-once turn-down, has not gone back to red, and is the only failing file of a failed unit check, before the split or the question (FR205 (3)).",
    decision: "reject",
    reason: redSendBackDetail,
    feedback: redSendBackFeedback,
  },
  "locked-typecheck-send-back": {
    module: "jobs",
    detects: "In the green stage a finish failed only the typecheck check and every line of its output that names a file names only the locked red test, once per task (FR239 (3)).",
    decision: "reject",
    reason: lockedTypecheckDetail,
    feedback: lockedTypecheckFeedback,
  },
  "red-test-id-send-back": {
    module: "jobs",
    detects: "The red test hard-codes a data-testid value or template that is not one the approved scenarios name but shares its first dash-separated word with one, once per task (FR249 (4)).",
    decision: "reject",
    reason: redTestIdDetail,
    feedback: redTestIdFeedback,
  },
  // Red gate (redGate, redGateTypescript, redGatePython): the verdict on a scenario run; the kind of each GateFailure stays with the detector.
  "gate-timeout": {
    module: "redGate",
    detects: "A gate stage (typecheck, dry run, scenario run) did not finish within the time limit and was stopped.",
    decision: "reject",
    reason: gateTimeoutDetail,
  },
  "gate-typecheck-failed": {
    module: "redGate",
    detects: "The typecheck of the project (tsc / pyright) exits non-zero.",
    decision: "reject",
    reason: gateTypecheckDetail,
  },
  "gate-step-file-unreadable": {
    module: "redGate",
    detects: "A new step file cannot be read for the assertion lint.",
    decision: "reject",
    reason: gateStepFileUnreadableDetail,
  },
  "gate-python-lint-failed": {
    module: "redGatePython",
    detects: "The Python assertion lint script exits non-zero (it cannot read the step file).",
    decision: "reject",
    reason: gatePythonLintDetail,
  },
  "gate-no-assertion": {
    module: "redGate",
    detects: "A Then step definition in a new step file has no assertion (lint).",
    decision: "reject",
    reason: gateNoAssertionDetail,
  },
  "gate-steps-not-loaded": {
    module: "redGate",
    detects: "The strict dry run produced no scenarios: the step files fail to load.",
    decision: "reject",
    reason: gateStepsNotLoadedDetail,
  },
  "gate-steps-ambiguous": {
    module: "redGatePython",
    detects: "Behave raised AmbiguousStep while loading the step files (Python dry run).",
    decision: "reject",
    reason: gateStepsNotLoadedDetail,
  },
  "gate-scenarios-not-run": {
    module: "redGate",
    detects: "The real run produced no scenarios.",
    decision: "reject",
    reason: gateScenariosNotRunDetail,
  },
  "gate-existing-not-judged": {
    module: "redGate",
    detects: "A pre-existing scenario that uses none of the replaced library steps is not judged (FR84).",
    decision: "accept",
    reason: "Only existing scenarios that use a replaced library step must still pass; the others are left out of the verdict.",
  },
  "gate-existing-scenario-failed": {
    module: "redGate",
    detects: "A pre-existing scenario that uses a replaced library step is undefined, pending or no longer passes (FR84).",
    decision: "reject",
    reason: existingScenarioDetail,
  },
  "gate-dry-run-step": {
    module: "redGateTypescript",
    detects: "The strict dry run reports a new scenario's step as undefined, pending or ambiguous (cucumber-js).",
    decision: "reject",
    reason: gateStepStatusDetail,
  },
  "gate-dry-run-step-python": {
    module: "redGatePython",
    detects: "The strict dry run reports a new scenario's step with no result, undefined or pending (behave).",
    decision: "reject",
    reason: gateStepUndefinedOrPendingDetail,
  },
  "gate-keeps-working-failed": {
    module: "redGate",
    detects: "A scenario tagged keeps_working does not pass (M51n).",
    decision: "reject",
    reason: keepsWorkingDetail,
  },
  "gate-passed": {
    module: "redGate",
    detects: "A new scenario passed: it must fail first.",
    decision: "reject",
    reason: gatePassedDetail,
  },
  "gate-step-not-run": {
    module: "redGateTypescript",
    detects: "A new scenario's first non-passing step is undefined, pending or ambiguous (cucumber-js).",
    decision: "reject",
    reason: gateStepStatusDetail,
  },
  "gate-step-undefined-python": {
    module: "redGatePython",
    detects: "A new scenario's first non-passing step is undefined (behave).",
    decision: "reject",
    reason: (step: string): string => `Step "${step}" is undefined.`,
  },
  "gate-step-pending-python": {
    module: "redGatePython",
    detects: "A new scenario's first non-passing step is pending or raises NotImplementedError (behave).",
    decision: "reject",
    reason: gateStepPendingErrorDetail,
  },
  "gate-given-when-ended": {
    module: "redGateTypescript",
    detects: "A new scenario's first non-passing step neither passed nor failed (skipped or the like, cucumber-js).",
    decision: "reject",
    reason: gateGivenWhenEndedDetail,
  },
  "gate-given-when-failed": {
    module: "redGateTypescript",
    detects: "A new scenario's first failing step is a Given or When (cucumber-js).",
    decision: "reject",
    reason: gateGivenWhenFailedDetail,
  },
  "gate-given-when-failed-python": {
    module: "redGatePython",
    detects: "A new scenario's first non-passing step is a Given or When that ended in a failure or error (behave).",
    decision: "reject",
    reason: gateGivenWhenEndedBeforeThenDetail,
  },
  "gate-then-not-assertion": {
    module: "redGate",
    detects: "A Then step failed with an error that is not an assertion failure.",
    decision: "reject",
    reason: gateThenNotAssertionDetail,
  },
  "gate-fails-in-then-assertion": {
    module: "redGate",
    detects: "A new scenario fails in a Then step with an assertion failure, as it should.",
    decision: "accept",
    reason: "The scenario fails for the right reason: a Then step's assertion failed before the code existed.",
  },
  // FR223: the red-test dispute. These run after the green stage: "dispute-same-failure" only opens a dispute (decision "warn": the
  // test is not turned down yet, a second look decides), the four rules below it each prove the locked test can never pass, so the
  // test is turned down ("reject") and the red stage writes a new one. decideDispute tries the four in the order listed.
  "dispute-same-failure": {
    module: "redDispute",
    detects: "Two green attempts failed the same way (the same first failing assertion or error) against the locked red test.",
    decision: "warn",
    reason: sameFailureReason,
    feedback: disputeFeedback,
  },
  "dispute-reads-outside": {
    module: "redDispute",
    detects: "The locked test reads or imports a file outside the project (an absolute path, a ~/ path or a path climbing above the project).",
    decision: "reject",
    reason: (testFile: string, path: string): string =>
      `${testFile} reads ${path}, a file outside the job's project folder, so it can never pass.`,
    feedback: disputeFeedback,
  },
  "dispute-needs-missing-file": {
    module: "redDispute",
    detects: "The locked test imports or reads a project file that does not exist and that no task of the job may create.",
    decision: "reject",
    reason: (testFile: string, path: string): string =>
      `${testFile} needs ${path}, which is not in the project and which no task of this job creates, so it can never pass.`,
    feedback: disputeFeedback,
  },
  "dispute-crash-before-assertion": {
    module: "redDispute",
    detects: "The locked test fails before any check runs, with an error in the test file's own code (not a module a task builds).",
    decision: "reject",
    reason: (testFile: string, errorLine: string): string =>
      `${testFile} fails before any check runs (${errorLine}), an error in the test's own code, so it can never pass.`,
    feedback: disputeFeedback,
  },
  "dispute-contradicts-locked-check": {
    module: "redDispute",
    detects: "The locked test and another locked test check the same value against different fixed values.",
    decision: "reject",
    reason: (testFile: string, otherFile: string, expression: string): string =>
      `${testFile} and ${otherFile} both check ${expression} but against different fixed values, so the two tests cannot both pass.`,
    feedback: disputeFeedback,
  },
  // FR223 (second part): when none of the four fixed rules decides, the job's review model judges; a verdict of "wrong" turns the test down.
  "dispute-review-model": {
    module: "redDispute",
    detects: "No fixed dispute rule decided, and the job's review model judged, from the task, the scenario, the test and the failure, that the locked test is wrong.",
    decision: "reject",
    reason: (testFile: string, reason: string): string => `${testFile} was judged wrong by the review model: ${reason}`,
    feedback: disputeFeedback,
  },
} as const satisfies Record<string, Omit<RedRule, "id">>;

type Rows = typeof ROWS;
export type RedRuleId = keyof Rows;
type BuiltReasonId = { [K in RedRuleId]: Rows[K]["reason"] extends (...args: never[]) => string ? K : never }[RedRuleId];
type RejectId = { [K in BuiltReasonId]: Rows[K]["decision"] extends "reject" ? K : never }[BuiltReasonId];
type FeedbackId = { [K in RedRuleId]: Rows[K] extends { feedback: (...args: never[]) => string } ? K : never }[RedRuleId];
type ReasonArgs<I extends BuiltReasonId> = Rows[I]["reason"] extends (...args: infer P) => string ? P : never;
type FeedbackArgs<I extends FeedbackId> = Rows[I] extends { feedback: (...args: infer P) => string } ? P : never;

/** The table, in the order the red stage applies the rules. */
export const RED_RULES: readonly RedRule[] = Object.entries(ROWS).map(([id, row]) => Object.freeze({ id, ...row }));

const BY_ID: ReadonlyMap<string, RedRule> = new Map(RED_RULES.map((r) => [r.id, r]));

/** The row with this id, or undefined. */
export function redRule(id: string): RedRule | undefined {
  return BY_ID.get(id);
}

function row(id: RedRuleId): RedRule {
  return BY_ID.get(id) as RedRule;
}

/** The exact string the row's reason builder produces (a rejection's reason; a repair's event detail). */
export function ruleReason<I extends BuiltReasonId>(id: I, ...args: ReasonArgs<I>): string {
  return (row(id).reason as unknown as (...a: ReasonArgs<I>) => string)(...args);
}

/** The reason of a row whose decision is "reject"; only reject rows type-check here, so the decision comes from the row. */
export function reject<I extends RejectId>(id: I, ...args: ReasonArgs<I>): string {
  return ruleReason(id, ...args);
}

/** The sentence the model is told after a repair row applied. */
export function ruleFeedback<I extends FeedbackId>(id: I, ...args: FeedbackArgs<I>): string {
  return (row(id).feedback as unknown as (...a: FeedbackArgs<I>) => string)(...args);
}

// ---- decisions built on the rows ----

export interface ClimbingPathsResult {
  source: string;
  corrections: PathCorrection[];
  reason: string | null;
}

/** FR189 (1), (2): climbing path calls rewritten (row climbing-path-corrected) or the test turned down (row climbing-path-outside). */
export function correctClimbingPaths(input: {
  testFile: string;
  source: string;
  taskFiles?: readonly string[];
  exists: (path: string) => boolean;
}): ClimbingPathsResult {
  const found = findClimbingPaths(input);
  const reason = found.uncorrectable === null ? null : reject("climbing-path-outside", input.testFile, found.uncorrectable);
  return { source: found.source, corrections: found.corrections, reason };
}

/**
 * FR185 (3): the red stage's out-of-task decision. Task files among `flagged` are dropped first (row out-of-task-checker-fault),
 * so the rejection (row out-of-task-read) names only the remaining paths; `reason` is null (carry on) when nothing is left.
 * Never mutates its inputs.
 */
export function outOfTaskDecision(
  testFile: string,
  flagged: readonly string[],
  taskFiles: readonly string[],
  owners?: ReadonlyMap<string, number>,
): { reason: string | null; dropped: string[] } {
  const { kept, dropped } = outOfTaskFaults(testFile, flagged, taskFiles);
  return { reason: kept.length > 0 ? reject("out-of-task-read", testFile, kept, taskFiles, owners) : null, dropped };
}

/**
 * FR197 (1), (2), (5): the certain-only out-of-task verdict. Certain paths turn the test down (row out-of-task-certain);
 * every other path, the dropped task files included, is a warning (row out-of-task-uncertain). Never mutates its inputs.
 */
export function outOfTaskVerdict(
  testFile: string,
  flagged: readonly string[],
  taskFiles: readonly string[],
  owners?: ReadonlyMap<string, number>,
  laterJobFiles?: ReadonlyMap<string, number>,
): { reason: string | null; dropped: string[]; warned: string[] } {
  const { certain, dropped, warned, jobs } = outOfTaskCertainty(testFile, flagged, taskFiles, owners, laterJobFiles);
  if (certain.length === 0) return { reason: null, dropped, warned };
  return { reason: reject("out-of-task-certain", testFile, certain, taskFiles, owners, jobs), dropped, warned };
}

export interface ProtectedTest {
  path: string;
  sha256: string;
}

/** Row red-held (FR221): the test file is protected from now on, replacing any earlier lock of the same path. Pure. */
export function lockRedTest(protectedTests: readonly ProtectedTest[] | undefined, path: string, sha256: string): ProtectedTest[] {
  return [...(protectedTests ?? []).filter((t) => t.path !== path), { path, sha256 }];
}

/** Rows scenarios-clash, isolation-clash, refused-edit-send-back, forced-red-send-back: the test goes back to red, its lock is dropped, every other lock is kept. Pure. */
export function unlockRedTest(protectedTests: readonly ProtectedTest[] | undefined, path: string): ProtectedTest[] {
  return (protectedTests ?? []).filter((t) => t.path !== path);
}

/** Row red-unit-failure-wanted (M63zza / FR147): true when a failed red-stage action ran the task's unit test command. */
export function redActionRunsUnit(unitTestCommand: string, action: { command: string } | { check: string }): boolean {
  const unit = unitTestCommand.trim().split(/\s+/).join(" ");
  const given = "command" in action ? action.command.trim().split(/\s+/).join(" ") : "";
  return "command" in action ? given === unit || given.startsWith(`${unit} `) : action.check === "unit";
}

/** Row already-done (FR205 (1)): true when an earlier task of the plan lists one of task `index`'s files (compared by pathKey). */
export function earlierTaskListsFile(tasks: readonly { files: readonly string[] }[], index: number): boolean {
  const own = new Set(tasks[index]!.files.map((f) => pathKey(f)));
  return index > 0 && tasks.slice(0, index).some((t) => t.files.some((f) => own.has(pathKey(f))));
}

/**
 * Row already-done (FR205 (1), widened by FR224): true when a file changed by the job's earlier tasks' commits (`changed`,
 * paths) is one of the task's own files (compared by pathKey), even when no earlier task lists it.
 */
export function earlierTasksChangedFile(changed: readonly string[], ownFiles: readonly string[]): boolean {
  const own = new Set(ownFiles.map((f) => pathKey(f)));
  return changed.some((f) => own.has(pathKey(f)));
}

/** Row isolation-clash (FR201 (1)): the names of the tests run alone that passed alone, in run order; empty when none leaks. */
export function isolationLeaks(runs: readonly { name: string; ok: boolean }[]): string[] {
  return runs.filter((r) => r.ok).map((r) => r.name);
}

/** Row refused-edit-send-back (FR201 (3)): whether a green attempt's failure sends the locked test back to red. */
export function refusedEditSendBack(input: {
  redHeld: boolean;
  green: boolean;
  refusedTestEdit: boolean;
  wentBack: boolean;
  scenariosClash: boolean;
  loopGuard: boolean;
  attempts: number;
}): boolean {
  return input.redHeld && input.green && input.refusedTestEdit && !input.wentBack && !input.scenariosClash && (input.loopGuard || input.attempts === 3);
}

/** Row forced-red-send-back (FR205 (3)). `onlyFailingFile` is asked last, only when everything else holds. */
export function forcedRedSendBack(input: {
  ladderOpen: boolean;
  testFile: string | undefined;
  forced: boolean;
  wentBack: boolean;
  check: string | null;
  onlyFailingFile: (testFile: string) => boolean;
}): boolean {
  return input.ladderOpen && !!input.testFile && input.forced && !input.wentBack && input.check === "unit" && input.onlyFailingFile(input.testFile);
}

/**
 * Row locked-typecheck-send-back (FR239 (3)): true when a failed green typecheck names `testFile` and no other file. A line names a file
 * as `path(line,col): error ...` or `path:line:col - error ...`; lines that name no file are ignored. Pure.
 */
export function typecheckNamesOnly(output: string, testFile: string): boolean {
  const named: string[] = [];
  for (const raw of output.split(/\r?\n/)) {
    const m = /^\s*(\S+?\.[A-Za-z0-9]+)(?:\(\d+,\d+\)|:\d+(?::\d+)?)\s*(?::|-)\s*(?:error|warning)\b/.exec(raw);
    if (m) named.push(m[1]!);
  }
  return named.length > 0 && named.every((f) => pathKey(f) === pathKey(testFile));
}

/** Row locked-typecheck-send-back (FR239 (3)): whether a failed green finish goes back to red at once for the locked test's own type errors. */
export function lockedTypecheckSendBack(input: { redHeld: boolean; check: string | null; wentBack: boolean; namesOnlyTest: boolean }): boolean {
  return input.redHeld && input.check === "typecheck" && !input.wentBack && input.namesOnlyTest;
}

// ---- the content stage (FR181 (1), (2); FR182 (2); FR183 (3); FR185 (3); FR186 (3)) ----

export interface RedContentResult {
  /** The plain reason a test is turned down; null when the content checks all pass. */
  reason: string | null;
  /** The test source after the missing bun:test imports were added (the input source when none were). */
  source: string;
  /** The bun:test names added to the import; empty when nothing was added. */
  importsAdded: string[];
  /** FR185 (3): task files the out-of-task check flagged and dropped; absent when none. */
  outOfTaskCheckerFault?: string[];
  /** FR189 (1): climbing path calls rewritten to stay inside the project; absent when none. */
  pathsCorrected?: { before: string; after: string }[];
  /** FR200 (1): task-file paths with a wrong file ending rewritten to the task file; absent when none. */
  endingsCorrected?: { before: string; after: string }[];
  /** FR207 (2): React root renders wrapped in act at red ("line N" per statement); absent when none. */
  rootRendersWrapped?: string[];
  /** FR253 (1): user-event calls awaited at red ("line N" per call); absent when none. */
  userEventsAwaited?: string[];
  /** FR211 (2): relative import specifiers of missing modules rewritten to the one existing file that exports the imported names; absent when none. */
  importsCorrected?: { before: string; after: string }[];
  /** FR197 (2): out-of-task paths that are only warnings under outOfTask "certain_only"; absent when none. */
  outOfTaskWarnings?: string[];
  /** FR239 (2): matcher calls whose string message argument was dropped (kept as a comment); absent when none. */
  messagesDropped?: MatcherMessageChange[];
  /** FR247 (1): exact text checks on container elements widened to "contains" (as-written line numbers); absent when none. */
  textWidened?: MatcherMessageChange[];
}

// ---- FR239 (2): the message argument of a one-argument matcher ----

const ONE_ARG_MATCHERS =
  "toBe|toEqual|toStrictEqual|toContain|toMatch|toHaveLength|toBeGreaterThan|toBeLessThan|toBeGreaterThanOrEqual|toBeLessThanOrEqual|toBeInstanceOf";
const STRING_LITERAL = /^(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\$]|\\.|\$(?!\{))*`)$/;
const MATCHER_CALL = new RegExp(String.raw`\.\s*(${ONE_ARG_MATCHERS})\s*\(`, "g");

/** For each character: true when it is code (not inside a comment, string or template literal). */
function codeMaskOf(source: string): boolean[] {
  const mask: boolean[] = new Array<boolean>(source.length).fill(true);
  let i = 0;
  for (; i < source.length; ) {
    const c = source[i];
    let end = i + 1;
    if (c === "/" && source[i + 1] === "/") {
      const nl = source.indexOf("\n", i);
      end = nl === -1 ? source.length : nl;
    } else if (c === "/" && source[i + 1] === "*") {
      const close = source.indexOf("*/", i + 2);
      end = close === -1 ? source.length : close + 2;
    } else if (c === "'" || c === '"' || c === "`") {
      let k = i + 1;
      while (k < source.length && source[k] !== c) {
        if (source[k] === "\\") k++;
        else if (source[k] === "\n" && c !== "`") break;
        k++;
      }
      end = Math.min(k + 1, source.length);
    } else if (c === "/" && /(?:^|[(,=:[!&|?{};]|\breturn|\bcase)\s*$/.test(source.slice(Math.max(0, i - 12), i))) {
      // a regex literal: its quotes are not strings
      let k = i + 1;
      let inClass = false;
      for (; k < source.length && source[k] !== "\n"; k++) {
        if (source[k] === "\\") k++;
        else if (source[k] === "[") inClass = true;
        else if (source[k] === "]") inClass = false;
        else if (source[k] === "/" && !inClass) break;
      }
      if (source[k] !== "/") {
        i++;
        continue;
      }
      end = k + 1;
    } else {
      i++;
      continue;
    }
    mask.fill(false, i, end);
    i = end;
  }
  return mask;
}

/**
 * FR239 (2): in a one-argument matcher call with a second argument that is a plain string literal (no `${}`), remove that
 * argument and keep its text as a `// message` comment at the end of the line holding the call's closing paren. Any other
 * extra argument is left alone. Pure: returns the new source and the changes (original line numbers).
 */
export function dropMatcherMessages(source: string): { source: string; changes: MatcherMessageChange[] } {
  const unchanged = { source, changes: [] as MatcherMessageChange[] };
  const found = [...source.matchAll(MATCHER_CALL)];
  if (found.length === 0) return unchanged;
  const mask = codeMaskOf(source);
  const lineOf = (pos: number): number => source.slice(0, pos).split("\n").length;
  const collapse = (text: string): string => text.replace(/\s+/g, " ").trim();
  const cuts: { start: number; end: number }[] = [];
  const comments = new Map<number, string[]>();
  const changes: MatcherMessageChange[] = [];
  for (const m of found) {
    if (!mask[m.index]) continue;
    const open = m.index + m[0].length - 1;
    // The top-level argument boundaries of this call.
    const commas: number[] = [];
    let depth = 0;
    let close = -1;
    for (let i = open; i < source.length; i++) {
      if (!mask[i]) continue;
      const c = source[i];
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") {
        if (--depth === 0) {
          close = i;
          break;
        }
      } else if (c === "," && depth === 1) commas.push(i);
    }
    if (close === -1 || source[close] !== ")") continue;
    const starts = [open + 1, ...commas.map((c) => c + 1)];
    const stops = [...commas, close];
    const args = starts.map((start, k) => ({ start, text: source.slice(start, stops[k]) }));
    if (args.length > 1 && args[args.length - 1].text.trim() === "") args.pop(); // a trailing comma
    if (args.length !== 2 || args[0].text.trim() === "") continue;
    const message = args[1].text.trim();
    if (!STRING_LITERAL.test(message)) continue;
    const firstEnd = args[0].start + args[0].text.trimEnd().length;
    const messageEnd = args[1].start + args[1].text.trimEnd().length;
    const trailing = source.slice(messageEnd, close);
    cuts.push({ start: firstEnd, end: trailing.trim() === "," ? messageEnd + trailing.indexOf(",") + 1 : messageEnd });
    let lineEnd = source.indexOf("\n", close);
    if (lineEnd === -1) lineEnd = source.length;
    else if (source[lineEnd - 1] === "\r") lineEnd--;
    comments.set(lineEnd, [...(comments.get(lineEnd) ?? []), collapse(message.slice(1, -1))]);
    const name = m[1];
    changes.push({
      line: lineOf(m.index),
      endLine: lineOf(close),
      correctedLine: lineOf(m.index),
      before: `${name}(${collapse(args[0].text)}, ${collapse(message)})`,
      after: `${name}(${collapse(args[0].text)})`,
    });
  }
  if (changes.length === 0) return unchanged;
  const ops: { at: number; del: number; ins: string }[] = [
    ...cuts.map((c) => ({ at: c.start, del: c.end - c.start, ins: "" })),
    ...[...comments].map(([at, texts]) => ({ at, del: 0, ins: ` // ${texts.join(" // ")}` })),
  ].sort((x, y) => y.at - x.at);
  let out = source;
  for (const op of ops) out = out.slice(0, op.at) + op.ins + out.slice(op.at + op.del);
  return { source: out, changes };
}

/**
 * FR239 (2): the matcher changes found in the corrected source (`roots.source`), with `line`/`endLine` given as the lines of
 * the test as written. Exact pairing: the as-written source yields the same changes (same count, same `before`/`after`, in
 * order). When it cannot be paired, the fallback shifts every change up by the number of lines the earlier corrections added
 * to the whole file (never below line 1).
 */
export function asWrittenMessageLines(written: string, correctedSource: string, corrected: readonly MatcherMessageChange[]): MatcherMessageChange[] {
  return asWrittenLines(dropMatcherMessages, written, correctedSource, corrected);
}

function asWrittenLines(
  detect: (source: string) => { changes: MatcherMessageChange[] },
  written: string,
  correctedSource: string,
  corrected: readonly MatcherMessageChange[],
): MatcherMessageChange[] {
  const original = detect(written).changes;
  const paired = original.length === corrected.length && original.every((o, i) => o.before === corrected[i].before && o.after === corrected[i].after);
  const added = correctedSource.split("\n").length - written.split("\n").length;
  return corrected.map((c, i) => {
    if (paired) return { ...c, line: original[i].line, endLine: original[i].endLine };
    return { ...c, line: Math.max(1, c.line - added), endLine: Math.max(1, c.endLine - added) };
  });
}

// ---- FR247 (1): an exact whole-text check on a container element ----

const CONTAINER_TAGS = new Set(["li", "ul", "ol", "div", "tr", "section", "form", "main", "article"]);
const LITERAL_SRC = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`+"`(?:[^`\\\\$]|\\\\.|\\$(?!\\{))*`";
const TEST_START = /\b(?:it|test)(?:\.\w+)*\s*\(/g;
const QUERY_BINDING = /\b(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*[^;\n]*?\.querySelector(All)?\(\s*(["'`])([^"'`\n]*)\3\s*\)\s*!?\s*(?:\[[^\]\n]*\]\s*!?\s*)?;?[ \t]*$/gm;
const INDEX_BINDING = /\b(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*(\w+)\s*(?:\?\.|!)?\[[^\]\n]*\]\s*!?\s*;?[ \t]*$/gm;
const CONTAINER_ROLES = "list|listitem|row|table|rowgroup|form|main|article|region";
// FR249 (1): a name bound to a role lookup of a container role, or to a test-id lookup (optionally indexed).
const ROLE_BINDING = new RegExp(
  String.raw`\b(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:await\s+)?[^;\n]*?\b(?:get|getAll|query|queryAll|find|findAll)ByRole\(\s*(["'\x60])(?:${CONTAINER_ROLES})\2[^)\n]*\)\s*!?\s*(?:\[[^\]\n]*\]\s*!?\s*)?;?[ \t]*$`,
  "gm",
);
const TESTID_BINDING = /\b(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:await\s+)?[^;\n]*?\b(?:get|getAll|query|queryAll|find|findAll)ByTestId\(\s*(["'`])[^"'`\n]*\2\s*\)\s*!?\s*(?:\[[^\]\n]*\]\s*!?\s*)?;?[ \t]*$/gm;
// A short chain from a name: x.children[n], x.children.item(n), x.firstElementChild, x.lastElementChild (each allowing ?. and !).
const CHILD_CHAIN = String.raw`(?:(?:\?\.|!\.|\.)\s*children\s*(?:(?:\?\.|!)?\[[^\]\n]*\]|(?:\?\.|\.)\s*item\s*\([^)\n]*\))|(?:\?\.|!\.|\.)\s*(?:first|last)ElementChild)`;
const CHILD_BINDING = new RegExp(String.raw`\b(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*(\w+)\s*${CHILD_CHAIN}\s*!?\s*;?[ \t]*$`, "gm");
const TEXT_CHECK = new RegExp(
  String.raw`expect\(\s*(\w+)\s*(?:(?:(?:\?\.|!)?\[[^\]\n]*\])|${CHILD_CHAIN})?\s*(?:\?\.|!\.|\.)\s*textContent\s*!?\s*\)\s*\.\s*(toBe|toEqual)(\s*\(\s*(?:${LITERAL_SRC})\s*\))`,
  "g",
);

/** The container tag of a selector's last compound ("ul li" -> li, "li.item" -> li), or null when it is not one of CONTAINER_TAGS (or lists several selectors). */
function containerTagOf(selector: string): string | null {
  if (selector.includes(",")) return null;
  const last = selector.trim().split(/[\s>+~]+/).pop() ?? "";
  const tag = /^[a-zA-Z][\w-]*/.exec(last)?.[0].toLowerCase();
  return tag !== undefined && CONTAINER_TAGS.has(tag) ? tag : null;
}

/**
 * FR247 (1): `expect(<x>.textContent).toBe("<literal>")` / `.toEqual(...)` becomes `.toContain("<same literal>")` when `<x>` is a name
 * bound in the same test (directly, or by indexing such a name) to a querySelector / querySelectorAll of a container tag. Anything
 * else is left alone. Pure: returns the new source and the changes (line numbers of the source it was given).
 */
export function widenContainerText(source: string): { source: string; changes: MatcherMessageChange[] } {
  const unchanged = { source, changes: [] as MatcherMessageChange[] };
  const found = [...source.matchAll(TEXT_CHECK)];
  if (found.length === 0) return unchanged;
  const mask = codeMaskOf(source);
  const lineOf = (pos: number): number => source.slice(0, pos).split("\n").length;
  const starts = [...source.matchAll(TEST_START)].map((m) => m.index!).filter((i) => mask[i]);
  const edits: { at: number; name: string }[] = [];
  const changes: MatcherMessageChange[] = [];
  for (const m of found) {
    if (!mask[m.index]) continue;
    const from = starts.filter((i) => i < m.index).pop() ?? 0;
    const segment = source.slice(from, m.index);
    // The container names bound before the check in this test: a querySelector binding, then names indexed from them.
    const bound = new Set<string>();
    for (const b of segment.matchAll(QUERY_BINDING)) if (containerTagOf(b[4]) !== null) bound.add(b[1]);
    for (const b of segment.matchAll(ROLE_BINDING)) bound.add(b[1]);
    for (const b of segment.matchAll(TESTID_BINDING)) bound.add(b[1]);
    for (let again = true; again; ) {
      again = false;
      for (const b of segment.matchAll(INDEX_BINDING)) {
        if (bound.has(b[2]) && !bound.has(b[1])) {
          bound.add(b[1]);
          again = true;
        }
      }
      for (const b of segment.matchAll(CHILD_BINDING)) {
        if (bound.has(b[2]) && !bound.has(b[1])) {
          bound.add(b[1]);
          again = true;
        }
      }
    }
    if (!bound.has(m[1])) continue;
    // review F1: an empty or whitespace-only expected text requires nothing, so `toBe("")` stays exact (widening it would always pass).
    const expectedText = m[3].trim().replace(/^\(\s*/, "").replace(/\s*\)$/, "").slice(1, -1);
    if (/^\s*$/.test(expectedText)) continue;
    const matcherAt = m.index + m[0].length - m[3].length - m[2].length;
    edits.push({ at: matcherAt, name: m[2] });
    const collapse = (t: string): string => t.replace(/\s+/g, " ").trim();
    const call = collapse(m[0]);
    const line = lineOf(m.index);
    changes.push({ line, endLine: lineOf(m.index + m[0].length), correctedLine: line, before: call, after: call.replace(new RegExp(`\\.\\s*${m[2]}(?=\\s*\\()`), ".toContain") });
  }
  if (changes.length === 0) return unchanged;
  let out = source;
  for (const e of [...edits].sort((x, y) => y.at - x.at)) out = out.slice(0, e.at) + "toContain" + out.slice(e.at + e.name.length);
  return { source: out, changes };
}

/** FR247 (2): the 1-based lines on which an it / test block starts (calls in code, not in strings or comments). */
export function testStartLines(source: string): number[] {
  const mask = codeMaskOf(source);
  return [...source.matchAll(TEST_START)].filter((m) => mask[m.index!]).map((m) => source.slice(0, m.index!).split("\n").length);
}

/** FR247 (1): the container-text changes found in the corrected source, with lines given as the lines of the test as written. */
export function asWrittenTextLines(written: string, correctedSource: string, corrected: readonly MatcherMessageChange[]): MatcherMessageChange[] {
  return asWrittenLines(widenContainerText, written, correctedSource, corrected);
}

/**
 * The red stage's content checks as one pure function, applying the content-stage rows in table order. It never touches the
 * file system: the test file's source comes in as a string and the project's files are seen only through the injected
 * `exists`. The red stage and the plan replay both call it, so they judge a test the same way.
 */
export function redContentCheck(input: {
  testFile: string;
  source: string;
  /** The task's planned files. Without it only the import repair runs. */
  taskFiles?: readonly string[];
  fileOwners?: ReadonlyMap<string, number>;
  /** True when the path (relative to the project root) exists. */
  exists: (path: string) => boolean;
  /** FR197 (1): "certain_only" turns a test down for out-of-task reads only when that is certain; the rest are warnings. */
  outOfTask?: "certain_only";
  /** FR197 (1): path -> 1-based number of a later job in the feature plan that owns it; used with "certain_only". */
  laterJobFiles?: ReadonlyMap<string, number>;
  /** FR211 (2): the project's existing committed code files, path (pathKey form) -> text. Without it no import is corrected. */
  existingFiles?: ReadonlyMap<string, string>;
  /** FR212 (1): the project's package.json name; without it a bare package name is not matched to the task's index file. */
  packageName?: string;
}): RedContentResult {
  const { testFile, taskFiles } = input;
  // Row bun-test-imports-added.
  const fixed = addMissingBunTestImports(testFile, input.source);
  const repaired = fixed.added.length > 0 ? fixed.source : input.source;
  // Rows climbing-path-corrected, climbing-path-outside (FR189 (1), (2)).
  const climbing = correctClimbingPaths({ testFile, source: repaired, taskFiles, exists: input.exists });
  const result: RedContentResult = { reason: null, source: climbing.source, importsAdded: fixed.added };
  if (climbing.corrections.length > 0) result.pathsCorrected = climbing.corrections;
  if (climbing.reason !== null) return { ...result, reason: climbing.reason };
  if (taskFiles === undefined || !/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(testFile)) return result;

  // FR200 (1): a path with the wrong JavaScript/TypeScript file ending is corrected to the task file, or the test is turned down.
  const endings = correctFileEndings({ testFile, source: climbing.source, taskFiles, exists: input.exists });
  result.source = endings.source;
  if (endings.corrections.length > 0) result.endingsCorrected = endings.corrections;
  if (endings.ambiguous !== null) {
    return { ...result, reason: reject("file-endings-ambiguous", testFile, endings.ambiguous.named, endings.ambiguous.candidates) };
  }

  // FR212 (1): an import of the task's own new code file by a wrong path is corrected to that file first.
  const own = correctTaskFileImports({ testFile, source: endings.source, taskFiles, exists: input.exists, packageName: input.packageName });
  // FR211 (2): an import of a missing module is corrected to the one existing file that exports the imported names.
  const missing = correctMissingImports({
    testFile,
    source: own.source,
    flagged: flaggedImportSpecifiers(testFile, own.source, taskFiles, input.exists),
    existingFiles: input.existingFiles,
  });
  const importsCorrected = [...own.corrections, ...missing.corrections];
  if (importsCorrected.length > 0) result.importsCorrected = importsCorrected;
  const correctedPaths = new Set(missing.corrected);
  const exists = (path: string): boolean => input.exists(path) || correctedPaths.has(path);

  // FR207 (2): a bare React root render is wrapped in act, or the test is turned down when that cannot be done with certainty.
  const roots = wrapRootRenders(missing.source);
  if (roots.uncertain !== null) return { ...result, reason: reject("root-render-uncertain", testFile) };
  // FR253 (1): a floating user-event call is awaited (and its test callback made async), or the test is turned down.
  const events = awaitUserEvents(roots.source);
  if (events.uncertain !== null) return { ...result, reason: reject("user-event-uncertain", testFile) };
  // FR239 (2): the string message argument of a one-argument matcher is dropped and kept as a comment.
  const messages = dropMatcherMessages(events.source);
  // FR247 (1): an exact whole-text check on a container element is widened to "contains".
  const widened = widenContainerText(messages.source);
  const source = widened.source;
  result.source = source;
  if (roots.wrapped.length > 0) result.rootRendersWrapped = roots.wrapped;
  if (events.awaited.length > 0) result.userEventsAwaited = events.awaited;
  if (messages.changes.length > 0) result.messagesDropped = asWrittenMessageLines(input.source, roots.source, messages.changes);
  if (widened.changes.length > 0) result.textWidened = asWrittenTextLines(input.source, messages.source, widened.changes);

  if (!testUsesTaskFiles(testFile, source, taskFiles)) {
    // FR212 (2): name the import to write when one unresolved import could stand for the task's one code file.
    const named = findTaskFileImportMismatch({ testFile, source, taskFiles, exists, packageName: input.packageName });
    return {
      ...result,
      reason:
        named !== null
          ? reject("task-file-import-named", testFile, named.specifier, named.file, named.right, taskFiles)
          : reject("uses-no-task-file", testFile, taskCodeFiles(testFile, taskFiles)),
    };
  }
  if (onlyFixedValueChecks(source)) return { ...result, reason: reject("fixed-values-only", testFile) };
  // FR183 (3): a test that always throws, or has no checks at all, can never pass.
  const throwing = alwaysThrowingTests(source);
  if (throwing.length > 0) return { ...result, reason: reject("always-throws", testFile, throwing) };
  if (hasNoChecks(source)) return { ...result, reason: reject("no-checks", testFile) };
  // FR205 (2): a test that reads .props from a component it imports but never renders can never pass.
  const unrendered = unrenderedPropsComponent(source);
  if (unrendered !== null) return { ...result, reason: reject("unrendered-props", testFile, unrendered) };
  // FR182 (2): a test that reads project files this task may not create, and that do not exist, is turned down.
  const outside = outOfTaskPaths(testFile, source, taskFiles, exists);
  // FR185 (3): a task file is never named as out of task; a list of only task files is a checker fault and red carries on.
  if (input.outOfTask === "certain_only") {
    // FR211 (3): a missing relative import that no task owns is certain; the rest keep FR197's rules.
    const owned = (p: string): boolean => input.fileOwners?.has(p) === true || input.laterJobFiles?.has(p) === true;
    const dropped = outOfTaskFaults(testFile, outside, taskFiles).dropped;
    const imports = flaggedImportSpecifiers(testFile, source, taskFiles, exists).filter(
      (f) => outside.includes(f.path) && !owned(f.path) && !dropped.includes(f.path),
    );
    const importPaths = new Set(imports.map((f) => f.path));
    const verdict = outOfTaskVerdict(testFile, outside.filter((p) => !importPaths.has(p)), taskFiles, input.fileOwners, input.laterJobFiles);
    if (verdict.dropped.length > 0) result.outOfTaskCheckerFault = verdict.dropped;
    if (verdict.warned.length > 0) result.outOfTaskWarnings = verdict.warned;
    if (verdict.reason === null && imports.length > 0) {
      const specifiers = imports.map((f) => f.specifier);
      return { ...result, reason: reject("missing-import-no-owner", { testFile, source, specifiers, taskFiles, existingFiles: input.existingFiles }) };
    }
    return { ...result, reason: verdict.reason };
  }
  const decision = outOfTaskDecision(testFile, outside, taskFiles, input.fileOwners);
  if (decision.dropped.length > 0) result.outOfTaskCheckerFault = decision.dropped;
  return { ...result, reason: decision.reason };
}

// ---- the red-test dispute (FR223) ----

export interface DisputeInput {
  /** The locked test file, project-relative. */
  testFile: string;
  testContent: string;
  /** The job worktree. */
  projectRoot: string;
  /** Every file any task of the job may create or change (the union of the plan tasks' files). */
  jobFiles: readonly string[];
  /** The latest failing green run's output. */
  output: string;
  /** The job's other protected tests. */
  otherLockedTests: readonly { path: string; content: string }[];
}

/** FR223: the four fixed dispute rules, in the order decideDispute tries them. */
export type DisputeRuleId = "dispute-reads-outside" | "dispute-needs-missing-file" | "dispute-crash-before-assertion" | "dispute-contradicts-locked-check";

/**
 * FR223: the first of the four fixed dispute rows that proves the locked test cannot pass (rows dispute-reads-outside,
 * dispute-needs-missing-file, dispute-crash-before-assertion, dispute-contradicts-locked-check, in that order), with its plain
 * reason; null when none decides. May read the filesystem only to check whether a file exists under projectRoot.
 */
export function decideDispute(input: DisputeInput): { rule: DisputeRuleId; reason: string } | null {
  const { testFile, testContent, projectRoot, jobFiles, output, otherLockedTests } = input;
  const outside = outsideProjectRead(testFile, testContent, projectRoot);
  if (outside !== null) return { rule: "dispute-reads-outside", reason: ruleReason("dispute-reads-outside", testFile, outside) };
  const missing = missingUncreatableFile(testFile, testContent, projectRoot, jobFiles);
  if (missing !== null) return { rule: "dispute-needs-missing-file", reason: ruleReason("dispute-needs-missing-file", testFile, missing) };
  const crash = crashBeforeAssertion(output, jobFiles);
  if (crash !== null) return { rule: "dispute-crash-before-assertion", reason: ruleReason("dispute-crash-before-assertion", testFile, crash) };
  const clash = contradictsLockedTest(testContent, otherLockedTests);
  if (clash !== null) {
    return { rule: "dispute-contradicts-locked-check", reason: ruleReason("dispute-contradicts-locked-check", testFile, clash.path, clash.expression) };
  }
  return null;
}
