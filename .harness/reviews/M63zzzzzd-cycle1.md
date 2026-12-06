# M63zzzzzd cycle 1 review

Verdict: CHANGES REQUIRED
Reviewer tier: opus (Top), TOP_TASK_IN_DIFF. Diff 47ce632c..5a92ec6f. Validation log: .harness/evidence/M63zzzzzd-review.log

## Summary table

| Criterion | Result |
|---|---|
| M63zzzzzd-AC1 | PASS |
| M63zzzzzd-AC2 | PASS |
| M63zzzzzd-AC3 | PASS |
| M63zzzzzd-AC4 | FAIL (F1) |

Findings: 1 BLOCKER (F1), 0 IMPORTANT, 2 OPTIONAL (F2, F3).

## Validation re-run (from server/, each group foreground)

- G1 206/0/491 (gate corpus + replay lines identical to M63zzzzza-review.log)
- G2 118/0/253; G3 109/0/260; G4 174/7/273 (the 7 known redTaskFileImport only)
- G5 79/0/2373; G6 33/0/251; G7 29/1/199 (NEW failure, F1); G8a 20/0/125; G8b 21/0/96
- G9 14/0/460; G10 (+redDisputeVerdict) 36/0/255; R 23/0/2002; TC exit 0
- Extra: other red/green tests outside the groups, X1 (8 http files) 27/0, X2 (8 jobs files) 139/0
- G1-G8 total 789 pass / 8 fail vs before 790 / 7
- No architectural drift: changes stay in C16 (jobs dispute path) and C9 (runner report).


Acceptance Criterion:
M63zzzzzd-AC3: Runner tests show each dispute (job, task, decider, outcome) listed in the e2e run report.

Implementation Evidence:
server/scripts/e2e-runner.ts disputeLines (DISPUTE_DETAIL regex) and "## Red-test disputes" section before "## Jobs".

Test Evidence:
server/scripts/e2e-runner-disputes.test.ts (4 tests: rule/wrong, none/undecided, review model/right, review model/unreadable verdict across two jobs in order; no heading without events; raw odd detail). Exact server detail formats pinned in server/src/jobs/redDisputeVerdict.test.ts and match the regex. Group R re-run: 23 pass, 0 fail.

Result:
PASS

## Finding F1

Severity:
BLOCKER

Problem:
Regression: an existing test now fails. server/src/http/jobsRedSendBack.test.ts > "a protected red test the worker could not pass and asked to change (FR201 (3))" > "AC3 (b): a refused edit in the fresh retry (attempt 3) that then fails at green: one send-back before the split, attempt not advanced" fails at line 186 (Expected "ready_for_sign_off", Received "stuck"). Its attempts 1 and 2 fail at green the same way against the locked test, so a dispute opens; no fixed rule decides; with disputeReview now on by default the server makes an extra review-model chat call that consumes the next scripted reply (`refused`) as an unreadable verdict, shifting the script so the job goes stuck. Deterministic (fails alone too). Passed in M63zzzzzc review G7 (30/0). In a scratch worktree at 5a92ec6f with only `disputeReview: false` added to that file's createServer jobs options, the file passes 6/0. Task-level verification never ran G7 (verifier results list G10, G9, G1, G6, R, TC only), so this was missed.

Evidence:
server/src/http/jobsRedSendBack.test.ts:55 (createServer without disputeReview) and :181-186; server/src/jobs/jobs.ts:3236 (`decision === null && this.models.disputeReview !== false`); .harness/evidence/M63zzzzzd-review.log section G7.

Why it matters:
AC4 requires the focused tests to pass with only the 7 known redTaskFileImport failures; session rules say any other failing existing test is a regression and a stop. This is the same class of change as the one permitted setup line in jobsRedDispute.test.ts, but no permission covers this file.

Suggested correction:
Recommended: add `disputeReview: false` to the jobs options in jobsRedSendBack.test.ts makeServer (line 55; a non-expect setup line, the same class as the already permitted jobsRedDispute.test.ts change). Because the session rules allow only the one named existing-test edit, this needs the owner's OK first (the owner has given class-level OKs for same-kind setup-only test changes before). Do not turn the review off by default to dodge this: FR223 requires the review model to judge on the real app, and jobRoutes passes the option through with the default on. Then re-run every group G1-G10 and R (task verification skipped G2-G5, G7, G8), and confirm G1-G8 is back to 790 pass / 7 known fails.

Acceptance Criterion:
M63zzzzzd-AC1: stub "wrong" verdict unlocks, new red test written and gated, judgement went to review model with task/scenario/test/failure.

Implementation Evidence:
server/src/jobs/jobs.ts:3236-3245 (disputeRedTest -> judgeDispute -> returnTestToRed with dispute-review-model feedback), judgeDispute/disputeReviewRequest (fresh 2-message request on reviewModelName, model_calls step red_test_dispute_review); redRules.ts parseDisputeVerdict, disputeReviewDecidedDetail, row dispute-review-model.

Test Evidence:
server/src/http/jobsRedDisputeReview.test.ts "AC1" (exact decided detail, test removed+unlocked at red, red_passed after decision, new sha = CLEAN_REWRITTEN != old, one judge request to REVIEW with 2 messages containing goal, scenario, test, failure; one model_calls entry on REVIEW). G10 36/0.

Result:
PASS

Acceptance Criterion:
M63zzzzzd-AC2: "right" keeps lock and task goes on; unreadable also keeps lock; both job events with decider "review model" and outcome.

Implementation Evidence:
jobs.ts:3239-3242 (event pushed with disputeReviewDecidedDetail, return false on right/unreadable); call errors also map to unreadable.

Test Evidence:
jobsRedDisputeReview.test.ts two "AC2" tests (exact details, same sha before/after, task_retry_fresh, no send-back, ready_for_sign_off); redDisputeVerdict.test.ts exact formats and parser edge cases. G10 36/0, G9 14/0.

Result:
PASS

Acceptance Criterion:
M63zzzzzd-AC4: FR221 gate corpus passes; existing assertions unchanged; typecheck and focused tests pass with counts.

Implementation Evidence:
n/a (validation criterion).

Test Evidence:
Gate corpus lines identical to .harness/evidence/M63zzzzza-review.log; G1 206/0; TC exit 0; assertion diff shows only the one disputeReview:false setup line. But G7 30 tests 29 pass 1 fail (jobsRedSendBack.test.ts AC3 (b)), a new regression caused by this milestone (see F1). G1-G8 789 pass / 8 fail vs before 790 / 7.

Result:
FAIL

## Finding F2

Severity:
OPTIONAL

Problem:
Stale doc comment: disputeRedTest's JSDoc still says "when no rule decides the test stays locked and false is returned"; with disputeReview on, the review model now judges and may return true.

Evidence:
server/src/jobs/jobs.ts:3209-3211

Why it matters:
Misleads the next reader about the dispute flow.

Suggested correction:
Amend the sentence: "when no rule decides, the review model judges (unless disputeReview is false); wrong goes back to red as above, right or unreadable keeps the test locked and false is returned."

## Finding F3

Severity:
OPTIONAL

Problem:
New test file carries unused copied constants (OUTSIDE_FILE, OUTSIDE, MISSING, CRASHY, PASSES_AT_ONCE, USES_NO_TASK_FILE, plain, QUIET, QUIET_BAD, QUIET_GOOD, QUIET_CODE, quietTask, refused, twoSameGreenFailures).

Evidence:
server/src/http/jobsRedDisputeReview.test.ts:135-162

Why it matters:
Dead fixtures obscure which inputs the tests actually exercise.

Suggested correction:
Delete the unused constants.

