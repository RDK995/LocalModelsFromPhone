/**
 * The red stage's content checks (FR181 (1), (2); FR182 (2); FR183 (3); FR185 (3); FR186 (3)) as one pure function. It never
 * touches the file system: the test file's source comes in as a string and the project's files are seen only through the
 * injected `exists`. The red stage and the plan replay both call it, so they judge a test the same way.
 */

import { addMissingBunTestImports } from "./redCrash";
import { correctFileEndings } from "./redEndings";
import { correctClimbingPaths } from "./redPaths";
import { correctTaskFileImports, taskFileImportReason } from "./redTaskFileImport";
import { correctMissingImports, missingImportReason } from "./redMissingImport";
import { rootRenderReason, wrapRootRenders } from "./redRootRender";
import { unrenderedPropsComponent, unrenderedPropsReason } from "./redUnrenderedProps";
import { alwaysThrowingTests, alwaysThrowsReason, fixedValuesReason, flaggedImportSpecifiers, hasNoChecks, noChecksReason, onlyFixedValueChecks, outOfTaskDecision, outOfTaskPaths, outOfTaskVerdict, taskCodeFiles, testUsesTaskFiles, usesNoTaskFileReason } from "./redTestShape";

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
  /** FR211 (2): relative import specifiers of missing modules rewritten to the one existing file that exports the imported names; absent when none. */
  importsCorrected?: { before: string; after: string }[];
  /** FR197 (2): out-of-task paths that are only warnings under outOfTask "certain_only"; absent when none. */
  outOfTaskWarnings?: string[];
}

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
  const fixed = addMissingBunTestImports(testFile, input.source);
  const repaired = fixed.added.length > 0 ? fixed.source : input.source;
  // FR189 (1), (2): a path that climbs above the project root is corrected, or the test is turned down.
  const climbing = correctClimbingPaths({ testFile, source: repaired, taskFiles, exists: input.exists });
  const result: RedContentResult = { reason: null, source: climbing.source, importsAdded: fixed.added };
  if (climbing.corrections.length > 0) result.pathsCorrected = climbing.corrections;
  if (climbing.reason !== null) return { ...result, reason: climbing.reason };
  if (taskFiles === undefined || !/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(testFile)) return result;

  // FR200 (1): a path with the wrong JavaScript/TypeScript file ending is corrected to the task file, or the test is turned down.
  const endings = correctFileEndings({ testFile, source: climbing.source, taskFiles, exists: input.exists });
  result.source = endings.source;
  if (endings.corrections.length > 0) result.endingsCorrected = endings.corrections;
  if (endings.reason !== null) return { ...result, reason: endings.reason };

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
  if (roots.uncertain !== null) return { ...result, reason: rootRenderReason(testFile) };
  const source = roots.source;
  result.source = source;
  if (roots.wrapped.length > 0) result.rootRendersWrapped = roots.wrapped;

  if (!testUsesTaskFiles(testFile, source, taskFiles)) {
    // FR212 (2): name the import to write when one unresolved import could stand for the task's one code file.
    const named = taskFileImportReason({ testFile, source, taskFiles, exists, packageName: input.packageName });
    return { ...result, reason: named ?? usesNoTaskFileReason(testFile, taskCodeFiles(testFile, taskFiles)) };
  }
  if (onlyFixedValueChecks(source)) return { ...result, reason: fixedValuesReason(testFile) };
  // FR183 (3): a test that always throws, or has no checks at all, can never pass.
  const throwing = alwaysThrowingTests(source);
  if (throwing.length > 0) return { ...result, reason: alwaysThrowsReason(testFile, throwing) };
  if (hasNoChecks(source)) return { ...result, reason: noChecksReason(testFile) };
  // FR205 (2): a test that reads .props from a component it imports but never renders can never pass.
  const unrendered = unrenderedPropsComponent(source);
  if (unrendered !== null) return { ...result, reason: unrenderedPropsReason(testFile, unrendered) };
  // FR182 (2): a test that reads project files this task may not create, and that do not exist, is turned down.
  const outside = outOfTaskPaths(testFile, source, taskFiles, exists);
  // FR185 (3): a task file is never named as out of task; a list of only task files is a checker fault and red carries on.
  if (input.outOfTask === "certain_only") {
    // FR211 (3): a missing relative import that no task owns is certain; the rest keep FR197's rules.
    const owned = (p: string): boolean => input.fileOwners?.has(p) === true || input.laterJobFiles?.has(p) === true;
    const dropped = outOfTaskDecision(testFile, outside, taskFiles, input.fileOwners).dropped;
    const imports = flaggedImportSpecifiers(testFile, source, taskFiles, exists).filter(
      (f) => outside.includes(f.path) && !owned(f.path) && !dropped.includes(f.path),
    );
    const importPaths = new Set(imports.map((f) => f.path));
    const verdict = outOfTaskVerdict(testFile, outside.filter((p) => !importPaths.has(p)), taskFiles, input.fileOwners, input.laterJobFiles);
    if (verdict.dropped.length > 0) result.outOfTaskCheckerFault = verdict.dropped;
    if (verdict.warned.length > 0) result.outOfTaskWarnings = verdict.warned;
    if (verdict.reason === null && imports.length > 0) {
      const specifiers = imports.map((f) => f.specifier);
      return { ...result, reason: missingImportReason({ testFile, source, specifiers, taskFiles, existingFiles: input.existingFiles }) };
    }
    return { ...result, reason: verdict.reason };
  }
  const decision = outOfTaskDecision(testFile, outside, taskFiles, input.fileOwners);
  if (decision.dropped.length > 0) result.outOfTaskCheckerFault = decision.dropped;
  return { ...result, reason: decision.reason };
}
