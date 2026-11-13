# M63zzzzze review, cycle 1

Verdict: CHANGES REQUIRED

Diff: `git diff 2c41649686c0e8d3c4d386806be4a6abce58b676 HEAD` (branch m63zzzzze-job-wide-files).
Validation log: `.harness/evidence/M63zzzzze-review.log`

## Validation run by reviewer (from server/, each its own foreground call)

| Group | Result |
|---|---|
| src/http/jobsJobWideFiles.test.ts (new) | 5 pass, 0 fail, 19 expect, 1 file |
| G1 (includes FR221 gateCorpus) | 206 pass, 0 fail, 491 expect; gate count and replay score lines (15) identical to `.harness/evidence/M63zzzzza-review.log` |
| G2 | 118 / 0 / 253 |
| G3 | 109 / 0 / 260 |
| G4 | 174 pass, 7 fail (the known redTaskFileImport seven, same added `bun:test` import line), 273 expect |
| G5a | 68 / 0 / 2243 |
| G5b | 11 / 0 / 130 |
| G6 | 33 / 0 / 251 |
| G7 | 30 / 0 / 210 |
| G8a | 20 / 0 / 125 |
| G8b | 21 / 0 / 96 |
| G9 | 14 / 0 / 460 |
| G10 | 36 / 0 / 255 |
| G11 | 40 / 0 / 212 |
| R | 23 / 0 / 2003 |
| TC | `tsc --noEmit` exit 0 |

G1-G8 total: 790 pass, 7 known fail (the same as before the milestone; the new file is run separately).

## Acceptance criteria

Acceptance Criterion:
M63zzzzze-AC1: Tests driving a job over the job HTTP routes show a later task's edit of a file an earlier task of the same job owns allowed and its read of it treated as its own, and an edit of a file outside the job's allowed files refused as today.

Implementation Evidence:
server/src/jobs/jobs.ts `jobFiles(job, ownFirst?)` (~255); green/single edit gate `editable` (~3695); refactor edit gate (~4223); post-refactor guard (~4293); guardAndCommit guard (~4893); checkRed and redEditHandled pass `taskFiles: jobFiles(job, task)` with same-job `fileOwners` removed (~4729-4775).

Test Evidence:
server/src/http/jobsJobWideFiles.test.ts "M63zzzzze-AC1 (a, b)" (task 2 edits task 1's src/greet.ts, applied on disk; src/other.ts refused with today's wording; task 2's red test reads greet.ts without send-back) and "M63zzzzze-AC1 (a)"; reviewer run 5/0.

Result:
PASS

Acceptance Criterion:
M63zzzzze-AC2: A task's own red test still has to fail before its work begins; a task whose work an earlier task already did ends on the existing already-done path (FR216, FR220).

Implementation Evidence:
Red stage still writes only the test file (jobs.ts ~3697); already-done trigger unchanged: `earlierTaskListsFile` (redRules.ts:1052) at jobs.ts:4807.

Test Evidence:
"M63zzzzze-AC2 (b)" proves already-done when the earlier task LISTS the same file. "M63zzzzze-AC2 (a)" drives a case where task 1 already wrote task 2's src/b.ts (task 2's work, now allowed by this milestone) and asserts task 2 is turned down with no task_already_done, i.e. a task whose work an earlier task already did does NOT end on the already-done path. See F1.

Result:
FAIL

Acceptance Criterion:
M63zzzzze-AC3: Changed existing assertions and relabelled corpus cases are only ones that check exactly per-task ownership, each listed in Evidence; the FR221 gate corpus test passes; server typecheck and the focused tests pass with counts recorded.

Implementation Evidence:
Only two existing tests changed: server/src/http/jobsRedOutOfTaskWarning.test.ts AC196 (b) (config/owned.json is listed by `otherTask`, task 2 of the same plan, line 79) and server/src/http/jobsRedTestShape.test.ts FR182 (vite.config.ts and src/main.tsx listed by tasks 2 and 3 of the same plan, lines 251-253). Both are per-task ownership and both are listed in the milestone Evidence. No diff under server/fixtures/ or server/scripts/.

Test Evidence:
gateCorpus in G1 passes with identical gate lines; TC exit 0; all focused groups as above, only the 7 known failures.

Result:
PASS

## Findings

### F1

Severity:
IMPORTANT

Problem:
This milestone lets an earlier task edit a later task's file, so an earlier task can now do a later task's work. But the already-done trigger still needs an earlier task to LIST one of the later task's files (`earlierTaskListsFile`, server/src/jobs/redRules.ts:1052-1055, used at server/src/jobs/jobs.ts:4807). When the earlier task did the work through a file it does not list, the later task's red test passes at once. It is refused on every attempt and the job ends stuck. The new test "M63zzzzze-AC2 (a)" in server/src/http/jobsJobWideFiles.test.ts sets up exactly this case (task 1's green stage writes task 2's src/b.ts). It asserts the refusal and `task_already_done == []`, so the test locks in the stuck outcome.

Evidence:
server/src/jobs/jobs.ts:4800-4816; server/src/jobs/redRules.ts:1052-1055; server/src/http/jobsJobWideFiles.test.ts "M63zzzzze-AC2 (a)".

Why it matters:
FR224, AC223 and M63zzzzze-AC2 all say "a task whose work an earlier task already did goes the existing already-done path". The milestone makes this case reachable for the first time, and the result is a stuck job, which is the failure FR224 was agreed to remove. The test titled AC2 (a) also does not prove "red must fail first" on its own terms: it uses a test that passes because the work was really done, not a test that passes without any work.

Suggested correction:
Preferred: widen the already-done trigger to cover job-wide edits deterministically. For example, also accept it when an earlier task's commit in this job changed one of this task's files. This keeps the FR205/FR220 guard against tests that pass without any work, and still requires `checkOnlyTaskPasses` and `guardAndCommit`. Then:
1. Change AC2 (a) to assert `task_already_done` for this case.
2. Add a separate test proving "red must fail first" with a red test that passes when no earlier task did any work (for example, a test that passes without any code).

Alternative: if the owner wants to keep the listed-file trigger, record that decision and its stuck consequence in the requirements and milestone Evidence. This is an owner decision because it narrows FR224's wording. The task packet (.harness/tasks/M63zzzzze-T1.md item (e)) told the worker to keep the trigger exactly, so the gap came from planning, not from the worker.

### F2

Severity:
OPTIONAL

Problem:
The refactor-stage edit gate now accepts any job file (jobs.ts ~4223). Its prompt still lists only `task.files` and tells the model edits go in "one of the task's files" (jobs.ts ~4168-4190). Separately, the refusal for an out-of-job edit reads `is not one of this task's files (<the job's file list>)` (workerTurn.ts:134; taskGuards.ts:98).

Evidence:
server/src/jobs/jobs.ts:4168-4190; server/src/jobs/workerTurn.ts:134; server/src/jobs/taskGuards.ts:98

Why it matters:
The refactor prompt and the refactor gate disagree, and the refusal names "this task" while listing the whole job's files.

Suggested correction:
Pass `jobFiles(job, task)` to the refactor prompt's file list and edit forms. Leave the refusal wording "as today" for now (AC1). Change it to "this job's files" only with owner agreement, in a later milestone.
