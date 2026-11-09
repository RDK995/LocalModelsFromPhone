TASK  M63zzzb-C1 (review cycle 1 correction for finding I1)   Tier: Cheap (haiku)   routing: reason_code BOUNDED_LOW_RISK, detail "test written from an assertion the review report already states; one existing test file gains one test; no production change"

Goal:
Add one test to server/src/jobs/checkMenuMoveGroup.test.ts proving the case AC3 names: a When menu step listed under Given (Given still non-empty) is moved to the end of When, in order, and the move is reported.

Relevant Requirements:
- Milestone M63zzzb-AC3 (/Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, the line starting "- [ ] **M63zzzb-AC3**"): "checkMenuProposal moves a When menu step listed under Given (Given still non-empty) to the end of When in order and reports the move".
- Review finding (Severity: IMPORTANT, first finding): /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzb-cycle1.md, section "## Findings".

Acceptance Criteria:
- A new `test(...)` inside the existing `describe("checkMenuProposal moves a misplaced menu step", ...)` block in server/src/jobs/checkMenuMoveGroup.test.ts, using the file's existing helpers (`step`, `scenario`, `proposal`, `opts`).
- Input scenario: Given = [ "the project folder has a package.json", <a When menu step from TYPESCRIPT_MENU> ]; When already holds a different When menu step (e.g. "I read the project's package.json"); Then holds a Then step. Pick the misplaced When phrase from TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts (keyword "when"); do not invent phrases. If it takes an argument, supply a valid one.
- Asserts: `r.ok` is true; the scenario's `when` phrases equal [existing When step, moved step] (moved step last); the scenario's `given` phrases equal ["the project folder has a package.json"]; `r.moved` toEqual `[{ scenario: "Moves", step: "When <the moved step text as the existing first test formats it>", from: "Given", to: "When" }]`. Look at the first test in the file to see how `step` text is formatted (e.g. "Then the command succeeded"); for a step with an argument, run the test and copy the exact format the code produces only after confirming it is the keyword + the phrase as written in that report format (prefer a no-argument When phrase to avoid this).
- The test passes against the current production code (the behaviour already works; this is coverage). Because the behaviour already exists, red-first is not possible; to show the test can fail, temporarily change one expected value, run it, see it fail, and restore it — mention that in your return.
- No other test in the file is changed; no production file changes.

Relevant Files:
- server/src/jobs/checkMenuMoveGroup.test.ts (edit)
- server/src/jobs/checkMenu.ts (read only: TYPESCRIPT_MENU, checkMenuProposal move pass)

Files Allowed To Change:
- server/src/jobs/checkMenuMoveGroup.test.ts (add one test only; existing lines unchanged)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests; no existing expect line may change or be removed.
- Never git stash, reset, checkout -- <path>, restore, or clean. Do not commit. Do not touch .harness/. Do not contact 127.0.0.1:7789.
- Run tests in the foreground only; never background.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuMoveGroup.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
