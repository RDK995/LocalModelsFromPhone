TASK M63zzzzw-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new pure helper plus one call in the scenario review path of jobs.ts, ordinary implementation with several matching cases)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzw-rules.txt first and follow it exactly.

Goal:
FR219 (1): a scenario review reason whose `scenario` name carries the label shown in the review text ("(new)" / "(keeps working)"), surrounding quotes, a leading "Scenario:"/"Scenario Outline:", other letter case or doubled spaces is rewritten to the real scenario name right after the verdict is read, so FR172 (5), FR217 (1), FR139 and FR130 (all exact-name lookups) find it.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4467-4500 (FR219; items (1), (2) and the name-matching part of (3) are yours) and lines 6282-6287 (AC218).
- Milestone .harness/milestones.md section `## M63zzzzw`, criterion M63zzzzw-AC1.

What to build (server/src/jobs/jobs.ts):
1. A pure exported helper, e.g. `export function matchReviewScenarioNames<R extends { scenario: string }>(reasons: ReadonlyArray<R>, realNames: Iterable<string>): R[]`, placed near `unanswerableObjections` (~line 410) with a short FR219 (1) doc comment in the file's style.
   - A reason whose `scenario` is exactly one of realNames: unchanged (same object is fine).
   - Otherwise tidy the name: trim; strip surrounding ' " ` quotes; strip a leading `Scenario:` or `Scenario Outline:` (any case, optional spaces after the colon); strip a trailing `(new)` or `(keeps working)` (any case, with or without spaces before it and inside the parentheses edges); collapse runs of whitespace to one space; lowercase. Apply the strip steps so that combinations work, e.g. `'<name> (new)'`, `"<name>"`, `Scenario: <name> (new)`, `Scenario: "<name>" (new)` (repeat the strip steps until the string stops changing is acceptable).
   - Tidy every real name the same way. If exactly one real name's tidied form equals the reason's tidied form, return a copy of the reason with `scenario` set to that real name (every other field, including `reason` and `untestable`, unchanged and present/absent exactly as before). If none or more than one real name matches, the reason is left unchanged.
   - Does not mutate its input array or objects.
2. One call, in the scenario review handling: right after `const verdict = await this.reviewScenarios(...)` and `if (verdict === null) return;` (~line 5099-5100), BEFORE `let failedReasons = ...`, set `verdict.reasons = matchReviewScenarioNames(verdict.reasons, [...proposal.scenarios.map((s) => s.name), ...featureCheckNames])` (adjust to the verdict's actual type; if `verdict.reasons` is readonly or the passed branch has no reasons, handle it minimally without changing the verdict type's meaning). This applies to every job (menu or not). Nothing after it changes: FR172 (5), FR217 (1) (`unanswerableObjections`), FR139, FR130 and send-back text then naturally use the real name.
3. New unit test file server/src/jobs/reviewScenarioNames.test.ts (bun:test, style of nearby pure-helper tests) covering M63zzzzw-AC1: exact real name unchanged; `<name> (new)`, `<name> (keeps working)`, `<name>(NEW)`, `"<name>"`, `'<name> (new)'`, `Scenario: <name> (new)`, the name in different letter case, the name with doubled spaces — each rewritten to the real name; the same for a feature check name passed in realNames; a name matching no real name unchanged; a tidied name matching two real names (e.g. real names "Adds one" and "adds  one") unchanged; reason text and untestable flag (true, false, absent) never changed; input not mutated.

Red -> Green -> Refactor: write the test first and see it fail (missing export), then implement.

Relevant Files:
- server/src/jobs/jobs.ts (unanswerableObjections ~395-440; review handling ~5070-5180; reviewScenarios ~5272 for the verdict type)
- server/src/http/scenarioReviewUnanswerableObjection.test.ts (style reference; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/reviewScenarioNames.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- No prompt, review text or schema change. FR172 (5), FR217 (1), FR139, FR130/FR131 logic, MAX_REVIEW_REWRITES unchanged.

Tests:
- cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/reviewScenarioNames.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewProvableRule.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsUntestableSendBack.test.ts
- cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, pass/fail counts)
- Test result (PASS/FAIL)
- Unresolved issues
