# Diagnosis: run 2026-11-18T02-00-42-465Z-0kjla4 (e2e-list-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

There are two traps in this run, and one cause behind both.

**Trap 1: the failure that ended the run.** Job 3 ("Remove item logic", job 827a5a4c) got stuck on task 2 ("Implement the click handler in ListScreen.tsx to remove the specific clicked item ..."). All 5 attempts were turned down with "Red stage: the new test passed before any code was written". The job hit its attempt cap and the feature paused.

Timeline from the job record:
- The planner first made one task: add the delete button and make it remove the item. After 3 failed attempts it was split in two at 02:52. Task 1 was "add the delete button plus tests", task 2 was "make clicking it remove the item plus tests". Both tasks use the same test file, `src/ListScreen.test.tsx`.
- Task 1 (attempt 4) held red, passed green and was committed as `2746a0f` at 02:54. That commit already included the click-to-remove behaviour, because the earlier unsplit attempts had written it.
- Task 2, every attempt (02:58, 03:00, 03:02, 03:04, 03:07): the worker added removal tests to `src/ListScreen.test.tsx`. They passed at once, which is correct, because the code was already there. The server's "already done" path (FR205 (1)) then ran the task's own checks and **every one passed**: lint, typecheck, `bun test src/ListScreen.test.tsx`, the whole `bun test`, and the scenario "Verify clicking delete removes the item". Then the file guard turned it down: "Protected test file src/ListScreen.test.tsx was changed; it was restored." Because the guard said no, the task fell back to the plain "passed before any code was written" turn-down. The worktree was reset and the attempt was used up.

**Trap 2: the helped answer.** At 03:02 (task 2, after attempt 3) the worker asked: "How should we handle the test failure where the test passed before the code was written?" The stand-in chose option 0: "Rewrite the test to strictly assert the item is gone and the delete button is present, ensuring it fails on the original code." That cannot work. The code the test checks is already committed, so no honest test of "clicking delete removes the item" can fail before task 2 writes code. Attempts 4 and 5 failed in exactly the same way.

## Why

This is a code fault in the server, not a bad model answer. The worker's tests and the app code were right: every check passed.

In `server/src/jobs/jobs.ts`, `checkRed` handles a red test that passed at once. When an earlier task listed or changed this task's files and `runOnlyTaskChecks` passes, it calls `guardAndCommit(job, taskIndex, serverFiles, testFile)`. `guardAndCommit` adds `testFile` to the task's own files, but it still passes the whole `job.protected_tests` list to `runGuard` (`server/src/jobs/taskGuards.ts:87`). That list holds the lock task 1's red stage put on that same path, with task 1's file hash. `runGuard` compares every protected file's hash with no exception for the task's own test file. So any new test written into a shared test file breaks the hash, and the guard rejects the commit every time.

The normal red-held path does not hit this, because `lockRedTest` replaces the earlier lock on the same path with the new hash before green's guard runs. The already-done path calls the guard before any re-lock. So the server reaches "already done" only when the task's test file is not already protected. After a task split, where both halves share one test file, that is never true.

The helped question only came up because of this loop. The stand-in's answer was the textbook choice for a real passed-at-once failure, but here the test was not weak: the work was already done. No answer the stand-in could give would have got past the guard, short of stopping the job.

Secondary point, not the cause: the split put task 1's goal ("add the button") ahead of code that earlier unsplit attempts had already written for both halves. That is expected after a split, and it is exactly the case the already-done path is meant to absorb.

## Proposed fix

One code fix covers both traps. It is deterministic, with no prompt change.

1. **Code: let the already-done path re-lock the task's own shared test file before the guard runs** (`server/src/jobs/jobs.ts`, `checkRed`, the `if (run?.ok)` branch). Before calling `guardAndCommit`, do what red-held does. If `task.test_file` is already in `job.protected_tests`, replace that entry with the file's current hash (`lockRedTest(job.protected_tests, testFile, sha256Of(...))`), but only for that one path. Equivalently, have `guardAndCommit` leave out of `protectedTests` the entry whose path equals `redTestFile`. Every other protected and frozen file is still checked. If the guard then fails for some other reason, put the old lock back so a turned-down attempt leaves the lock unchanged. The worker can still only reach this branch after editing nothing but the test file (red's "changed alone" rule), and all the task's checks, including the whole unit suite and the frozen scenarios, must pass. So this opens no way to weaken the earlier task's tests unseen. Add a regression test next to `server/src/http/jobsRedAlreadyDone.test.ts`. A split job's task 2 shares task 1's protected test file, adds a passing test, and every check passes. Expect `task_already_done`, a commit, and the lock moved to the new hash, with no "Protected test file ... was changed" turn-down.

2. **Code: never ask a task question about this state** (it covers trap 2 even if some other guard failure comes up). When a passed-at-once turn-down follows a `runOnlyTaskChecks` run that passed, and only the guard said no, put the guard's violation text in the turn-down reason (as FR233 (2) already does with `alreadyDoneCheckFailedLine` for failed checks). Then the worker and any question see the real blocker, not "write a test that fails". With fix 1 in place, this is only a safety net.

No prompt-only fix is proposed. The fault is mechanical and the code fix removes it.
