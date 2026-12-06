# Diagnosis: e2e run 2026-11-09T03-04-11-833Z-6elirq

## Where it went wrong

The first job (93b68fe4…) finished and is ready for sign-off. The second job (ca89142f…, "add a plain CSS file and style the screen") stopped while working, waiting for an owner answer (`task_question`) that the runner never gives.

Timeline of the second job:

1. Its only planned task failed three times in the red stage (no test change; then extra files changed; then a test that already passed).
2. On the third failure the ladder split the task into three sub-tasks (`task_split`, 03:27:24).
3. Sub-task 1 (create `src/App.css` and import it) passed red, green and refactor and was committed (02d9211).
4. Sub-task 2 ("Apply specific styles to h1, input, and button in src/App.css", `test_file: ""`) started. Its very first message already said "The previous attempt failed: Red stage: the new test passed before any code was written…" — a failure from the old parent task, not from this one.
5. The model answered three times with `{"action":"read","path":"src/App.test.tsx"}` (no `start_line`/`end_line`). Each was rejected as "missing a field", so no turn counted as an action, and the `no_action` loop guard ended the attempt (03:27:58).
6. That was the sub-task's first real attempt, but the ladder went straight to asking the owner (03:28:00) — no retry, no fresh retry — and the run ended there.

The owner's real server stayed idle during the run, so this is not a busy-server stall.

## Why

Two code causes stacked up; the model's reply was the trigger but the code turned a harmless slip into a stopped job.

1. **A read without a line range is thrown away.** `parseWorkerAction` in `server/src/jobs/workerTurn.ts` (case `"read"`) only accepts a read when both `start_line` and `end_line` are integers. "Read the whole file" is an obvious intent, and `readRange` in `server/src/jobs/workerActions.ts` already clamps any range to the file and to `MAX_READ_LINES` (400). Rejecting it gives the model three identical errors in a row, which the loop guard (`detectLoop`, `LOOP_NO_ACTION = 3` in `server/src/jobs/loopGuards.ts`) treats as a stuck attempt.
   The model's answer (omitting two fields) is the immediate cause, but it is a mechanically fixable one.

2. **Every sub-task of a split inherits the parent's used-up ladder.** In `climbLadder` (`server/src/jobs/jobs.ts`, split branch) each sub-task gets `ctx.ladders.set(sub, { ...ladder })`: `attempts: 3`, `split: true`, and the parent's last `failure`. The comment says this is so "the first subtask's first run is the next attempt", but it is applied to all sub-tasks. So sub-task 2, which had never run:
   - opened with the parent's stale red-stage failure in its prompt (`workTask`'s `ladderNotes`), even though it has no test file and runs in the single flow — confusing instructions that likely pushed the model to go read the test file;
   - had its first failure counted as attempt 4, skipping the "retry with failure output" and "fresh retry" rungs, and went straight to the owner question.

## Proposed fix

Code fixes, no prompt change:

1. **Default a missing read range.** In `parseWorkerAction` (`server/src/jobs/workerTurn.ts`), accept `{"action":"read","path"}` with `start_line`/`end_line` missing: default `start_line` to 1 and `end_line` to `start_line + MAX_READ_LINES - 1` (accept one of the two given, defaulting the other the same way). `readRange` already clamps and adds the "Stopped at 400 lines" note, so nothing else changes. Keep rejecting fields that are present but of the wrong type. Unit test: a read with only `path` parses to lines 1–400 and `readRange` returns the whole short file.

2. **Only the first sub-task inherits the parent's ladder.** In the split branch of `climbLadder` (`server/src/jobs/jobs.ts`), give `into[0]` the copy `{ ...ladder }` as now, and give every later sub-task a fresh ladder: `attempts: 0, failure: null, checked: null, checkedAttempt: null, chosen: null, asked: false`, with `split: true` (so a sub-task is not split again). A later sub-task then starts with no stale "previous attempt failed" note and climbs its own retry → fresh-retry → question rungs. Unit test: after a split into three, sub-task 2's first `workTask` call gets `failure: null`, and a single loop-guard failure on it leads to a `task_retry` event, not a `task_question`.

Fix 1 alone would have let this run continue; fix 2 stops one bad turn on a later sub-task from going straight to the owner.
