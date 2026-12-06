TASK M63zzzzt-T3 (fix cycle 1; tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: one-condition route fix plus a new feature-route test that must make the next job's creation fail)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzt-rules.txt first and follow it exactly.

Context: milestone M63zzzzt (FR216) is built on branch m63zzzzt-tests-only-already-done. A feature job whose red gate finds every new scenario already passing, and whose previous job's check run passed all its planned checks, now ends "already done": job state "approved" with an `already_done` event, the feature records outcome "already_done" (server/src/jobs/featureStore.ts, shared/api.ts), and the feature moves on via moveOnToNextJob in server/src/jobs/featureJobs.ts (onFeatureJobAlreadyDone). Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzt-cycle1.md (read the finding named below). Requirement: FR216 in .harness/requirements.md (grep -n "FR216").

Goal:
Review finding F1 (IMPORTANT). In server/src/http/featureRoutes.ts, the try-again "make_job" case (~line 628-636) picks the job to make with `entry?.outcome === "approved" ? current + 1 : current`. A job that ended "already_done" must count as finished too, so after job 2 ends already done and making job 3 fails (feature paused at pause_step "make_job" with current_job still 2), try-again makes job 3, not job 2. Change the condition to treat "already_done" like "approved" and nothing else.

Acceptance Criteria:
- Red first: a new test fails on the current code (try-again makes job 2 again) and passes after the fix.
- Test (new file server/src/http/featureAlreadyDoneTryAgain.test.ts): a 3-job feature; job 2 ends already done (reuse the set-up of server/src/http/featureJobAlreadyDone.test.ts "M63zzzzt-AC4: job 2 of 3 ends as already done and the feature makes job 3" - copy its helpers into the new file, do not import from or edit that test file); making job 3 throws once (e.g. a makeJob / createJob dep that throws on its first call for index 3), so the feature pauses with pause_step "make_job"; then POST try-again: assert the feature's current_job is 3 and progress "job 3 of 3", and the job made is for index 3 (not a new job for index 2).
- No existing test file changed.

Relevant Files:
- server/src/http/featureRoutes.ts (make_job case), server/src/jobs/featureJobs.ts (moveOnToNextJob / pauseUnmade, read only), server/src/http/featureJobAlreadyDone.test.ts (read only, pattern), server/src/http/featureRetryKeepsChecksMislabel.test.ts (read only, pattern)

Files Allowed To Change:
- server/src/http/featureRoutes.ts
- server/src/http/featureAlreadyDoneTryAgain.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.

Tests:
cd server && bun test src/http/featureAlreadyDoneTryAgain.test.ts src/http/featureJobAlreadyDone.test.ts src/http/featureJobs.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts per command, and the plan/red replay summary lines)
- Unresolved issues
- Result: PASS | FAIL | BLOCKED
