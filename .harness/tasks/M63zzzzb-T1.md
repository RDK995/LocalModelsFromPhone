TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new pure decision rule with several cases; ordinary implementation, test oracle clear.

Goal:
Add the certain-only out-of-task rule as a new pure step `outOfTaskVerdict` in server/src/jobs/redTestShape.ts and an opt-in `outOfTask: "certain_only"` option (plus `laterJobFiles`) on `redContentCheck` in server/src/jobs/redContent.ts, so that with the option a red test is turned down for out-of-task reads only when that is certain, and every other flagged path is returned as a warning. Without the option, everything behaves exactly as today.

Relevant Requirements:
- FR197 (1), (2), (5): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3579-3606 (read them).
- AC196 (a)-(c): requirements.md lines 5276-5283.
- Milestone criteria M63zzzzb-AC1, -AC2 (pure-function level), -AC3: .harness/milestones.md section "## M63zzzzb —".

Design (decided; implement this):
1. In redTestShape.ts add (exported):
   export function outOfTaskVerdict(
     testFile: string,
     flagged: readonly string[],
     taskFiles: readonly string[],
     owners?: ReadonlyMap<string, number>,        // path key -> 1-based task number of another task in the plan (as today)
     laterJobFiles?: ReadonlyMap<string, number>, // path key -> 1-based job number of a later job in the feature plan
   ): { reason: string | null; dropped: string[]; warned: string[] }
   - `dropped`: exactly what outOfTaskDecision(testFile, flagged, taskFiles, owners).dropped would be (the task's own files; feeds the unchanged out_of_task_checker_fault event). Reuse outOfTaskDecision / splitOutOfTaskPaths rather than copying them.
   - Every remaining flagged path p is "certain" when ANY of:
     (a) projectPath(p, ...) (server/src/jobs/projectPath.ts — read it) is refused with kind "climbs_out" or "absolute_outside" — judge relative to the test file's folder where the existing code does (see how outOfTaskPaths / importCandidate / resolveSpecifier treat "../" specifiers), and also from the root; a path that climbs out of the project from either reading is certain;
     (b) its canonical key (pathKey / projectPath) is a key of `owners` and is not one of this task's files (compare canonically);
     (c) its canonical key is a key of `laterJobFiles` and is not one of this task's files.
     A path that, read from the project root, from the test file's folder, or as a bare name next to the test file (or a bare name equal to the base name of one of this task's files), resolves to one of this task's files is NEVER certain, even if (b)/(c) would match.
   - Every remaining path that is not certain goes to `warned` (in input order, no repeats).
   - `reason`: null when no certain path; otherwise exactly outOfTaskReason(testFile, certain, taskFiles, owners) when no certain path came from (c); when some did, the same text with " (they belong to job N)" (job numbers joined ", job " like the task bracket) inserted right after the task bracket (or right after "may not create" when there is no task bracket), before the final ". Test only this task's files: ...". Do NOT change outOfTaskReason itself; build the job bracket in the new code.
2. In redContent.ts: redContentCheck input gains optional `outOfTask?: "certain_only"` and `laterJobFiles?: ReadonlyMap<string, number>`; RedContentResult gains optional `outOfTaskWarnings?: string[]` (present only when non-empty). With `outOfTask === "certain_only"` the FR182 step uses outOfTaskVerdict instead of outOfTaskDecision; `dropped` still sets outOfTaskCheckerFault exactly as today; `warned` sets outOfTaskWarnings; `reason` is the verdict's reason. Without the option, the existing code path is byte-identical in behaviour.

Acceptance Criteria:
- New test file server/src/jobs/redOutOfTaskCertain.test.ts (bun:test, same style as src/jobs/redTestShape.test.ts) proves, for outOfTaskVerdict AND through redContentCheck with outOfTask "certain_only":
  * a path climbing out of the project turns the test down with outOfTaskReason's text;
  * a path owned by another task (owners) turns it down with " (they belong to task N)";
  * a path in laterJobFiles turns it down with " (they belong to job N)" and otherwise outOfTaskReason's text;
  * this task's own file under several spellings ("./x", "/x", from the test folder, bare base name) is never turned down even when also listed in owners/laterJobFiles;
  * an unowned missing path, a literal that may not be a path (e.g. a plain word with a dot such as "v1.2" or "user.name" that outOfTaskPaths flags — find one that it really flags), and names resolving to a task file from the root, the test's folder, and bare next to the test are not turned down and appear in warned / outOfTaskWarnings, and reason is null when nothing else fails;
  * without the option, redContentCheck on the same inputs gives today's result (the unowned missing path is turned down), and outOfTaskWarnings is absent.
- Every existing test in group 1 passes with no edits to any existing test file.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/redTestShape.ts (outOfTaskPaths ~156, splitOutOfTaskPaths ~178, outOfTaskReason ~190, outOfTaskDecision ~208, helper importCandidate/literalCandidate/resolveSpecifier above)
- server/src/jobs/redContent.ts
- server/src/jobs/projectPath.ts
- Existing tests to read for style and to keep passing: server/src/jobs/redTestShape.test.ts, redTestShapeDotSlash.test.ts, redTestShapeBareName.test.ts, redContent.test.ts, projectPath.test.ts

Files Allowed To Change:
- server/src/jobs/redTestShape.ts
- server/src/jobs/redContent.ts
- server/src/jobs/redOutOfTaskCertain.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- outOfTaskPaths, splitOutOfTaskPaths, outOfTaskReason, outOfTaskDecision: signatures and behaviour unchanged.
- Do not edit any existing test file. Do not weaken tests.
- No new dependencies. Red, green, refactor: write the new test first and see it fail.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Leave other uncommitted files in the tree alone (e.g. server/src/jobs/orkerTurn.ts is not yours; if typecheck fails only because of it, report that).
- Run tests in the foreground only, never backgrounded.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redOutOfTaskCertain.test.ts src/jobs/redTestShape.test.ts src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/projectPath.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
