TASK (M63zzzzzzi T4, Cheap / haiku, reason_code BOUNDED_LOW_RISK: tightening assertions in a test this milestone itself added, plus read-only AC4 checks)

Goal:
1. In server/src/http/jobsLockedSameFailure.test.ts case (a) (around lines 130-147), add assertions that job.stuck.reason contains the EXACT failing step text and the EXACT assertion message that lockedFailureOf() parses from the fake scenarios-check output the test feeds in (read the test's fake output and server/src/jobs/lockedFailure.ts to determine both strings; assert them verbatim, e.g. expect(job.stuck.reason).toContain(`"<step>"`) and toContain(`"<message>"`), matching how jobs.ts formats the reason). Keep every existing expect line in that file unchanged; only add lines. This file was added by this milestone (commit c16662f7), so tightening it is allowed. Do not edit any other test or source file.
2. Read-only AC4 checks, reported in your return (do not change anything for them):
   a. `git diff 1ef199b3 HEAD -- server` restricted to test files that existed at 1ef199b3 (`git diff --name-status 1ef199b3 HEAD -- 'server/**/*.test.ts'`: list M entries); for each modified pre-existing test file, show whether any line beginning with or containing `expect(` was removed or changed (`git diff 1ef199b3 HEAD -- <file> | grep '^[-+].*expect('`). Report output verbatim.
   b. `git diff --name-status 1ef199b3 HEAD` full list; report whether any prompt file, reply schema, check-menu phrase file or known-good reply (server/fixtures/known-good or similar) changed.
   c. `git ls-files` for these fixtures (all must be tracked): server/fixtures/plan-replies/replies/2026-11-16T22-57-15-970Z-7wci94__{1edaf5cd,56651339,ef22b508}__plan-1*, 2026-11-16T22-57-15-970Z-7wci94__56651339__split-1*, server/fixtures/red-tests/tests/2026-11-16T22-57-15-970Z-7wci94__{1edaf5cd,ef22b508}__t0-a1*, __56651339__t0-a1*, __56651339__t0-a4*. Report each path and tracked yes/no.

Relevant Requirements:
.harness/requirements.md FR246 (lines 5178-5224), AC245 (lines 7158-7164); milestone section "## M63zzzzzzi" in .harness/milestones.md (AC3, AC4).

Acceptance Criteria:
- jobsLockedSameFailure.test.ts (a) asserts the exact step and exact message in the stuck reason; all its tests pass; no existing expect line in it changed (git diff of that file shows only added lines).
- AC4 check outputs reported verbatim.

Relevant Files:
- server/src/http/jobsLockedSameFailure.test.ts, server/src/jobs/lockedFailure.ts, server/src/jobs/jobs.ts (search task_locked_check_same_failure for the reason format)

Files Allowed To Change:
- server/src/http/jobsLockedSameFailure.test.ts
- .harness/evidence/M63zzzzzzi-T4-worker.log (new; save your test output there)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzi-rules.txt and follow every line.
- Red is not required for pure tightening of passing behaviour, but run the test after adding the assertions and confirm they pass; if they fail, report FAIL with the output (do not change source).

Tests:
cd server && bun test src/http/jobsLockedSameFailure.test.ts src/jobs/lockedFailure.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), AC4 check outputs, planReplay/redReplay counts, Unresolved issues
