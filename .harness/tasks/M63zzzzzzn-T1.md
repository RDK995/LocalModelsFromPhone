TASK (M63zzzzzzn T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a bounded change in one branch of checkRed plus one pure helper and a new route test; not mechanical because it touches the file-guard lock bookkeeping and needs a two-task route test built from the existing pattern)

Goal:
On checkRed's FR205 (1) already-done path in server/src/jobs/jobs.ts, (1) re-lock the task's own test file when an earlier task already locked that same path, restoring the old locks if the guard/commit is refused, and (2) when the already-done run passed but guardAndCommit refused, append one line naming the guard's refusal to the passed-at-once turn-down reason. Prove both with a new route test.

Relevant Requirements:
FR251 (1), (2), (3) — .harness/requirements.md lines 5409-5449 (read them). AC250 — lines 7417-7421.
Diagnosis of the real failure: .harness/evidence/e2e/2026-11-18T02-00-42-465Z-0kjla4/diagnosis.md

Acceptance Criteria (verbatim from the milestone):
- M63zzzzzzn-AC1: Shared locked test file: a two-task job whose task 2's test_file is task 1's protected test file, where task 2 adds a passing test and every check passes (lint, typecheck, unit, whole suite, scenarios), records task_already_done, commits task 2 with the test file, leaves exactly one lock on that path holding the new file's hash with every other lock kept, and records no "Protected test file ... was changed" check or event (AC250, FR251 (1), (3)).
- M63zzzzzzn-AC2: Refusal keeps the lock and names the blocker: the same job where task 2 also changes another protected or frozen file is turned down; the shared file's lock keeps task 1's hash; the turn-down reason (and the next red message) carries the guard's violation line after the passed-at-once reason; no commit is made (AC250, FR251 (1), (2), (3)).

Where the code is (current HEAD):
- server/src/jobs/jobs.ts ~5853-5882: `if (!result.ok && result.passedAtOnce) { ... const run = ...runOnlyTaskChecks(...); if (run?.ok) { const guarded = await this.guardAndCommit(job, taskIndex, [...(serverFiles ?? [])], testFile); if (guarded.ok) {... task_already_done ...} } else if (run) {... FR233 ...; result = { ...result, reason: `${result.reason}\n${alreadyDoneCheckFailedLine(run.output, run.check)}` }; } ctx.passedAtOnceTurnDowns.add(task); }`
- guardAndCommit at ~5979 passes job.protected_tests to runGuard (server/src/jobs/taskGuards.ts), which checks every protected hash; that is why task 1's lock on the same path refuses task 2 with "Protected test file <path> was changed; it was restored."
- lockRedTest / unlockRedTest in server/src/jobs/redRules.ts ~1169; alreadyDoneCheckFailedLine in redRules.ts ~518; sha256Of is already used in jobs.ts (e.g. line ~4550 `job.protected_tests = lockRedTest(job.protected_tests, testFile, sha256Of(full))`).

Required design (decided; do not choose a different form):
(1) Inside `if (run?.ok)`, before guardAndCommit: `const previousLocks = job.protected_tests;` then, only when (job.protected_tests ?? []).some((t) => t.path === testFile) (compare exactly as lockRedTest does, by path), set `job.protected_tests = lockRedTest(job.protected_tests, testFile, sha256Of(join(worktree, testFile)))`. If guarded.ok is false, set `job.protected_tests = previousLocks` (the exact previous array, so a refused attempt leaves job.protected_tests exactly as before) and save. When the path is not already locked, behaviour is exactly as today (no new lock added).
(2) When run?.ok and guarded.ok is false: `result = { ...result, reason: `${result.reason}\n${alreadyDoneGuardRefusedLine(guarded.output)}` }`, where alreadyDoneGuardRefusedLine is a new exported pure function in redRules.ts placed next to alreadyDoneCheckFailedLine, returning exactly:
  `The task's checks were run because an earlier task already wrote one of its files and they all passed, but the file guard refused the change: ${output.trim().split("\n").map((l) => l.trim()).filter(Boolean).join(" ")}`
  The existing first line of result.reason is unchanged (it is the check_failed event detail).
Do not change runGuard, guardAndCommit's signature or body, the red-held path, the green path, any prompt, reply schema, menu phrase, check name or cap.

Tests (Red first):
Add a new route test file server/src/http/jobsRedAlreadyDoneSharedLock.test.ts modelled on server/src/http/jobsRedAlreadyDone.test.ts (same helpers / fake model / project set-up; read that file and copy its pattern). Two cases:
 (a) A two-task job (split-like) where task 1 and task 2 both have test_file e.g. src/Thing.test.ts; task 1 runs red then green and is committed (so job.protected_tests holds task 1's lock on that path); task 2's red reply adds a new passing test to the same file and the code is already there, every check passes. Assert: a task_already_done event; a task 2 commit whose changed files include the test file; job.protected_tests has exactly one entry for that path, its sha256 equals the sha256 of the committed file content (not task 1's hash), and every other entry is still present; no job.checks entry and no event whose output/detail contains "Protected test file" and "was changed".
 (b) Same set-up, but task 2's red reply also changes another protected file (e.g. a second test file locked by task 1, or a frozen file). Assert: no task_already_done; no new commit for task 2 (HEAD unchanged from after task 1); the shared path's lock still has task 1's hash and job.protected_tests deep-equals what it was before task 2's attempt; the turn-down reason (the check_failed event detail is first line only — so check the reason surfaced to the worker on the next red message / the red result reason, using whatever the existing tests use to read the next red message, e.g. the next model request's text) contains the line starting "The task's checks were run because an earlier task already wrote one of its files and they all passed, but the file guard refused the change:" and that line names the other file, placed after the passed-at-once reason line.
Also add a small unit test for alreadyDoneGuardRefusedLine in the existing redRules unit test file if one exists (find it, e.g. server/src/jobs/redRules.test.ts); adding a new test is allowed, editing existing expect lines is not.
See test (a) fail before the jobs.ts change (record the failing output) and pass after.

Test command for this task:
cd server && bun test src/http/jobsRedAlreadyDoneSharedLock.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsRedPartlyDone.test.ts src/jobs/redRules.test.ts
(drop src/jobs/redRules.test.ts from the command if that file does not exist and you put the unit test elsewhere; name the file you used.)

Relevant Files:
- server/src/jobs/jobs.ts (checkRed already-done branch ~5853-5882; guardAndCommit ~5979)
- server/src/jobs/redRules.ts (lockRedTest ~1169, alreadyDoneCheckFailedLine ~518)
- server/src/jobs/taskGuards.ts (runGuard; read-only)
- server/src/http/jobsRedAlreadyDone.test.ts, jobsRedAlreadyDoneServerFiles.test.ts, jobsRedPartlyDone.test.ts (patterns; read-only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts
- server/src/http/jobsRedAlreadyDoneSharedLock.test.ts (new)
- the redRules unit test file (new test cases appended only), e.g. server/src/jobs/redRules.test.ts

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzn-rules.txt and follow every line.
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Add a short FR251 (1) / FR251 (2) comment at the change, in the style of the surrounding FR205/FR233 comments.

Return:
- Summary
- Files changed
- Tests run (commands, pass/fail counts, exit status; include the red failing output of test (a) before the fix)
- Typecheck result
- planReplay + redReplay counts
- Unresolved issues
