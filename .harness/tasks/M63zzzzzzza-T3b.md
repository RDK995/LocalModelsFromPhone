TASK  M63zzzzzzza-T3b  (tier: Top / opus, reason_code DIFFICULT_CONCURRENCY — a feature stop/pause can land while the rewrite for a getting_ready job is still in flight; the job must end in exactly one terminal state, no later step may start, and the queue rule that decides which jobs block every later job changes)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies.

Context: T2 (commit 3f39b96d) made makeFeatureJobWithRewrite (server/src/jobs/featureRewrite.ts) create the job first in state `getting_ready`, run the rewrite, then start that same job. T3 (commit a76b4219) built the AC4 part: a start failure ends the getting_ready job `stuck`; its tests are in server/src/http/featureGettingReadyStop.test.ts. The AC3 part was NOT built — it was escalated and the owner decided (2026-12-02, option b):
  1. A job stopped or paused while getting_ready ends `stopped` (state `stopped`, as AC3 is written).
  2. server/src/jobs/jobQueue.ts `holdsQueue` (lines ~24-28) currently returns true for every `stopped` job, which would block every later job. Change it so a `stopped` job that NEVER STARTED (never ran a step / has no worktree — e.g. one stopped while getting_ready) does NOT hold the queue. Queue behaviour for every kind of job that exists today is unchanged: a stopped job that did start still holds the queue exactly as now. Pick the existing job field(s) that reliably say "never started" (read jobStore.ts Job type and how stopped jobs are made today), and state your choice and why in your Summary.
  3. There is no feature pause route and none is to be added. Test "paused while getting ready" by setting the feature paused directly in the feature store (featureStore.update(id, { state: "paused" }) — see server/src/http/featureGettingReady.test.ts ~line 306 for the existing pattern) and then letting the held rewrite reply go.
Note today's feature stop route (featureRoutes.ts ~590-600) stops then throws away a running job and cancels a not-started one; a getting_ready job must instead end `stopped` per (1).

Goal:
A `getting_ready` job is never left getting_ready by a feature stop or pause, ends `stopped`, starts nothing later, and does not block the queue.

Relevant Requirements:
FR263 (4),(7) — .harness/requirements.md lines 5817-5824; AC262 line 7863.

Acceptance Criteria:
- M63zzzzzzza-AC3 (stop): with the rewrite reply held back, POST the feature's stop route while its job is `getting_ready`; GET /v1/jobs/{id} shows state `stopped` with a reason naming the feature stop (reuse the wording the feature stop already gives running jobs, if any); release the held reply; the job stays `stopped` and no clarifying/step starts (assert no further step events on the job / no clarify model call). Test written FIRST in server/src/http/featureGettingReadyStop.test.ts; record it FAILS before your fix (quote the failure line).
- M63zzzzzzza-AC3 (pause): same, but the feature is marked paused directly in the feature store while the job is getting_ready; when the held reply is released the job ends `stopped` with a reason naming the feature pause, and no later step starts. Red first, quote the failure.
- Queue: a test (new, in server/src/jobs/ — new file e.g. jobQueueNeverStarted.test.ts, or added to featureGettingReadyStop.test.ts) showing a stopped never-started job does NOT hold the queue (a later queued job starts) while a stopped job that did start still DOES hold it (existing behaviour). Red first for the never-started case.
- Never leave a job getting_ready on any path you change. Ending a job stopped must use the existing job-ending functions/events (same fields/events as other stopped jobs).
- Existing jobQueue tests' assertions unchanged.

Relevant Files:
- server/src/jobs/jobQueue.ts, server/src/jobs/jobStore.ts (Job type), server/src/jobs/featureRewrite.ts, server/src/jobs/featureJobs.ts, server/src/jobs/jobs.ts (JobService), server/src/http/featureRoutes.ts (stop route)
- server/src/http/featureGettingReadyStop.test.ts (extend), server/src/http/featureGettingReady.test.ts (pattern; do NOT edit)
- find the existing job queue tests with grep -l "holdsQueue\|JobScheduler" server/src (read; do NOT edit)

Files Allowed To Change:
- server/src/jobs/jobQueue.ts
- server/src/jobs/featureRewrite.ts
- server/src/jobs/featureJobs.ts
- server/src/jobs/jobs.ts
- server/src/http/featureRoutes.ts (no route path/shape change)
- server/src/http/featureGettingReadyStop.test.ts
- server/src/jobs/jobQueueNeverStarted.test.ts (new, optional)

Tests:
cd server && bun test ./src/http/featureGettingReadyStop.test.ts ./src/http/featureGettingReady.test.ts ./src/jobs/jobQueueNeverStarted.test.ts
cd server && bun test <the existing job queue test files you found, max 8 per run>
cd server && bun test ./src/http/featureRetrySkip.test.ts ./src/http/featureReplan.test.ts ./src/http/featurePauseSteps.test.ts ./src/http/featureTriesStoppedReason.test.ts ./src/jobs/featureStoppedWords.test.ts ./src/http/featureRecord.test.ts ./src/http/featureTryAgainNote.test.ts ./src/http/featureRewrite.test.ts
cd server && bun run typecheck

Return:
- Summary (including the "never started" field choice)
- Files changed
- Tests run (each command, exit status, counts), including the RED runs
- Test result
- Unresolved issues (any existing test that now fails: file:line, assertion, proposed change — do NOT edit it)

Owner class OK (2026-12-02, owner "Yes, and same-kind fixes too"): an existing test in the Tests list above that fails ONLY because it reads a job/feature before the job leaves getting_ready may be fixed by adding a wait (waitFor until past getting_ready or a settled state) or a fresh re-read after such a wait. NO expected value changes, NO `expect(` line added/removed/loosened, NO skipped test. List each such change with file:line and why. Anything else: do NOT edit; return BLOCKED with file:line, assertion, proposed change.
