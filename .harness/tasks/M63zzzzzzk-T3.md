TASK (M63zzzzzzk T3, Cheap / haiku, reason_code BOUNDED_LOW_RISK: run stated checks and record their output; no code change)

Goal:
Produce the evidence for M63zzzzzzk-AC3 in one log file. Change no source or test file.

Relevant Requirements:
.harness/milestones.md section "## M63zzzzzzk", criterion M63zzzzzzk-AC3; AC247 in .harness/requirements.md (line 7254 onward).

Steps (run each from /Users/ryankenny/Projects/CodingHarnessv2, in the foreground, and append the exact command, its full output and its exit status to .harness/evidence/M63zzzzzzk-T3-validation.log):
1. `git diff cc479017b5d63279a7f6a22ac6a7a1e19e8966b8 HEAD --name-only` (list every changed path).
2. `git diff cc479017b5d63279a7f6a22ac6a7a1e19e8966b8 HEAD --diff-filter=M -- 'server/**/*.test.ts' 'server/**/*.test.tsx'` and then the same piped through `grep -E '^[-+].*expect' || true`. Write in the log whether any existing test file's expect line changed (expected: none; the only test files changed should be new ones).
3. `git diff cc479017b5d63279a7f6a22ac6a7a1e19e8966b8 HEAD --stat -- server/check-menu .harness/e2e/known-good server/fixtures` (expected: empty) and `git diff cc479017b5d63279a7f6a22ac6a7a1e19e8966b8 HEAD -- server/src/jobs | grep -nE '^[-+].*(content:|system|prompt|schema|Schema)' || true` so prompt/schema lines touched (if any) are visible.
4. Each of these, one at a time, in the foreground with a 10-minute timeout, recording pass/fail counts:
   - `cd server && bun test src/jobs/featureSlot.test.ts src/jobs/featureLiveWords.test.ts src/jobs/featureChecksCall.test.ts src/jobs/featurePlan.test.ts src/jobs/featureQuestions.test.ts src/jobs/featureStore.test.ts src/jobs/featureCallLimit.test.ts`
   - `cd server && bun test src/http/featureQuestions.test.ts src/http/featureStream.test.ts src/http/featurePlan.test.ts src/http/featurePlanChecks.test.ts src/http/featureTurnedDown.test.ts src/http/featurePause.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksResume.test.ts`
   - `cd server && bun test src/http/featureCallLimit.test.ts`
   - `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
   - `cd server && bun run typecheck`
5. End the log with a short table: each command, exit status, pass count, fail count.

Acceptance Criteria (M63zzzzzzk-AC3):
- The log exists and contains every command above with its real output and exit status.
- Report honestly: if any command fails or any existing expect line changed, Result is FAIL with what you saw. Do not fix anything.

Files Allowed To Change:
- .harness/evidence/M63zzzzzzk-T3-validation.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzk-rules.txt and follow every line (no source edits in this task at all).

Tests:
cd server && bun test src/http/featureCallLimit.test.ts src/jobs/featureCallLimit.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, the table from step 5, Unresolved issues
