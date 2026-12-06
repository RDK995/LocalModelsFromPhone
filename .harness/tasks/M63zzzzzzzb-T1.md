TASK  M63zzzzzzzb-T1  (tier: Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION — start-up hand-back of a getting_ready job reuses the existing rewrite-and-start and stop-while-getting-ready functions; clear test oracle)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzzb-rules.txt first; every line applies.

Context (from milestone M63zzzzzzza, DONE at 81731f29):
- server/src/jobs/featureRewrite.ts: makeFeatureJobWithRewrite makes the job first in state `getting_ready` (makeGettingReadyFeatureJob, featureJobs.ts ~191), then the private rewriteAndStart(deps, made, featureId, index, jobId, tryAgainNote) (~84-153) runs the FR105 rewrite for that job id and either starts that same job (startGettingReadyFeatureJob) or, when the feature is no longer running, ends it stopped via deps.stopGettingReadyJob(jobId, gettingReadyStoppedWords(state)). A throw leaves it stuck (deps.stuckGettingReadyJob) and the caller pauses the feature (see featureRoutes.ts ~264-266 for the pause wording pattern).
- The deps are wired in server/src/http/featureRoutes.ts ~104-117 (makeRewrittenJob; jobService.stopGettingReady / stuckGettingReady in jobs.ts ~1197-1216).
- Server start-up today: JobService constructor calls private recover() (server/src/jobs/jobs.ts ~1081-1120), which turns `running` and some waiting_for_you jobs into `interrupted`. A `getting_ready` job is currently untouched there, so after a restart it is left `getting_ready` forever (its rewrite was in memory and is gone).
- The job record keeps its feature link in `job.feature` ({ id, index, total, branch }, jobStore.ts ~308). The try-again note and carried checks given when the job was made are stored on the record by newRecord (jobs.ts ~1165-1180) — read them back from the record for the rerun; do not drop them.
- Feature state: featureStore.ts `state` (shared/api.ts ~426-435: running, paused, done, stopped, ...).

Goal:
On server start, every job still `getting_ready` is handed back to its feature: if the feature is `running`, the FR105 rewrite reruns from the beginning for that SAME job id (no owner action, no new job record) and the job then moves on exactly as in M63zzzzzzza; if the feature is not running (paused, stopped, done, or no longer found) the job ends `stopped` with a reason naming that (e.g. "Stopped at server start because the feature was paused." / "...was stopped." / "...was done." / "...could no longer be found."). It is never marked `interrupted` and never left `getting_ready`.

Relevant Requirements:
FR263 (5) and (7) — .harness/requirements.md lines 5817-5824; AC262 line 7863.

Acceptance Criteria:
- M63zzzzzzzb-AC1: A server started over saved state holding a `getting_ready` job whose feature is running reruns that job's rewrite from the beginning with no owner action; after the rewrite reply the same job id carries the rewritten (or planned) request and moves on to its usual first step, with exactly one job record for that try, read back through GET /v1/jobs/{id}; the test fails at Baseline (red seen).
- M63zzzzzzzb-AC2: A server started over saved state holding a `getting_ready` job whose feature is not running (paused, stopped, done, or no longer found) ends that job `stopped` with a reason naming the feature's state; it is not marked `interrupted` and never left `getting_ready`. Cover all four (paused, stopped, done, gone) in the test.
- M63zzzzzzzb-AC3: Tests are new files only; existing tests' assertions unchanged (the existing interrupted-at-start tests keep passing); server typecheck and the focused tests pass with counts recorded.

Design notes (binding):
- The hand-back needs the feature model deps, which exist only where featureRoutes wires makeRewrittenJob. Do it once at server creation, after the job service and feature routes are wired, before/independently of any request. Export a new function from featureRewrite.ts (e.g. `resumeGettingReadyJob(deps, jobId)`) that rebuilds `made` from the feature and job record and calls the existing rewriteAndStart — do not duplicate the rewrite logic. Failure handling must match makeFeatureJobWithRewrite (stuck job + feature paused with the same kind of pause reason).
- recover() in jobs.ts must NOT turn a getting_ready job into interrupted. Jobs outside features never are getting_ready; if one is found with no `job.feature`, end it stopped ("could no longer be found" wording) rather than leaving it.
- When features or rewrite are not enabled in a server's options (rewriteJobs false / no featureJobs), getting_ready jobs whose feature cannot be rewritten must still not be left getting_ready: end them stopped with a plain reason. Keep that path simple.
- The stopped-at-start job must use the existing stop function (jobService.stopGettingReady → markStopped), so queue behaviour (never-started stopped job does not hold the queue) is unchanged.
- Seeding the test: either run a first server with the rewrite reply held (pattern: server/src/http/featureGettingReady.test.ts ~82-98 holdNextRewrite / heldChat), stop it with stop(true), and start a second server over the same jobs/features dirs (restart pattern: server/src/http/jobsRestart.test.ts ~121, ~227-230); or seed by hand through JobStore/FeatureStore. If you use a first server, make sure its still-held rewrite can never complete and write into the shared dirs after the restart (e.g. let it fail at once after the test, as dropRewrites does there). For the not-running cases, set the saved feature's state (featureStore.update(id, { state: "paused" }) etc., or delete the feature) before the restart.
- Wait for state with the existing waitFor-style helpers in those tests; no sleeps in loops.

Relevant Files:
- server/src/jobs/featureRewrite.ts, server/src/jobs/featureJobs.ts, server/src/jobs/jobs.ts (recover, stopGettingReady, stuckGettingReady, newRecord), server/src/http/featureRoutes.ts (~100-160 wiring), server/src/http/server.ts or wherever createServer builds the feature routes (find it)
- Patterns (read, do NOT edit): server/src/http/featureGettingReady.test.ts, server/src/http/featureGettingReadyStop.test.ts, server/src/http/jobsRestart.test.ts

Files Allowed To Change:
- server/src/jobs/featureRewrite.ts
- server/src/jobs/featureJobs.ts
- server/src/jobs/jobs.ts
- server/src/http/featureRoutes.ts (no route path/shape change)
- the file where createServer wires feature routes, only if the start-up hook must be called from there (name it in your Summary)
- server/src/http/featureGettingReadyRestart.test.ts (new)

Tests:
cd server && bun test ./src/http/featureGettingReadyRestart.test.ts ./src/http/featureGettingReady.test.ts ./src/http/featureGettingReadyStop.test.ts ./src/http/jobsRestart.test.ts ./src/jobs/gettingReadyState.test.ts ./src/jobs/jobQueueNeverStarted.test.ts
cd server && bun run typecheck

Return:
- Summary (where the start-up hook lives and why there; the reason strings used)
- Files changed
- Tests run (each command, exit status, counts), including the RED run of the new test file at baseline (quote the failure line)
- Test result
- Unresolved issues (any existing test that now fails: file:line, assertion, proposed change — do NOT edit it)
