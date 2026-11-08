TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - a one-line state reset in code just written by T3 plus one job-API test modelled on an existing one in the same file.

Goal:
Correction to T3 (commit 758fa721), FR158 (3) "when an attempt follows one whose lint or typecheck failed". In /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts the step-definitions attempt loop keeps `lastCheckFailure` (declared ~line 1765, used ~lines 1972-1990) so a retry that fails the same check can put back clean files. Today `lastCheckFailure` is only reset when an attempt's checks run; an attempt whose reply is unusable / rejected (`files` undefined, the `else` branch that records step_definitions_rejected, ~line 2151) leaves it set, so attempt N check-fail, attempt N+1 rejected, attempt N+2 same check-fail can still put back files from attempt N. Make the rule strictly back-to-back: set `lastCheckFailure = null` for any attempt that does not reach the lint/typecheck run (every path in an attempt that skips the checks). Do not change anything else.

Add one test to server/src/http/jobsKeptPreviousStepFile.test.ts (a new file from this milestone, so adding tests there is allowed; do not change its existing tests or expect lines): attempt 1's typecheck fails naming only A; attempt 2's reply is unusable (e.g. not valid step files - copy how an existing test in jobsStepFileChecks.test.ts or the step-definition tests produces a rejected reply, or a reply without the required format); attempt 3's answer fixes A but breaks B. Expect no step_file_kept_previous event, and attempt 3 fails its typecheck as today (so B takes the rewrite). Write the test first and see it fail on the current code, then make the change.

Relevant Requirements:
FR158 (3) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines 2226-2231).

Acceptance Criteria:
- New test passes; it fails before the code change.
- All tests in jobsKeptPreviousStepFile.test.ts and jobsStepFileChecks.test.ts pass; typecheck exit 0.

Relevant Files:
- server/src/jobs/jobs.ts (~1760-1770, ~1950-1995, ~2140-2160)
- server/src/http/jobsKeptPreviousStepFile.test.ts
- server/src/http/jobsStepFileChecks.test.ts (read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsKeptPreviousStepFile.test.ts

Constraints:
- Do not edit any other test file. Do not change existing expect lines in jobsKeptPreviousStepFile.test.ts.
- Another worker edits server/src/jobs/importCorrections.ts and a new server/src/jobs test file concurrently; do not touch them. If typecheck fails ONLY in files you did not change, report it rather than fixing it.
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzl-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsKeptPreviousStepFile.test.ts src/http/jobsStepFileChecks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence
- Unresolved issues
