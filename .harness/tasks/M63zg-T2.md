TASK

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "tests written from assertions the packet states, against behaviour T1 already built (no production change expected)".

Goal:
Add server tests (no production change) proving two things about try again (POST /v1/features/{id}/try-again, FR106) and re-plan the rest after M63zg-T1's carry-over:
1. A carried try (an earlier try of the same planned job had owner-approved checks) still has its request rewritten (FR105) and still asks its questions (FR66) before going on to its step definitions with the carried checks - i.e. the questions are asked and answered first, then no proposal is made and the job is queued with approved_scenarios equal to the carried set.
2. Re-plan the rest (FR106) on a feature whose paused job had owner-approved checks makes a new job for that plan index that proposes fresh checks (a scenario proposal is made and the job waits for "approval") and does NOT carry the earlier job's approved_scenarios / carried_checks.

Relevant Requirements:
FR132 (read /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 1512-1522), AC130 (lines 2531-2539). Also FR105, FR66, FR106.

Acceptance Criteria:
- M63zg-AC2 (rest): a server test through POST /v1/features/{id}/try-again shows the carried new try's request is still rewritten (the FR105 rewrite call happens / the job's request is the rewritten one, as existing rewrite tests check it) and that it still asks its questions (it waits for "answers" before anything else), then goes on with the carried checks without a proposal.
- M63zg-AC3: a server test through the re-plan-the-rest endpoint shows the replanned job for a plan index whose earlier job had approved checks makes a fresh scenario proposal and waits for "approval", with no carried checks.

Relevant Files:
- server/src/http/featureRetryKeepsChecks.test.ts (T1's tests: reuse its helpers and fixtures; add the new tests here)
- server/src/http/featureReplan.test.ts (how re-plan the rest is driven in tests - read only)
- server/src/http/featureTryAgainJobNote.test.ts, server/src/http/featureRetrySkip.test.ts (read only)
- server/src/jobs/featureJobs.ts, server/src/jobs/jobs.ts (read only - where carried_checks is set and consumed)

Files Allowed To Change:
- server/src/http/featureRetryKeepsChecks.test.ts

Constraints:
- Follow existing repository patterns.
- Do not change production code. If a test cannot pass without a production change, stop and report FAIL with the exact reason - do not change production code.
- Do not edit any existing test's assertions.
- Do not introduce dependencies.
- Never run the full server suite. Run only the Tests command below, in the foreground.
- Do not touch reports/ or research_notes/, or anything outside the repository.
- Do not commit; the orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureRetryKeepsChecks.test.ts src/http/featureReplan.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
