TASK

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "threads one carry-over value through the try-again path (5 files) and adds one lifecycle branch at the scenario-proposal entry; clear test oracle".

Goal:
When try again (POST /v1/features/{id}/try-again, FR106) remakes a paused feature job, and an earlier try of the same planned job (same plan index) had owner-approved checks, the new job takes the most recently approved set by code - exactly as approved, with their labels - makes no scenario proposal, does not wait for the owner's check approval, and goes on to its step definitions (queued exactly as an approval queues a job) with a fresh 4 attempts (FR67) and a fresh FR131 send-back (it is a new job record, so these are naturally fresh - do not copy send-back flags across). Its request is still rewritten (FR105) and it still asks its questions (FR66) first. A try-again note (FR128) still reaches the new job's calls and does not reopen the checks. With no earlier approved try, behaviour is unchanged (it proposes as FR66/FR125 say).

Relevant Requirements:
FR132 (read .harness/requirements.md lines 1512-1522), AC130 (lines 2531-2539), AC131 (lines 2540-2546). Also FR106, FR105, FR66, FR67, FR128, FR131.

Acceptance Criteria:
- M63zg-AC1: Server tests through POST /v1/features/{id}/try-again show that the new try of a planned job whose earlier try had owner-approved checks (FR66 or FR131's rewrite) carries the most recently approved set exactly, with their labels, makes no scenario proposal, does not wait for the owner's check approval, and starts its step definitions with a fresh 4 attempts and a fresh FR131 send-back - both with and without a try-again note, the note not reopening the checks (FR132, AC130).
- Additionally (part of M63zg-AC2, test it here too): when no earlier try had approved checks, the new try proposes as before and waits for approval.

Design guidance (verify against source; the code is the authority):
- Approved checks live on the job record as `approved_scenarios` ({ proposal, feature, plain_text }), set in `approve()` in server/src/jobs/jobs.ts (~line 1304-1332). An approved FR131 rewrite also lands there (and replaces `feature_checks`, and the feature's saved plan checks via featureChecksRewrittenListener), so "most recently approved" = walk the feature's `jobs` entries for this plan index (entryIndex / latestEntriesByIndex helpers in server/src/jobs/featureJobs.ts) newest first and take the first job whose `approved_scenarios` is non-null.
- The carry-over must happen ONLY on the try-again path. Do NOT put it in the generic startFeatureJob lookup: re-plan the rest (FR106) makes a new job with the same plan index as the paused one and must still propose fresh checks. So compute it in (or pass a flag from) `retryFeatureJob` (featureJobs.ts ~332) and thread it through `makeJobOf` -> `deps.makeJob` (wired in server/src/http/featureRoutes.ts / wherever makeJob is constructed) -> `makeFeatureJobWithRewrite` (server/src/jobs/featureRewrite.ts ~57) -> `startFeatureJob` -> `createJob`/`JobManager.create` (jobs.ts ~746) as an optional parameter, stored on the job (e.g. an optional `carried_checks` field with the approved set and the source job id; add the field to the Job interface in server/src/jobs/jobStore.ts).
- At the point the job would make its scenario proposal (`proposeScenarios`, jobs.ts ~3401, reached after questions are answered or when there are none), if the job carries checks: set `approved_scenarios` to a deep copy of the carried set, record an event (e.g. kind "checks_carried", detail naming the earlier job id), and queue the job the same way `approve()` does (scheduler.add / save / kick) - no proposal entry, no FR78(A) review call, no waiting_for "approval". Make sure the later stages that read approved_scenarios (check freezing, red gate, step definitions) work without a `proposals` entry; if any stage depends on `proposals`, handle it minimally and say so.
- Keep `feature_checks` for the new job as startFeatureJob already computes it from the plan (which holds any FR131-rewritten feature checks).

Relevant Files:
- server/src/jobs/featureJobs.ts
- server/src/jobs/featureRewrite.ts
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/featureRoutes.ts (and wherever `makeJob` / `createJob` deps are wired, e.g. server/src/server.ts or app setup)
- Existing tests to model the new test on: server/src/http/featureRetrySkip.test.ts (M60-AC2 try again), server/src/http/featureTryAgainJobNote.test.ts (note at a job pause)

Files Allowed To Change:
- server/src/jobs/featureJobs.ts
- server/src/jobs/featureRewrite.ts
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/featureRoutes.ts
- the file that wires FeatureMoveDeps.makeJob / createJob (if different from the above; name it in your return)
- server/src/http/featureRetryKeepsChecks.test.ts (new)
- Existing tests ONLY where they pin the replaced behaviour "a retry proposing its checks again and waiting for approval" (owner OK 2026-11-04, AC131) - assertions about other behaviour must not change. Likely candidates: server/src/http/featureRetrySkip.test.ts, server/src/http/featureTryAgainJobNote.test.ts. List every such edit by file and test name in your return. Any other existing-test edit: stop and report BLOCKED instead.

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies unless required.
- Do not weaken tests.
- Build it red, green, refactor: write the new test first and see it fail.
- Never run the full server suite (it takes ~16 minutes, over the shell cap). Run only the focused files below, in the foreground.
- Do not touch anything outside the repository, the live Mac server, or reports/ and research_notes/.
- Do not commit; the orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureRetryKeepsChecks.test.ts src/http/featureRetrySkip.test.ts src/http/featureTryAgainJobNote.test.ts src/http/featureTryAgainNote.test.ts src/http/featureReplan.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet, 2026-11-04): implemented the carry-over (carried_checks threaded retryFeatureJob -> makeJobOf -> makeJob -> makeFeatureJobWithRewrite -> startFeatureJob -> createJob/JobService.create; branch at the start of proposeScenarios sets approved_scenarios, adds a checks_carried event, scheduler.add/save/kick, removes the field so a later FR131 send-back proposes fresh). New server/src/http/featureRetryKeepsChecks.test.ts (4 tests) and one edit to featureRetrySkip.test.ts "M60-AC2: try again makes a new job ..." (proposal reply removed, waits for "queued", run-queue instead of runJob). Tests command exit 0, typecheck clean, 25 pass 0 fail (.harness/evidence/M63zg-T1-verifier.log). FAILED verification because: (a) no assertion demonstrates the "fresh 4 attempts" part of M63zg-AC1 - nothing reads an attempt count; the new try only reaches ready_for_sign_off on one successful step-definition reply; (b) the edited M60-AC2 test's name still says "approving it moves the feature on" though the retry is no longer approved (renaming it to match its assertions is allowed under the same owner OK). That work is still UNCOMMITTED in the working tree on branch m63zg-retry-keeps-checks: re-read it from the repository, keep what is correct, and add (a) a test in featureRetryKeepsChecks.test.ts where an earlier try of the planned job used step-definition attempts (e.g. exhausted its 4, or had its send-back) and the carried new try is shown to get the full 4 step-definition attempts of its own and its own FR131 send-back (e.g. 3 failing step-definition replies then a passing 4th succeeds, or 4 failures lead to its own send-back rather than stuck), asserting the attempt count from the job record/events; and (b) rename the M60-AC2 test to match its assertions (no assertion change).

Escalated: tier (attempt 4, Top/opus - the ladder rung after a falsified Mid attempt; the gap is test coverage, not a known design flaw)
