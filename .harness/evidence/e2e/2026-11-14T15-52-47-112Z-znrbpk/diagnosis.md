# Diagnosis: run 2026-11-14T15-52-47-112Z-znrbpk (e2e-front-end-screen)

## Where it went wrong

The run stopped 0.2 seconds in, before any project was made. The runner's opening queue check (`GET /v1/jobs`) found job
b0f9f5a3-1971-4784-9cd9-76ccd2aaf8e2 of project e2e-word-count in state "interrupted". An interrupted job holds the test
server's queue, so the runner failed at once with "the test server was not cleared". No questions, plan, jobs or tasks
ran. The owner's real server stayed idle, so this is not a busy-server stall.

This is the same leftover job that stopped the run before it (2026-11-14T15-38-37-064Z-u1rc9c, per commit 46b6963f). It
was created 2026-11-12T20:40Z and last updated 2026-11-14T11:40Z.

## Why

This is a setup fault in the test loop, not an app fault and not a model answer.

The code at the run's commit (ad0a5bd0, M63zzzzzm) should have cleared this job. Before a fresh run,
`server/scripts/e2e-driver.ts` `steps.run` calls `queueHolders(feature)`. That reads the test home's jobs folder (its
default is `testServerPaths(defaultTestHome()).jobs`, the same folder `test-server.ts` gives the server as
`PHONE_MODELS_JOBS_DIR`). It finds any other project with a job that `holdsQueue` (the shared copy in `e2e-runner.ts`,
which counts "interrupted"). Then `restartServer` stops the server, runs `move-aside --project e2e-word-count` (which
moves that project's job files) and starts the server again. If that had run, the job would have been gone before the
runner's check, or the driver would have failed its own step on a move-aside or restart error. Neither happened. The
runner log shows the run going straight to the queue check.

The likeliest reason is that the driver process running the loop was started before M63zzzzzm was built. A long-running
`bun` process keeps the code it loaded at start. The runner and test-server scripts are new child processes each time, so
they pick up new code, but the driver's own `steps.run` does not. The "Code commit" in the report comes from
`git rev-parse HEAD` at run time, so it shows the new commit even when the driver's in-memory code is older. Nothing in
the run folder can confirm when the driver started. The driver writes no line for the queue-holder check when it finds
nothing, so the run gives no direct trace of whether the check ran.

A second, less likely reason: the driver was started with a `--test-jobs-dir` (or a non-default test home) that points
somewhere other than the folder the test server uses. That would make `queueHolders` see no holders.

## Proposed fix

Code fix, in `server/scripts/e2e-driver.ts`:

1. Stale-driver guard. At start, the driver records the commit of its own code: the last commit touching
   `server/scripts/e2e-driver*.ts`, `e2e-runner.ts` and `test-server.ts`, or a hash of those files. Before each `run` step it
   checks again. If they changed, it stops cleanly with a plain reason ("the driver's code changed since it started;
   restart the driver") instead of running old clean-up logic against new expectations. Better still, it starts a fresh
   copy of itself with the same arguments. This removes the whole class of "fix built, but the running loop never loaded
   it" failures.
2. Always log the queue check. Before a fresh run, the driver writes one line with the jobs folder it read and the result
   (for example "queue holders in <dir>: none" or "...: e2e-word-count (job …, interrupted)"). It also cross-checks that
   this folder is the test server's jobs folder (the same `testServerPaths` home the server is started with), and fails the
   step plainly if the two differ.
3. Last-chance clean-up. If the runner still fails with "the test server was not cleared: … of project X …" on a fresh run,
   the driver treats that as a setup failure, not an app failure. It moves project X aside, restarts the test server and
   retries the run once, without starting a diagnosis.

Meanwhile, restarting the driver on the current code should clear this job on the next fresh run.
