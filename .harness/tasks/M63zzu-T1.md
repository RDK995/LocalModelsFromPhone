TASK M63zzu-T1 — selector blank type

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one new case in an existing switch, input/output stated.

Goal:
Add a new menu blank type "selector" to server/src/jobs/checkMenu.ts: extend `MenuBlank` with "selector" and add a `case "selector"` to `checkBlank` that returns undefined when the value is non-empty (after trim), at most 200 characters and contains no line break (\n or \r), else a plain-words reason in the same style as the other cases, e.g. 'is not a CSS selector; use one line of at most 200 characters, such as "input[type=text]"'. Parsing the selector is NOT done here (an unparseable selector is recorded at the When step at run time, FR166 (3)). Do not add any menu entries (that is a later task).

Relevant Requirements:
FR166 (3) (new blank type: selector, at most 200 characters, no line break), AC165 (c), FR163 (2) — .harness/requirements.md lines 2475-2511.

Acceptance Criteria:
- checkBlank("selector", "input[type=text]", {}) and checkBlank("selector", "form button.primary", {}) return undefined.
- "" , "   ", a 201-character value, "a\nb" and "a\rb" each return a reason string starting with "is not a CSS selector".
- The reason reaches checkMenuProposal's rejection like other blanks (naming scenario, step and blank): show it with one test that calls checkMenuProposal on a proposal using an entry whose blanks include "selector" — build a one-entry test menu inline in the test (e.g. {keyword:"When", phrase:"I click {string}", meaning:"x", example:'I click "button"', blanks:["selector"]}) and assert the failure reason contains the scenario name, the step text and "is not a CSS selector". Follow how server/src/jobs/checkMenuBlanks.test.ts already tests the tag/attribute blanks through checkMenuProposal.
- Every existing case unchanged; TypeScript exhaustiveness still holds.

Relevant Files:
- server/src/jobs/checkMenu.ts (MenuBlank at line 14, checkBlank at ~266)
- server/src/jobs/checkMenuBlanks.test.ts (pattern to copy; do not edit it)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuSelectorBlank.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green -> Refactor: write the new test first and see it fail.
- See the run rules in .harness/tasks/M63zzu-common.txt (read it; they are binding).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
