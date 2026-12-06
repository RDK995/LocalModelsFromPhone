# Diagnosis: run 2026-11-14T16-27-59-452Z-29pdjm (e2e-front-end-screen)

## Where it went wrong

The run never reached the app. It stopped 0.3 seconds in, before the project was made ("project" stage, feature "not started").
The runner's queue check (`GET /v1/jobs`, `server/scripts/e2e-runner.ts:404-410`) found job
`b0f9f5a3-1971-4784-9cd9-76ccd2aaf8e2` of project `e2e-word-count` in state `interrupted`. An interrupted job holds the
test server's queue (`holdsQueue`, `e2e-runner.ts:236`), so the runner stopped with "the test server was not cleared".
That job is two days old (created 2026-11-12T20:40Z). Its record was last changed at 2026-11-14T11:40Z, so it had been
sitting interrupted on disk for hours before this run.
The owner's real server stayed idle the whole time. This is not a busy-server stall.

## Why

The cause is in the loop's code, not in any model's answer. No model was called.

The plain fresh-run path has two guards that would have moved this job aside:
- before the run, the driver reads the test jobs folder (`queueHolders`, `server/scripts/e2e-driver.ts:396`) and moves
  aside every other project that holds the queue (`e2e-driver.ts:446-455`);
- after a "not cleared" failure, it moves the named project aside and runs once more (`e2e-driver.ts:513-520`).
The job is saved as a normal `<id>.json` file with `state: "interrupted"` (`server/src/jobs/jobStore.ts:363-371`,
`jobs.ts:957-986`), and `moveAside` moves jobs by project (`server/scripts/test-server.ts:343,376`). So on that path both
guards would have caught it, and a "not cleared" result could not be the final outcome.

The path that has neither guard is a run started **with a resume point** (`--resume-from`). This is how the driver
restarts after its own code changes, or when it resumes a saved run. On that path:
- the driver skips the queue-holder check ("the runner stops the test server, restores the checkpoint and starts the
  server itself", `e2e-driver.ts:446-451`);
- the driver also skips the retry after a not-cleared failure (`if (resumeFrom || !first.out.finished) return first.out;`,
  `e2e-driver.ts:514`);
- when the saved point cannot be restored, the runner falls back to a fresh run (`resumeRun`,
  `server/scripts/e2e-runner.ts:718-734`). It moves aside only its **own** project (`e2e-runner.ts:719-731`), then starts
  the server and runs with `queueCheck: true`. A different project's stuck job is left in place, and the queue check
  fails at once.

The run folder does not say which path the driver took. Still, the resume-point fallback is the only path where this
result can be the final one. A fresh run with no resume point would have been cleaned before it started, or retried
after this failure. So the fault is in the test setup: a missing clean-up step on the resume fallback. It is not in the
app or in any of the feature's stages.

## Proposed fix

A code fix, with two parts. Both are mechanical. Neither touches any prompt.

1. **The runner's fresh-run fallback clears other projects' queue holders** (`resumeRun` in
   `server/scripts/e2e-runner.ts`, after `prepared.status !== "ready"` and before `start(server)`). While the test server
   is still stopped, read `<home>/jobs/*.json`. For each other project that has a job where `holdsQueue(job)` is true,
   call `moveAside({ home, realHome, project })`, the same function already used for its own project. Log one line per
   project moved ("moved aside leftover queue holder: <project> (job <id>, <state>)"). The fallback then starts with the
   same clean queue that a plain fresh run gets from the driver. The cleanest way to share the scan is to move the
   driver's `queueHolders` into `e2e-runner.ts` or `test-server.ts` next to `holdsQueue`, so there is only one copy.
2. **The driver's not-cleared retry also covers a resumed run that fell back to fresh** (`e2e-driver.ts:514`). Today
   `resumeFrom` turns the retry off completely. Change it to skip the retry only when the run really resumed
   (`first.out.resumed === true`). When the output shows a fresh fallback (`resumed === false`), let the existing
   move-aside-and-run-again step handle a "not cleared" failure. The second run should be a plain fresh run (no
   `--resume-from`), because the checkpoint already could not be restored.

Tests to add (red first):
- `resumeRun` with an unrestorable run id, and a test home that holds an interrupted job of another project: that job
  is moved aside, and the fresh run's queue check passes.
- driver `run` with `resumeFrom` set, where the first runner call reports a fresh fallback that failed as "not cleared
  … e2e-word-count": `move-aside --project e2e-word-count` runs, then a second runner call runs without `--resume-from`.
