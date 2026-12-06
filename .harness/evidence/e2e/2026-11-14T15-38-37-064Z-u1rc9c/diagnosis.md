# Diagnosis: run 2026-11-14T15-38-37-064Z-u1rc9c (e2e-front-end-screen)

## Where it went wrong

The run stopped 0.3 seconds in, before it made the project. Its first step lists the jobs on the
test server (the fresh-run queue check, `--queue-check`, `server/scripts/e2e-runner.ts:404-410`).
That list (requests.jsonl, `GET /v1/jobs`) held one job, `b0f9f5a3-1971-4784-9cd9-76ccd2aaf8e2`, of a
different project, `e2e-word-count`, in state `interrupted`. It was made on 2026-11-12 and last
changed on 2026-11-14 at 11:40Z. An interrupted job holds the queue until someone resumes it or
throws it away (`server/src/jobs/jobQueue.ts:171`), so the runner refused to start and failed with
"the test server was not cleared".

The owner's real server stayed idle the whole time, so this is not a busy-server stall.

## Why

This is a code gap in the loop driver's clean-up before a fresh run. The model played no part:
no feature, job or model call was made.

Before a fresh run, the driver's run step (`server/scripts/e2e-driver.ts:419-428`) clears only
leftovers of the project with **the same name as the feature it is about to run**
(`leftoverListed(feature)`, then `restartServer(feature, true)`, which moves aside only that project).
The leftover here belongs to another feature's project (`e2e-word-count`, from an earlier word-count
run). Nothing in the driver looks for leftovers of other projects, so the test server kept the
interrupted word-count job. The new queue check (added in M63zzzzzl) did its job: it found the
holder and failed at once instead of stalling 45 minutes. But the driver has no step that clears
such a holder, so every fresh run of any other feature fails the same way until that job is gone.

## Proposed fix

Code fix in the driver; no prompt change.

1. In the driver's fresh-run step (`steps.run` in `server/scripts/e2e-driver.ts`, the branch with no
   `resumeFrom`), before calling the runner, find every project on the test server that has a job
   holding the queue. Use the same rule as the runner's `holdsQueue` (interrupted, stopped, waiting
   for an answer, running, start pending). Read it from the test server's `GET /v1/jobs` on port
   7799, or from the job files in the test home's jobs folder. Export the runner's `holdsQueue` and
   reuse it rather than writing a second copy.
2. For each such project other than the feature's own, stop the test server, call
   `test-server.ts move-aside --project <that project>` (it already moves the project's entry,
   folder, features, jobs, worktrees and step library), then start the server again. This is the same
   `restartServer` path, widened to take a list of projects. Log one line per project moved, e.g.
   "moved aside leftover queue holder: e2e-word-count (job b0f9f5a3, interrupted)".
3. Keep the runner's queue check as the last guard. If a holder is still there after the clean-up,
   the run fails at once with the same plain reason.
4. Tests: a driver test where the test home lists an interrupted job of another project. The fresh
   run moves that project aside and then starts the runner. A second test checks that a resumed run
   (`resumeFrom`) is left alone, because its own job must stay.

The leftover is test-server data only, so moving it aside loses nothing: move-aside keeps the files
in a dated folder.
