TASK M63zzzzt-T5 (fix cycle 1; tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: a new test case whose set-up needs a scenario settled by actually running the project's typecheck command in the job's worktree through the red gate)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzt-rules.txt first and follow it exactly.

Context: milestone M63zzzzt (FR216) is built on branch m63zzzzt-tests-only-already-done. A feature job whose red gate finds every new scenario already passing, and whose previous job's check run passed all its planned checks, now ends "already done": job state "approved" with an `already_done` event, the feature records outcome "already_done" (server/src/jobs/featureStore.ts, shared/api.ts), and the feature moves on via moveOnToNextJob in server/src/jobs/featureJobs.ts (onFeatureJobAlreadyDone). Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzt-cycle1.md (read the finding named below). Requirement: FR216 in .harness/requirements.md (grep -n "FR216").

Goal:
Review finding F4 (OPTIONAL): the endIfAlreadyDone hook inside settleScenariosByCommand in server/src/jobs/jobs.ts (~line 2549-2551; scenarios settled by running the project's typecheck/build/lint command, which already succeeds before the work) has no test. Add one AC4-style test to server/src/http/featureJobAlreadyDone.test.ts (new test case only; existing cases and expect lines untouched) where job 2's only new planned scenario is settled by the project's typecheck (or build/lint) command that exits 0 before the work, the previous job's check run (after_job 1) shows job 2's planned checks "pass", and the job ends already done: state approved with an already_done event naming after_job 1 and the commit, no send-back (no checks_sent_back event), branch tip unchanged, feature outcome "already_done", and the feature moves on (done when last job). Read settleScenariosByCommand first to learn how a scenario is matched to a command (and how the project's command is found, e.g. package.json scripts) and build the test project accordingly; reuse the file's existing helpers.

This is a test-only task. If the test shows the hook does not work, do not change production code: return FAIL with the failing output and your diagnosis.

Acceptance Criteria:
- The new test passes and exercises the settleScenariosByCommand path (prove it: e.g. temporarily removing the endIfAlreadyDone line there makes the new test fail - report that you checked this and then restore the line exactly; git diff of jobs.ts must be empty at the end).
- No existing expect line in any test file changed.

Relevant Files:
- server/src/jobs/jobs.ts (read only), server/src/http/featureJobAlreadyDone.test.ts

Files Allowed To Change:
- server/src/http/featureJobAlreadyDone.test.ts (add a test case and, if needed, small helpers; existing assertions unchanged)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.

Tests:
cd server && bun test src/http/featureJobAlreadyDone.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts per command, and the plan/red replay summary lines)
- Unresolved issues
- Result: PASS | FAIL | BLOCKED
