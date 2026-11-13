TASK M63zzzzze-C1 (fix cycle 1; tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: a bounded widening of one already-done trigger at one call site plus test changes in a test file this milestone added, with a clear HTTP-test oracle; F2 is a wording-only prompt change folded in)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzze-rules.txt first and follow it exactly (never commit; focused tests only, each group its own foreground call from server/; never contact 127.0.0.1:7789; never start the driver; the existing-assertion class).

Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzze-cycle1.md — read findings F1 and F2 there.

Goal:
(F1) A later task whose work an earlier task of the same job already did goes the existing already-done path even when the earlier task does not LIST the file it changed. (F2) The refactor-stage prompt lists the files the refactor gate accepts.

Relevant Requirements:
FR224 / AC223 ("a task whose work an earlier task already did goes the existing already-done path (FR216, FR220)"; "a task's red test still having to fail first"), FR205 (1) (already-done: checks run once via checkOnlyTaskPasses, guardAndCommit with the red test file, task_already_done event "task N: its checks already pass after an earlier task's commit; nothing to build; the new test is kept"). Text: .harness/requirements.md lines 3907-3925 (FR205) and 4566-4573 (FR224).

Acceptance Criteria:
- F1-a: In server/src/jobs/jobs.ts at the FR205 (1) block (~4802-4816, `const earlier = earlierTaskListsFile(job.plan!.tasks, taskIndex);`), the trigger also fires when a file changed by this job's earlier tasks' commits (i.e. changed between the job's base commit / the commit the job's first task started from, and the worktree HEAD at the time this task's red stage runs — find how the job records its base; e.g. a `git diff --name-only <base> HEAD` in the worktree, or the per-task commit records if the job keeps them) is one of THIS task's files (compare with pathKey as earlierTaskListsFile does). Everything after the trigger stays exactly as today: `testFile !== ""`, `checkOnlyTaskPasses` must pass, `guardAndCommit(job, taskIndex, [], testFile)` must succeed, same task_already_done event/detail. Keep `earlierTaskListsFile` in redRules.ts and its semantics unchanged (gate corpus replays it); if you add a pure helper (e.g. `earlierTasksChangedFile(changed: readonly string[], ownFiles: readonly string[]): boolean`) put it in redRules.ts next to it with a JSDoc naming FR224 and give it a small unit test in a NEW test file or new test() block. Only uncommitted red-test file changes of this task must not count (only committed changes from earlier tasks).
- F1-b: In server/src/http/jobsJobWideFiles.test.ts (new in this milestone, so its assertions may change freely), the test "M63zzzzze-AC2 (a)" setup (task 1's green writes task 2's src/b.ts, a file task 1 does not list) must now assert the already-done path for task 2: a task_already_done event with today's detail, no green stage for task 2, job reaching the same end state jobsJobWideFiles "M63zzzzze-AC2 (b)" asserts. Rename the test to describe that (keep the "M63zzzzze-AC2" prefix).
- F1-c: Add a separate test in the same file proving "a task's own red test still has to fail first": a non-first task whose red test passes at once while NO earlier task changed or lists any of its files (e.g. a test that passes without any code) is still turned down with today's wording "Red stage: the new test passed before any code was written" and has no task_already_done event.
- F2: In jobs.ts refactor prompt (~4168-4190; it currently lists `task.files` and says edits go in "one of the task's files"), list `jobFiles(job, task)` (the same list the refactor gate at ~4223 accepts) and adjust the wording to match (e.g. "one of this job's files"). Do NOT change the refusal wording in workerTurn.ts:134 or taskGuards.ts:98 (stays "is not one of this task's files" — the review says leave it).
- No existing assertion that existed at 2c416496 changes. If one fails because of this change, STOP and return BLOCKED naming the test (owner decision) — unless it is strictly in the per-task-ownership class in the rules file, in which case list it (file, line, old, new, why).

Relevant Files:
- server/src/jobs/jobs.ts (FR205 (1) block ~4800-4816; refactor prompt ~4168-4190; jobFiles helper ~255; checkOnlyTaskPasses; guardAndCommit; how the job/worktree base commit is recorded)
- server/src/jobs/redRules.ts:1050-1056 (earlierTaskListsFile)
- server/src/http/jobsJobWideFiles.test.ts (new this milestone), server/src/http/jobsRedAlreadyDone.test.ts (pattern for already-done assertions), server/src/jobs/alreadyDoneNeedsRed.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts (adding a helper only; earlierTaskListsFile unchanged)
- server/src/http/jobsJobWideFiles.test.ts
- a new unit test file server/src/jobs/earlierTasksChanged.test.ts (or a new test() block in server/src/jobs/redRules.test.ts)
- .harness/evidence/M63zzzzze-C1-worker.log (optional)
- NOT any other file; not workerTurn.ts, taskGuards.ts, gate-corpus fixtures, taskPlan*.ts, planAccept.ts.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Never commit/stash/reset/switch branch.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each line its own foreground call; record bun summary lines verbatim):
- bun test src/http/jobsJobWideFiles.test.ts
- the new unit test file (or G9 if you used redRules.test.ts)
- G7 (includes jobsRedAlreadyDone.test.ts), G5 split as G5a = the 5 src/jobs files and G5b = the 3 src/http files (alreadyDoneNeedsRed, jobsRedTestShape), G8b (jobsRefactor.test.ts), G1 (gate count and replay lines must match .harness/evidence/M63zzzzza-review.log verbatim), TC

Return:
- Summary
- Files changed
- Tests run (each command and its summary lines verbatim)
- Test result
- Any existing-assertion change (expected: none)
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): F1-a, F1-b, F1-c done and verified (all focused groups pass, G1 gate lines identical, TC 0, files in the allowed list, no existing assertion changed; verifier .harness/evidence/M63zzzzze-C1-verifier.log). That work is STILL IN THE WORKING TREE, uncommitted — keep it, build on it, do not redo it. FAILED on: (1) F2 only half done — the refactor prompt file list uses jobFiles(job, task) (jobs.ts ~4168, ~4188), but the edit-action sentence in the refactor block at jobs.ts ~4180 still reads "replaces the text `search` in one of the task's files"; (2) nothing tests F2; (3) F1-b's AC2 (a) test does not directly assert that no green stage ran for task 2.

Escalated: tier (Mid attempt 3 falsified by the verifier on F2 wording and missing F2/F1-b assertions)

Remaining for this attempt:
- jobs.ts refactor block (~4168-4192): every wording that tells the model which files it may edit says the job's files (e.g. "one of this job's files"), consistent with the gate. Leave server/src/jobs/taskRefactor.ts, workerTurn.ts and taskGuards.ts unchanged (outside the allowed files / refusal wording stays as today).
- Add an assertion (new test() block, in server/src/http/jobsJobWideFiles.test.ts, or in a new test file server/src/http/jobsRefactorJobFiles.test.ts if that is simpler) that the refactor-stage prompt sent to the model for task 2 lists a file only task 1 lists (e.g. by inspecting the fake model's recorded request for the refactor step, following how jobsRefactor.test.ts inspects prompts) and contains "this job's files".
- In "M63zzzzze-AC2 (a)", assert directly that task 2 had no green stage (e.g. no green-stage event/model call for task 2 — use whatever events/records the job keeps, as jobsRedAlreadyDone.test.ts does).
- Re-run: jobsJobWideFiles (and the new file if any), G8b, G5b, G1, TC. Same return format.
