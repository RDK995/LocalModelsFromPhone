TASK M63zzzzw-T1b (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: one-line de-duplication in a pure helper plus one test case stated below)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzw-rules.txt first and follow it exactly.

Goal:
`matchReviewScenarioNames` in server/src/jobs/jobs.ts (~line 408) must treat realNames as a set: the same real name given twice (the call site passes the proposal's scenario names plus featureCheckNames, and a put-in feature check is also one of the proposal's scenarios, so its name appears twice) counts as ONE real name. Today `const real = [...realNames];` keeps duplicates, so a labelled feature check name finds two hits and is left unchanged.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4478-4483 (FR219 (1): "If exactly one real name matches ...").
- Milestone M63zzzzw-AC1 ("feature check names included").

What to do:
1. Red: in server/src/jobs/reviewScenarioNames.test.ts add one test: realNames = ["Counts words", "Feature check A", "Feature check A"] (the duplicate as the call site produces it); reason { scenario: "Feature check A (new)", reason: "x" } is rewritten to scenario "Feature check A" with reason "x". Run it and see it fail.
2. Green: in matchReviewScenarioNames change `const real = [...realNames];` to `const real = [...new Set(realNames)];` (nothing else).
3. Do not change any existing expect line in that file or elsewhere.

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/jobs/reviewScenarioNames.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/reviewScenarioNames.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not weaken tests.
- Another worker may at the same time be adding a NEW file server/src/http/scenarioReviewLabelledNames.test.ts; do not touch it.

Tests:
- cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/reviewScenarioNames.test.ts
- cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, pass/fail counts)
- Test result (PASS/FAIL)
- Unresolved issues
