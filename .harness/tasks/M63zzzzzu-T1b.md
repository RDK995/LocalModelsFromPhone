TASK M63zzzzzu-T1b   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK - two stated edits in one function plus two test cases; corrections found by T1's verifier)

Read first: .harness/tasks/_M63zzzzzu-rules.txt (session rules, test groups). T1 is committed (03142027); this corrects it.

Goal:
Two small corrections in server/src/jobs/featurePlan.ts so that FR237 (2)'s "replies with nothing dropped are unchanged" holds exactly, and a late plan reply is not recorded. Built red -> green.

Exact behaviour:
1. dropHarnessOwnWork (featurePlan.ts ~183): when NO job in the list is dropped, the result's `kept` must be the input jobs unchanged (same builds_on arrays, including any duplicate entries such as [1, 1] and the written order). Today it rebuilds builds_on through a Set, so [1, 1] becomes [1]. Simplest correct fix: if `dropped.length === 0` return `{ kept: jobs, dropped }`. When some job IS dropped, keep today's behaviour (re-pointed lists deduped and ascending; other lists mapped to new numbers).
2. runFeaturePlan, both branches (~1039 re-plan, ~1064 plan): move the new `if (... .dropped) recordTurnedDown(...)` line to AFTER the late-reply `stillPlanning()` check, so a late reply that is discarded records nothing. Keep the same record contents. In the re-plan branch the check is `const current = stillPlanning(); if (!current) return;` - put the record right after that return.
3. Tests: add to server/src/jobs/featurePlanHarnessOwnWork.test.ts (the new file from T1; this is not an existing-at-baseline test):
   (i) validateFeaturePlan on a two-job plan with no detector words and job 2 builds_on [1, 1] returns jobs deep-equal to the input jobs (builds_on [1, 1]) and no `dropped` key (`"dropped" in reply` is false). Same for validateFeatureReplan with a new job builds_on [k, k] (k a kept job number below fromIndex).
   (ii) if practical with the existing (h) harness: none required for item 2 (no test needed; do not build a complicated late-reply test). Leave (h) passing.
   Show (i) failing before the change (save red output to .harness/evidence/M63zzzzzu-T1b-red.log).

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/jobs/featurePlanHarnessOwnWork.test.ts
- .harness/evidence/M63zzzzzu-T1b-red.log

Constraints:
- No other behaviour change. No prompt, schema, or reason text changed. Do not touch runFeatureChecksFixUp. Existing (baseline) test files are not edited. All session rules apply.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/featurePlanHarnessOwnWork.test.ts src/jobs/featurePlanHarnessFolders.test.ts src/jobs/featurePlanTestsOnly.test.ts src/jobs/featurePlan.test.ts src/jobs/featureReplan.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/gateCorpus.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence
- Unresolved issues
