TASK (M63zzzzzzn T1b, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: test-only addition to an existing route test file; needs investigation of which route can make the guard see another frozen/protected file changed)

Goal:
Add one more case to server/src/http/jobsRedAlreadyDoneSharedLock.test.ts that proves M63zzzzzzn-AC2 with the trigger the criterion names — task 2 also changes ANOTHER protected or frozen file — and tighten case (a) so it shows every other lock is kept. Production code is already done (commit 5d5f1471) and must not change.

Relevant Requirements:
FR251 (1), (2), (3) — .harness/requirements.md lines 5409-5449. AC250 — lines 7417-7421.

Acceptance Criteria (verbatim):
- M63zzzzzzn-AC1: Shared locked test file: a two-task job whose task 2's test_file is task 1's protected test file, where task 2 adds a passing test and every check passes (lint, typecheck, unit, whole suite, scenarios), records task_already_done, commits task 2 with the test file, leaves exactly one lock on that path holding the new file's hash with every other lock kept, and records no "Protected test file ... was changed" check or event (AC250, FR251 (1), (3)).
- M63zzzzzzn-AC2: Refusal keeps the lock and names the blocker: the same job where task 2 also changes another protected or frozen file is turned down; the shared file's lock keeps task 1's hash; the turn-down reason (and the next red message) carries the guard's violation line after the passed-at-once reason; no commit is made (AC250, FR251 (1), (2), (3)).

What is already known (from T1 and its verifier):
- The existing case (b) at ~line 149 trips the guard with a newly skipped test inside the shared file. Keep it, but rename its title so it does not say "another file changed" (e.g. "the guard refuses (a newly skipped test)"). Do not change any of its expect lines.
- A red-stage `edit` action cannot touch another file: jobs.ts ~4210 makes the editable list [testFile]; workerTurn.ts ~131-134 rejects other paths; redRules.ts ~427 "Red stage: only the test file ... may change, but ... also changed" undoes other-file changes found after the attempt.
- So the realistic way another frozen/protected file reaches the guard on the already-done path is a change made WHILE the checks run (FR205 (1) runOnlyTaskChecks runs lint, typecheck, unit, whole suite and scenarios before guardAndCommit), e.g. the new test in the shared file, when run, appends a harmless comment line to the frozen step file features/steps/shout.steps.ts (frozen at approval: job.frozen_checks), or to another protected test file. Investigate whether this reaches runGuard (server/src/jobs/taskGuards.ts) and is refused with a frozen/protected-file violation. Other routes that make task 2 change another protected/frozen file are fine if they go through the real server code (no stubbing of jobs.ts internals); a fake-model reply may be a function (see `replies` in the file) if that helps.

New case (c), required assertions: no task_already_done; HEAD unchanged from after task 1 (no task 2 commit); the shared path's lock keeps task 1's hash (sha of ANN_TEST) and job.protected_tests deep-equals its value before task 2's attempt; the next worker red request carries the GUARD_LINE text after "passed before any code was written", and that line names the other file's path (frozen or protected) and the guard's violation wording for it.
Case (a) tightening (add assertions only, do not edit existing expect lines): job.protected_tests entries for paths other than the shared file deep-equal the same entries captured after task 1's commit (capture as case (b) does).

If you show, with concrete evidence (file:line and the observed run output), that no real route lets task 2 change another protected or frozen file and still reach the guard on the already-done path, do not fake it: return BLOCKED with that evidence instead of case (c).

Test command for this task:
cd server && bun test src/http/jobsRedAlreadyDoneSharedLock.test.ts src/http/jobsRedAlreadyDone.test.ts

Relevant Files:
- server/src/http/jobsRedAlreadyDoneSharedLock.test.ts (the file you change)
- server/src/jobs/jobs.ts (checkRed already-done branch ~5853-5895; guardAndCommit ~5990; read-only)
- server/src/jobs/taskGuards.ts (runGuard and violation text; read-only)

Files Allowed To Change:
- server/src/http/jobsRedAlreadyDoneSharedLock.test.ts

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzn-rules.txt and follow every line.
- Production code is unchanged in this task. This is a test written against already-built behaviour, so the new case is expected to pass when written; if it fails, report why (it may expose a real gap) rather than changing production code.
- Do not weaken tests.

Return:
- Summary (including which route made the guard see the other file, and the guard's exact violation text)
- Files changed
- Tests run (commands, counts, exit status)
- Typecheck result
- planReplay + redReplay counts
- Unresolved issues
