TASK  M63zzzzzzza-T2  (tier: Top / opus, reason_code DIFFICULT_CONCURRENCY — the feature job's record must now exist, in a new state, while the feature model's rewrite runs asynchronously, and the same record must then be handed to the existing job start; five call paths share it and the job lifecycle starts earlier than today)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies.

Goal:
Make `makeFeatureJobWithRewrite` (server/src/jobs/featureRewrite.ts) create the feature job record FIRST, in state `getting_ready` (already added to JobState by T1), linked to the feature and listed in `feature.jobs` for its index, with the planned request as its request; then run the existing FR105 rewrite unchanged for it; then put the rewritten (or planned) request, `planned_request`/`request_rewrite`/`handoff_note`, the FR128 try-again note and FR132 carried checks on that SAME job and move it on to the first step startFeatureJob gives a job today (clarifying, or the carried-checks path), adding the same `request_rewritten`/`request_rewrite_failed` event as today. No second job record for that try.

Relevant Requirements:
FR263 (1),(2),(7) — .harness/requirements.md lines 5817-5824; AC262 line 7863. FR105/FR106/FR128/FR132 behaviour must be unchanged after the job's first step.

Acceptance Criteria:
- M63zzzzzzza-AC1: For each path — (a) approval moving the feature to its next job (featureJobs.ts ~243), (b) Try again / retryFeatureJob (server/src/http/featureRoutes.ts ~629), (c) the pause try_again (~682), (d) skip (~717), (e) replan from_index (~496) — with the feature model's rewrite reply held back (a chat stub that returns a promise you resolve later), GET /v1/jobs/{id} and GET /v1/features/{id} through HTTP show a job in state `getting_ready`, linked to the feature, in `feature.jobs` for its index (FR106 latest try wins), with the planned request as its request, BEFORE the rewrite reply arrives. Write these five tests FIRST in a new file server/src/http/featureGettingReady.test.ts (build the HTTP set-up the way server/src/http/featureRewrite.test.ts, featureRetrySkip.test.ts and featureReplan.test.ts do — read them), run them, and record that each FAILS at Baseline (quote one failure line per path in your return).
- M63zzzzzzza-AC2: in the same file, after the held reply is released: the same job id carries the rewritten request; a second test with three failing replies carries the planned request with request_rewrite outcome fell_back; planned_request, request_rewrite and handoff_note are on it; the request_rewritten / request_rewrite_failed event is present once; it moves on to the first step it takes today (assert the same state/step an existing featureRewrite.test.ts test asserts after the job is made); exactly one job record exists for that feature index's try (count jobs for that feature in the job store/list). Cover the FR128 note and FR132 carried checks by one test each passing through, asserting what an existing test (featureTryAgainNote.test.ts / featureChecksRewritten.test.ts or similar) asserts today.
- Implementation shape (your design, but): checks that make any job record impossible (feature gone, no plan, no branch, no planned job, project folder gone) may still throw BEFORE the job is made, exactly as today. Add to JobService/startFeatureJob (server/src/jobs/featureJobs.ts, server/src/jobs/jobs.ts or wherever JobService.create lives) the smallest split: make the getting_ready record + link it to the feature; then later "start" that record exactly as today's startFeatureJob does after create. A plain POST /v1/jobs job must never go through getting_ready. Do not change the queue, models, attempt counts or the rewrite prompt.
- Leave stop/pause-while-getting-ready and job-making-failure handling to the next task (T3), EXCEPT keep today's behaviour that a feature no longer running after the rewrite makes no further step (you may leave the getting_ready job as-is in that case; T3 ends it). Do not regress any existing test.

Relevant Files:
- server/src/jobs/featureRewrite.ts, server/src/jobs/featureJobs.ts, server/src/jobs/jobStore.ts, the JobService file (find JobService.create), server/src/http/featureRoutes.ts (~104 makeRewrittenJob wiring; ~496, ~629, ~682, ~717)
- tests to read for patterns (do NOT edit): server/src/http/featureRewrite.test.ts, featureRetrySkip.test.ts, featureReplan.test.ts, featureTryAgainNote.test.ts, featureChecksRewritten.test.ts, featurePauseSteps.test.ts

Files Allowed To Change:
- server/src/jobs/featureRewrite.ts
- server/src/jobs/featureJobs.ts
- server/src/jobs/jobStore.ts
- the JobService file (name it in your return)
- server/src/http/featureRoutes.ts (only if a path needs wiring; no route path/shape change)
- server/src/http/featureGettingReady.test.ts (new)

Tests:
cd server && bun test ./src/http/featureGettingReady.test.ts
cd server && bun test ./src/http/featureRewrite.test.ts ./src/http/featureRetrySkip.test.ts ./src/http/featureReplan.test.ts ./src/http/featureTryAgainNote.test.ts ./src/http/featureChecksRewritten.test.ts ./src/http/featurePauseSteps.test.ts ./src/http/featureTryAgainJobNote.test.ts ./src/http/featureRecord.test.ts
cd server && bun test ./src/http/featureAlreadyDoneTryAgain.test.ts ./src/http/featureTriesStoppedReason.test.ts ./src/http/featureJobOwnChecks.test.ts ./src/http/featureRetryKeepsChecksMislabel.test.ts ./src/http/featureCallLimit.test.ts ./src/jobs/featureRetry.test.ts ./src/jobs/featureReplan.test.ts ./src/jobs/featureSlot.test.ts
cd server && bun run typecheck

Return:
- Summary (the design: what makes the record, what starts it)
- Files changed
- Tests run (each command, exit status, counts), including the RED run per path
- Test result
- Unresolved issues (including any existing test that now fails: file:line, assertion, proposed change — do NOT edit it)
