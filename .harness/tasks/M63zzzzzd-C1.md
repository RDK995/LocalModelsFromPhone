TASK  M63zzzzzd-C1 (fix cycle 1 corrections F1, F2, F3)
Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK, detail "one owner-approved setup line, one doc-comment sentence, deletion of unused test constants; each stated exactly".

READ FIRST: .harness/tasks/_M63zzzzzd-rules.txt (session rules; follow exactly). Review report: .harness/reviews/M63zzzzzd-cycle1.md (findings F1, F2, F3).

Goal:
Correct review findings F1 (BLOCKER), F2 and F3 (OPTIONAL) without changing any behaviour or any expect line.

Relevant Requirements:
FR223 / M63zzzzzd-AC4 (existing test assertions unchanged; focused tests pass with only the 7 known redTaskFileImport failures).

Acceptance Criteria:
- F1: in server/src/http/jobsRedSendBack.test.ts, function makeServer (around line 55), add `disputeReview: false, ` to the `jobs: { ... }` options object, immediately after `stepDefinitionReview: false, ` (same placement as server/src/http/jobsRedDispute.test.ts line 53). OWNER APPROVAL 2026-11-13 covers exactly this one setup line in this one file: nothing else in that file may change. No expect line anywhere may change.
- After F1, G7 (see rules file) shows 30 tests, 0 fail.
- F2: in server/src/jobs/jobs.ts, the JSDoc above `private async disputeRedTest` (around lines 3209-3211): replace the clause "when no rule decides the test stays locked and false is returned." with "when no rule decides, the review model judges (unless disputeReview is false): wrong goes back to red as above and true is returned; right or unreadable keeps the test locked and false is returned." Comment-only change; no code change in jobs.ts.
- F3: in server/src/http/jobsRedDisputeReview.test.ts (around lines 135-162), delete the module-level constants that are never referenced anywhere in that file. Candidates named by the reviewer: OUTSIDE_FILE, OUTSIDE, MISSING, CRASHY, PASSES_AT_ONCE, USES_NO_TASK_FILE, plain, QUIET, QUIET_BAD, QUIET_GOOD, QUIET_CODE, quietTask, refused, twoSameGreenFailures. For EACH one, grep the file first; delete it only if its name appears nowhere else in the file (including in other deleted constants' initialisers - delete dependants together). Keep anything still referenced. No test() block or expect line may change. Then remove any import that becomes unused as a result (typecheck must still pass).
- TC exit 0.

Relevant Files:
- server/src/http/jobsRedSendBack.test.ts
- server/src/http/jobsRedDispute.test.ts (reference only, line 53)
- server/src/jobs/jobs.ts (doc comment only)
- server/src/http/jobsRedDisputeReview.test.ts

Files Allowed To Change:
- server/src/http/jobsRedSendBack.test.ts (the one setup line only)
- server/src/jobs/jobs.ts (the JSDoc sentence only)
- server/src/http/jobsRedDisputeReview.test.ts (deleting unused constants/imports only)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests. No existing expect line may be added, removed or edited.
- Never commit, push, stash, reset, rebase or switch branch. Do not touch the 7 known failing tests.
- Never contact 127.0.0.1:7789; never start the fix-loop driver.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call, never backgrounded; commands verbatim from the rules file):
- G7: bun test src/http/jobsRedIsolationClash.test.ts src/http/jobsRedNoTestChange.test.ts src/http/jobsRedMissingImport.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedTaskFileImport.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/jobsCheckOnlyTask.test.ts
- G10: bun test src/http/jobsRedDispute.test.ts src/jobs/redDispute.test.ts src/http/jobsRedDisputeReview.test.ts src/jobs/redDisputeVerdict.test.ts
- TC: bun run typecheck
Expected: G7 30 pass 0 fail; G10 36 pass 0 fail (same count as before); TC exit 0.

Return:
- Summary
- Files changed
- Tests run (bun summary lines verbatim per group)
- Test result
- Unresolved issues
