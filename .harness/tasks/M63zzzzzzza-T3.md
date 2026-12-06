TASK  M63zzzzzzza-T3  (tier: Top / opus, reason_code DIFFICULT_CONCURRENCY — a feature stop/pause and a failure can land while the rewrite for a getting_ready job is still in flight; the job must end in exactly one terminal state and no later step may start)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies.

Context: T2, T2b and T2c (already committed) made makeFeatureJobWithRewrite (server/src/jobs/featureRewrite.ts) create the job first in state `getting_ready`, run the rewrite, then start that same job. Read its code and server/src/http/featureGettingReady.test.ts before starting.

Goal:
A `getting_ready` job is never left getting_ready by a stop, pause or failure.

Relevant Requirements:
FR263 (4),(6) — .harness/requirements.md lines 5817-5824; AC262 line 7863.

Acceptance Criteria:
- M63zzzzzzza-AC3: stopping the feature (its stop route) or pausing it (its pause route) while its job is `getting_ready` ends that job `stopped` with a reason naming the feature stop or pause (use the same reason wording the feature stop/pause already gives its running jobs, if it has one); when the held rewrite reply is then released no later step starts and the job stays `stopped` (assert state and that no clarifying/step began, e.g. no further events/steps on the job). Two tests (stop, pause), written first in server/src/http/featureGettingReadyStop.test.ts; record each FAILS before your fix (quote the failure line).
- M63zzzzzzza-AC4: a failure that today throws from making the job once the getting_ready record exists (i.e. from starting it — e.g. make the start throw the way an existing test forces a job-making failure; find one with grep for "pause" + "throw" in the feature tests, or inject through deps) still pauses the feature as today; the getting_ready job for that try ends `stuck` with that reason; the feature's Try again through HTTP then makes a NEW getting_ready try (new job id, FR106 latest try wins) and, once its reply is released, goes on as today. Tests in the same new file, red first.
- Never leave a job getting_ready on any path you change. Ending a job stopped/stuck must use the existing job-ending functions (same fields/events as other stopped/stuck jobs).

Relevant Files:
- server/src/jobs/featureRewrite.ts, server/src/jobs/featureJobs.ts, server/src/jobs/jobs.ts (JobService), server/src/http/featureRoutes.ts (stop / pause routes, makeRewrittenJob error handling that pauses the feature)
- server/src/http/featureGettingReady.test.ts, featurePauseSteps.test.ts, featureTriesStoppedReason.test.ts (patterns; do NOT edit)

Files Allowed To Change:
- server/src/jobs/featureRewrite.ts
- server/src/jobs/featureJobs.ts
- server/src/jobs/jobs.ts (the JobService file)
- server/src/http/featureRoutes.ts (no route path/shape change)
- server/src/http/featureGettingReadyStop.test.ts (new)

Tests:
cd server && bun test ./src/http/featureGettingReadyStop.test.ts ./src/http/featureGettingReady.test.ts
cd server && bun test ./src/http/featureRewrite.test.ts ./src/http/featureRetrySkip.test.ts ./src/http/featureReplan.test.ts ./src/http/featurePauseSteps.test.ts ./src/http/featureTriesStoppedReason.test.ts ./src/jobs/featureStoppedWords.test.ts ./src/http/featureRecord.test.ts ./src/http/featureTryAgainNote.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts), including the RED runs
- Test result
- Unresolved issues (any existing test that now fails: file:line, assertion, proposed change — do NOT edit it)

Owner class OK (added 2026-12-02, owner "Yes, and same-kind fixes too"): an existing test in the Tests list above that fails ONLY because it reads a job/feature before the job leaves getting_ready may be fixed by adding a wait (waitFor until past getting_ready or a settled state) or a fresh re-read after such a wait. NO expected value changes, NO `expect(` line added/removed/loosened, NO skipped test. List each such change with file:line and why. Anything else: do NOT edit; return BLOCKED with file:line, assertion, proposed change. Those existing test files are then also allowed to change for that purpose only.
