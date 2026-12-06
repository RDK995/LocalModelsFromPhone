# M63w cycle 1 review - CHANGES REQUIRED

| Criterion | Result |
|---|---|
| M63w-AC1 | FAIL |
| M63w-AC2 | PASS |

M63w-AC1: implementation in featureStore.ts (recordTurnedDown, thinkingCatcher), featureQuestions.ts, featurePlan.ts; tests in featureTurnedDown.test.ts (re-ran with featureJobListSaved.test.ts: 10 pass). FAIL because two turned-down paths are not recorded (below).
M63w-AC2: server `bun run typecheck` re-run clean; recorded full server suite 9 groups all exit 0 (173 in last group), mobile 1458 pass 0 fail; only edit to an existing-era test file since T1 is removal of an unused constant in a file new this batch.

## Finding 1
Severity: IMPORTANT

Problem: A turned-down checks answer, and a turned-down fix-up answer, are not recorded in `turned_down` when the answer, though turned down as a whole, left every asked job with saved checks. The code returns before `recordTurnedDown` is reached.

Evidence: server/src/jobs/featurePlan.ts, runFeaturePlan checks loop: `if (allAsked.every(...)) return finish(savedAfter, ...)` sits before `recordTurnedDown(... step: rp ? "re_plan_checks" : "checks" ...)`. runFeatureChecksFixUp: `if (missing.length === 0) { ... return; }` sits before `recordTurnedDown(... step: "fixup" ...)`. featureTurnedDown.test.ts does not cover these paths.

Why it matters: FR120 and AC122 say whenever an answer is turned down its text, thinking and reason are kept. Here the answer is turned down (checks_proposals entry has accepted:false) yet its thinking is lost and it is absent from the turned-down list.

Suggested correction: Call recordTurnedDown (with the same fields) before the early `finish`/return in both places, and add a test where a partly invalid answer still leaves all asked jobs with checks, asserting a turned_down entry with thinking.
