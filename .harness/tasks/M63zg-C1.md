TASK

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "review cycle 1 finding 1: narrow an existing scan to the current plan round and add one server test; clear oracle, bounded to the carry-over lookup".

Goal:
Fix review finding 1 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zg-cycle1.md (read the "### 1" section). Try again (POST /v1/features/{id}/try-again) must carry approved checks only from an earlier try of the SAME planned job in the CURRENT plan. Today `approvedChecksOfEarlierTry` in server/src/jobs/featureJobs.ts matches `feature.jobs` entries by plan number only and walks back past a re-plan the rest (FR106), so a replanned job N with no approved checks of its own (e.g. cancelled while waiting for check approval) carries the pre-replan job N's approved_scenarios. After the fix, the scan must ignore every `feature.jobs` entry made before the latest approved re-plan (entry in `feature.replans`) whose `from_index <= index`. Jobs at plan numbers below every re-plan's from_index are unaffected (a re-plan keeps them). How to tell an entry's round is your choice: e.g. compare the job's created time (via `deps.getJob(id)`) against the re-plan's `approved_at`, or record the re-plan round on each `feature.jobs` entry when it is made. Choose the smallest robust option; note that a re-plan's approved_at and the replanned job's creation can be in the same millisecond, so a time comparison must treat "created at or after approved_at" as current-round, and entries from before the re-plan must still be excluded - prefer a rule that cannot misclassify (e.g. position in feature.jobs relative to the re-plan, or a recorded round) if time is ambiguous.

Relevant Requirements:
FR132 (read /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 1512-1522): checks are carried only from "an earlier try of the same planned job". FR106 (re-plan the rest rewrites the checks of the jobs it replans). AC130 (lines 2531-2539).

Acceptance Criteria:
- A new server test in server/src/http/featureRetryKeepsChecks.test.ts drives: a planned job with owner-approved checks, paused; POST /v1/features/{id}/replan and its plan approve (re-plan the rest from that job); the replanned job proposes fresh checks and waits for approval; cancel that replanned job while it waits; then POST try-again. It asserts the new try makes a scenario proposal and waits for "approval", has no `checks_carried` event and no `carried_checks` (and approved_scenarios not equal to the pre-replan checks). This test fails before the production fix (red) and passes after (green).
- A try again after a re-plan where the replanned job N itself had approved checks still carries the replanned job's checks (add an assertion or a test for this; it should pass).
- All existing tests in the Tests command still pass; the M63zg-AC1/AC2/AC3 tests are unchanged.

Relevant Files:
- server/src/jobs/featureJobs.ts (approvedChecksOfEarlierTry ~line 342, retryFeatureJob, makeJobOf, entryIndex)
- server/src/jobs/featureStore.ts (Feature.replans ~line 161, feature.jobs entry type)
- server/src/http/featureRoutes.ts ~lines 405-432 (re-plan approve: pushes to replans, then makeJobOf) - read only unless you record the round on entries and it must be passed from here
- server/src/http/featureRetryKeepsChecks.test.ts (existing M63zg tests and helpers; add the new test here, reuse helpers)
- server/src/http/featureReplan.test.ts (how re-plan the rest is driven; read only)
- The reviewer's probe output is appended to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zg-review.log (read only; it shows the reproduced scenario)

Files Allowed To Change:
- server/src/jobs/featureJobs.ts
- server/src/jobs/featureStore.ts (only if you record the round on feature.jobs entries)
- server/src/http/featureRoutes.ts (only if needed to pass the round when the re-plan makes its job)
- server/src/http/featureRetryKeepsChecks.test.ts (add tests only; do not change existing tests in it)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests. Do not edit any existing test's assertions or names in any file; add new tests only. If an existing test would have to change, stop and report FAIL with the test name and why.
- Build it red, green, refactor: write the failing test first and confirm it fails for the stated reason.
- Never run the full server suite. Run only the Tests command below, in the foreground (never backgrounded).
- Do not touch reports/ or research_notes/, .harness/, or anything outside the repository. Nothing on the live Mac (no server restart, no HTTP calls to a running server).
- Do not commit; the orchestrator commits. Never git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureRetryKeepsChecks.test.ts src/http/featureReplan.test.ts src/http/featureRetrySkip.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
