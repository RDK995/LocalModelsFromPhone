TASK M63zzzzx-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: logic change to a pure function plus setup-only edits of existing HTTP tests that must keep every expect line)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzx-rules.txt first and follow it exactly.

Goal:
FR220 (1): alreadyDoneEvidence (server/src/jobs/featureJobs.ts:265) returns evidence only when, besides today's rule (every planned check of job `index` passes in the latest check run with after_job === index-1), EACH of the job's planned checks has a result other than "pass" ("fail" or "not_yet_runnable") in at least one EARLIER recorded run of the feature: any `check_runs` entry whose after_job is smaller than the run used, or the feature's base check run `base_check_run`. Otherwise null. Add the optional field `base_check_run?: FeatureCheckRun` to the Feature type (server/src/jobs/featureStore.ts next to check_runs, doc comment: "FR220 (2): the planned checks run once on the project's commit when the plan's checks were accepted (after_job 0); kept apart from check_runs.") — and to the shared Feature type in shared/api.ts if Feature is mirrored there (check; only add where a Feature/feature response type lists check_runs). Make sure the store persists/returns the new field the same way as check_runs (look at how featureStore update/get handle fields; if generic, nothing to do). Update the function's doc comment.

Relevant Requirements:
- .harness/requirements.md line 4499 onward (FR220, read (1) and (4)); AC219 at lines 6326-6331.
- Milestone criterion M63zzzzx-AC1 in .harness/milestones.md section `## M63zzzzx`.

Acceptance Criteria (new test file server/src/jobs/alreadyDoneNeedsRed.test.ts, bun:test, written FIRST and seen failing for the new cases):
- Using run 2026-11-12T18-42-25-658Z-7ffwv2's real plan and check_runs read from /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T18-42-25-658Z-7ffwv2/feature.json (copy the minimal needed plan + check_runs into a fixture file under server/fixtures/ e.g. server/fixtures/already-done/7ffwv2-feature.json, or read the evidence file by relative path — prefer a committed fixture under server/fixtures/), alreadyDoneEvidence(feature, 3) is null (job 3's "cucumber tests execution" passed after job 1 and after job 2). Sanity: assert that the same input gives evidence under today's rule would have been true — i.e. assert the after-job-2 run shows the check passing, so the test documents why.
- A planned check that failed after job 1 and passed after job 2 gives evidence for job 3.
- One "not_yet_runnable" after job 1 and "pass" after job 2 gives evidence.
- A check that passed in base_check_run and in every later run gives null.
- A check "fail" only in base_check_run and "pass" after job 2 gives evidence (base counts as earlier).
- A job with two planned checks where only one was ever not passing gives null.
- Today's null cases stay null: no plan; plan.too_big; job with no planned checks; no run after the previous job; a planned check not passing in that run.
- A non-pass in a run with after_job >= the run used does NOT count (e.g. job 2 run listed twice, later duplicate failing does not count as earlier).

Existing tests: server/src/http/featureJobAlreadyDone.test.ts and server/src/http/featureAlreadyDoneTryAgain.test.ts set up a single passing check run for their already-done cases, so they will now fail. Fix ONLY their setup, never an expect line: give the feature a `base_check_run` whose results mark the relevant planned checks "fail" or "not_yet_runnable" (use the base field, NOT an extra check_runs entry — featureJobAlreadyDone.test.ts:306 asserts check_runs.length toBe(1) and :385 asserts check_runs []). E.g. extend each file's recordCheckRun helper call sites or add a small `recordBaseRun(id, results)` helper using featureStore.update. List every setup edit (file:line) in your return. Also run server/src/http/jobsRedAlreadyDone.test.ts and server/src/jobs/featureHandoff.test.ts unchanged; if any other existing test breaks, stop and report BLOCKED with file:line and received value.

Relevant Files:
- server/src/jobs/featureJobs.ts (alreadyDoneEvidence ~265, featureChecksOfJob)
- server/src/jobs/featureStore.ts (Feature type ~183)
- shared/api.ts (FeatureCheckRun ~466)
- server/src/http/featureRoutes.ts:146 (caller; no change expected)
- server/src/http/featureJobAlreadyDone.test.ts, server/src/http/featureAlreadyDoneTryAgain.test.ts
- .harness/evidence/e2e/2026-11-12T18-42-25-658Z-7ffwv2/feature.json (read only)

Files Allowed To Change:
- server/src/jobs/featureJobs.ts
- server/src/jobs/featureStore.ts
- shared/api.ts
- server/src/jobs/alreadyDoneNeedsRed.test.ts (new)
- server/fixtures/already-done/ (new fixture file(s))
- server/src/http/featureJobAlreadyDone.test.ts (setup only, no expect line)
- server/src/http/featureAlreadyDoneTryAgain.test.ts (setup only, no expect line)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No prompt/schema change. Keep alreadyDoneEvidence pure.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/alreadyDoneNeedsRed.test.ts src/http/featureJobAlreadyDone.test.ts src/http/featureAlreadyDoneTryAgain.test.ts src/http/jobsRedAlreadyDone.test.ts src/jobs/featureHandoff.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS/FAIL/BLOCKED)
- Setup-only edits of existing tests (file:line each), and confirmation `git diff -- <those files> | grep -E '^[-+].*expect'` is empty
- Unresolved issues
