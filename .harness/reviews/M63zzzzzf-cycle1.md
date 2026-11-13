# M63zzzzzf review, cycle 1

Verdict: CHANGES REQUIRED
Diff reviewed: `git diff dfb634b3 HEAD` (production: jobs.ts, planAccept.ts, splitScenarioPlace.ts, taskPlan.ts, taskPlanDerive.ts, taskPlanScenarioFiles.ts; tests: jobsPlanJobWideChecks.test.ts new, 8 existing test files changed).

## Validation (re-run by reviewer)

Full output: `.harness/evidence/M63zzzzzf-review.log`.

| Run | Result |
|---|---|
| `bun run typecheck` (server/) | exit 0 |
| G1 (recorded group 1, 8 files) | 125 pass, 0 fail, 343 expect |
| G2 (recorded group 2, 8 files, incl. gateCorpus + planReplay) | 215 pass, 0 fail, 550 expect; replay "accepted 40 of 180", no accepted id lost |
| G3 (HTTP plan/split tests NOT in the recorded groups: jobsPlanScenarioFiles, jobsPlanSharedScenario, jobsPlanDerive, jobsPlanFillTestFile, jobsSplitNewTest, jobsSplitNoScenarios, jobsSplitReplay04, jobsPlanPlaceholderTsconfig) | **29 pass, 6 fail** |
| Same G3-failing files at baseline dfb634b3 (separate worktree) | 21 pass, 1 fail (only `jobsPlanScenarioFiles.test.ts` M63zzzg-AC3 (d) fails at baseline) |

So five tests that pass at the baseline fail at HEAD.

## Acceptance criteria

Acceptance Criterion:
M63zzzzzf-AC1 - HTTP-route tests with a stub model show a plan (or split) whose check or scenario needs another task's file in the same job accepted with no send-back and nothing moved to the last task; each per-task-ownership check/repair/send-back removed, relaxed or kept listed with file and reason.

Implementation Evidence:
server/src/jobs/planAccept.ts (gateSharedScenariosLate, carryCheckedFilesWithMovedScenarios, placeSplitScenarios no longer called; FR193 (3) goal refusal removed; split file check against the job's files); taskPlan.ts validatePlan `jobFiles`; taskPlanDerive.ts (FR182 (3) strip removed, commandUsable job-wide); taskPlanScenarioFiles.ts (no moves); jobs.ts:3544 threads `jobFiles(job)`. Inventory: .harness/evidence/M63zzzzzf-T1-inventory.md section A (13 sites).

Test Evidence:
server/src/http/jobsPlanJobWideChecks.test.ts:125, :141, :152, :163, :175 - all pass in G1.

Result:
PASS

Acceptance Criterion:
M63zzzzzf-AC2 - A plan check that needs a file outside the job is still turned down as today.

Implementation Evidence:
planAccept.ts split check (`job = [...parentTaskFiles, ...jobFiles]`), validatePlan `jobFiles`, derive `jobFiles`. In split mode these count the failing task's own files as the job's, but jobs.ts:3152 replaces the failing task with the sub-tasks, so a file only the failing task listed is outside the job once the split is used (see F2).

Test Evidence:
jobsPlanJobWideChecks.test.ts:194, :208, :219 pass. But jobsSplitNewTest.test.ts:151 (M51zzn-AC1) now fails: a split sub-task running the uncommitted, parent-only `src/shout.test.ts` that no sub-task lists keeps its command instead of having it replaced as before.

Result:
FAIL

Acceptance Criterion:
M63zzzzzf-AC3 - Changed existing assertions and relabelled corpus cases are only per-task-ownership ones, each listed; FR221 gate corpus passes; plan replay keeps every accepted id; typecheck and focused tests pass with counts recorded.

Implementation Evidence:
Inventory section B lists 19 changed assertions in 8 files; reviewed each diff hunk, all are per-task ownership. Corpus unchanged.

Test Evidence:
gateCorpus and planReplay pass (G2); typecheck exit 0. But five existing tests that assert the removed behaviour (or the F2 case) now fail and are neither updated nor listed (F1). The focused tests do not all pass.

Result:
FAIL

## Findings

Severity:
BLOCKER

Problem:
Five existing HTTP tests that pass at baseline dfb634b3 fail at HEAD. They were left out of the recorded validation groups, so none was updated or listed in inventory section B:
- server/src/http/jobsPlanSharedScenario.test.ts:127 (M63zzz-AC3 (a): expects `[[], [S]]` and one plan_normalised event)
- server/src/http/jobsPlanSharedScenario.test.ts:150 (M63zzz-AC3 (b): same for a split)
- server/src/http/jobsPlanScenarioFiles.test.ts:134 (M63zzzg-AC3 (a): expects scenarios moved to task 2)
- server/src/http/jobsSplitNoScenarios.test.ts:175 (M63zzzzv-T2 FR218 (2): expects one plan_scenarios_moved event)
- server/src/http/jobsSplitNewTest.test.ts:151 (M51zzn-AC1: expects the sub-task's command replaced with "")
Also jobsPlanScenarioFiles.test.ts:176 (M63zzzg-AC3 (d)) fails both at baseline and at HEAD, and its expected move is an ownership move as well.

Evidence:
.harness/evidence/M63zzzzzf-review.log, sections "== G3" and "== BASELINE dfb634b3".

Why it matters:
AC3 needs the focused tests to pass and every changed assertion listed. The owner's rule allows only per-task-ownership assertions to change, as a listed class. Tests left failing are neither allowed under that rule nor reported to the owner. The milestone's recorded "0 fail" came from groups that skipped the HTTP tests for the very code that was changed.

Suggested correction:
The first four check the FR170 / FR177 / FR218 (2) moves this milestone removes. They belong to the per-task-ownership class: update them the same way as the unit-test counterparts and add each to inventory section B, with M63zzzg-AC3 (d) noted as already failing at baseline. Fix the M51zzn-AC1 case through F2 rather than by changing its assertion; it should pass unchanged. Add every HTTP plan/split test file (`grep -lE "acceptPlanReply|task_splits|plan_normalised|plan_scenarios_moved" src/http/*.test.ts`) to the recorded validation groups and record the counts.

Severity:
IMPORTANT

Problem:
In split mode, the files counted as the job's include the failing task's own files (`parentTaskFiles` in planAccept.ts's split check, and `jobFiles(job)` taken at jobs.ts:3544 before the splice at jobs.ts:3152). Once the split is used, the failing task is replaced by its sub-tasks. A file that only the failing task listed, and that no sub-task lists, is then outside the job. Even so, the new code accepts it in validatePlan, in derive's `commandUsable`, and in the goal check. Example: M51zzn-AC1 (jobsSplitNewTest.test.ts:144-157). Sub-task 1 runs `bun test src/shout.test.ts`. That file is untracked, only the parent lists it, and the split resets the worktree. The command used to be replaced with ""; now it is kept, so the sub-task's test runs a file that will not exist and that the sub-task may not create (outside the job under M63zzzzze's guards).

Evidence:
server/src/jobs/jobs.ts:3544 (`jobFiles: jobFiles(job)`) with jobs.ts:259-261 and :3151-3152; server/src/jobs/planAccept.ts split block (`const job = [...(ctx.parentTaskFiles ?? []), ...(ctx.jobFiles ?? [])]`); server/src/jobs/taskPlan.ts `jobFiles` set; server/src/jobs/taskPlanDerive.ts derivePlanFields `jobFiles`.

Why it matters:
FR224 / AC2: a check needing a file outside the job must still be turned down as today. A sub-task can now be accepted with a unit test it can never make pass, which ends in a stuck task in the real app.

Suggested correction:
For the job-wide relaxation in split mode (validatePlan / derive `jobFiles`), pass the files the job will have after the splice: every other task's files (`job.plan.tasks` except `index`). The sub-tasks' own files are already in the union. Keep the failing task's files only for the existing "Task N names the file ... not one of the failing task's files" listing check. Then M51zzn-AC1 passes unchanged. Optionally add a jobsPlanJobWideChecks case for "a test file only the failing task listed, not given to any sub-task, is still replaced".

Severity:
OPTIONAL

Problem:
`movedDetail` is no longer used; its only caller (the gateSharedScenariosLate event) was removed.

Evidence:
server/src/jobs/planAccept.ts:70

Why it matters:
Dead code in a file this milestone made smaller. It joins the unused exported helpers already noted in follow_ups.

Suggested correction:
Delete `movedDetail`, or list it with the other removal candidates in follow_ups.
