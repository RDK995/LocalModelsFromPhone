TASK  M63zzzzzzw T2b — finish the console step: move the menu entry before the pop-ups
Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — the implementation of T2 is already in the working tree; this is moving one array entry and updating one assertion in the NEW test file, both with a stated oracle.

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzw-rules.txt first.

Background:
T2 (packet .harness/tasks/M63zzzzzzw-T2.md — its Acceptance Criteria are the acceptance criteria of this task too) was implemented by an earlier attempt and left UNCOMMITTED in the tree: server/src/jobs/checkMenu.ts (one new TYPESCRIPT_MENU entry), server/check-menu/typescript/ken-menu.steps.ts (console recorder + step), new server/src/jobs/checkMenuConsole.test.ts. That attempt APPENDED the entry at the very end of TYPESCRIPT_MENU, which breaks the existing test server/src/jobs/checkMenuAlert.test.ts:148 (`TYPESCRIPT_MENU.slice(-2)` must equal the two pop-up entries). The owner decided (2026-11-20, "Put it before the pop-ups (Recommended)"): the console entry goes immediately BEFORE `an alert popped up with the text {string}`; the two pop-up entries stay the last two. Do NOT redo the work; keep it.

Goal / Acceptance Criteria:
1. In server/src/jobs/checkMenu.ts, move the existing `the console logged {string}` entry (currently the last element of TYPESCRIPT_MENU, ~lines 309-316) so it sits directly before the `an alert popped up with the text {string}` entry. Text of the entry unchanged. Nothing else in checkMenu.ts changes (`git diff d8ee9f2f -- server/src/jobs/checkMenu.ts` must show only the added entry, in its new place).
2. In server/src/jobs/checkMenuConsole.test.ts (a new file of this milestone; you may edit it), update the test "ends with the console step..." (~line 117) so it asserts: the console entry is third from the end (keyword Then, phrase `the console logged {string}`, blanks ["text"]); the second-from-last is `an alert popped up with the text {string}` and the last is `no alert popped up`; the step file defines the step once. Rename the test title accordingly (e.g. "sits just before the two pop-up entries, ..."). Red first: run the file before moving the entry and see the updated case fail.
3. server/src/jobs/checkMenuAlert.test.ts is NOT edited and passes.
4. Read the rest of the in-tree T2 work against T2's acceptance criteria and report (do not silently change) any gap. Known recorded interpretation: the real console functions are put back at the start of the next scenario and at the end of the run rather than in an After hook, because an extra After hook changes cucumber's step summary that checkMenu.test.ts:219 asserts; that is accepted provided the record is cleared per scenario and test (e) passes.

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (moving the console entry only)
- server/src/jobs/checkMenuConsole.test.ts

Tests (run each in the foreground):
- cd server && bun test src/jobs/checkMenuConsole.test.ts src/jobs/checkMenuAlert.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenuStorage.test.ts src/jobs/checkMenuInteraction.test.ts
- cd server && bun test src/jobs/interactionDeps.test.ts src/jobs/interactionDepsPlainPage.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/jobsCheckMenu.test.ts
- cd server && bun test src/jobs/planReplay.test.ts
- cd server && bun test src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
