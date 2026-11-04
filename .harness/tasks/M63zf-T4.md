TASK — M63zf T4: bring one M51y test through FR131's send-back (as M63ze did for its siblings) and back a T2 test name with its assertion

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "copy M63ze's test-local alreadySentBackOnce helper into one test with no assertion change, and add one missing schema assertion".

Goal:
1. server/src/http/jobsReviewModel.test.ts, test "M51y-AC2: a job that becomes stuck after its step-definition reviews has the job model loaded back first, and it stays loaded when the job is thrown away" fails since M63ze (commit bf1b68e0, FR131): 4 failed step-definition reviews now send the checks back once instead of making the job stuck. It pins "a job made stuck at its first step-definition exhaustion" — the class the owner OK'd on 2026-11-04 ("Yes, update them (Recommended)", AC131). Make it pass the same way M63ze did for its sibling tests: add a test-local helper `alreadySentBackOnce(id)` (copy exactly from server/src/http/jobsRedGate.test.ts lines 164-169: it writes `proposals[0].untestable_sent_back = { at, reasons: [] }` into the stored job JSON under the test's jobs folder) and call it in that test just before the approve POST. Adapt only the path to the job file to this test file's own variables (find how this file's base/jobs folder is named). Do NOT change any assertion, expectation, queue or other line of that test or any other test.
2. server/src/http/scenarioReviewProvableRule.test.ts (new in T2): the test named "M63zf-AC2: the scenario review request carries the rule as condition (7)..." claims the step-definition review schema does not allow `untestable`, but has no assertion for it. Add an assertion that a captured step_definition_review request's `format` reason item has no `untestable` property — if that test's harness never makes a step-definition review call, instead assert it on whatever the test can reach (e.g. drive one job to its step-definition review as other tests in the repo do), or, if neither is practical, rename the test so its name says only what it asserts and report that.

Relevant Requirements:
- .harness/requirements.md lines 1496-1511 (FR131), 2540-2547 (AC131: the existing-test rule and owner OK).

Acceptance Criteria:
- The M51y-AC2 test passes with every assertion unchanged (diff shows only the added helper and its one call, plus any import such as readFileSync/writeFileSync it needs).
- The M63zf-AC2 test name matches what it asserts.

Relevant Files:
- server/src/http/jobsReviewModel.test.ts (the test ~line 289)
- server/src/http/jobsRedGate.test.ts lines 164-182 (the helper and where it is called)
- server/src/http/scenarioReviewProvableRule.test.ts

Files Allowed To Change:
- server/src/http/jobsReviewModel.test.ts
- server/src/http/scenarioReviewProvableRule.test.ts

Constraints:
- Do not weaken tests: no assertion in jobsReviewModel.test.ts may be removed, loosened or changed.
- Do not change any production file.
- Focused tests only. NEVER run the full server suite. Run in the foreground, never in the background.
- Do not touch the live Mac server, reports/ or research_notes/. No git commits, no git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/jobsReviewModel.test.ts src/http/scenarioReviewProvableRule.test.ts

Return:
- Summary
- Files changed
- Existing tests edited (file, test name, exactly what changed)
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues
