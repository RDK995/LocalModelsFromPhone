TASK (M63zzzzzzh T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: lifecycle of the simulated page's storage in the check-menu step file, proven by a real cucumber run)

Goal:
In the TypeScript check menu step file, the simulated page's saved browser data (localStorage and sessionStorage entries) is kept for the whole scenario, so opening a component/page a second time in one scenario works like a page refresh. Each scenario starts with no saved data.

Relevant Requirements:
.harness/requirements.md FR245 (lines 5132-5177, part (1) and (3)), AC244 (7105-7110). Diagnosis: .harness/evidence/e2e/2026-11-16T21-14-38-295Z-6mfefd/diagnosis.md.

Design (as agreed at planning):
- server/check-menu/typescript/ken-menu.steps.ts: add a scenario-level copy of saved browser data (two maps/arrays of key/value entries: local, session). closeSimulatedPage copies the open window's localStorage/sessionStorage entries out BEFORE GlobalRegistrator.unregister (only when a page is open; guard errors). registerSimulatedPage puts the copy back right after register(), BEFORE React loads the component or the page's module scripts run (openComponent and openPage both go through it; check that is true and keep it so). The scenario Before hook clears the copy once per scenario (an After hook closing the page must not leak into the next scenario: the Before clear covers that).
- server/src/jobs/checkMenu.ts: the meanings of the three entries "I open the component in {string}", "I open the component {string} in {string}" and "I open the page {string}" each gain one sentence, e.g. "Saved browser data from an earlier open in the same scenario is kept, so opening again works like refreshing the page; each scenario starts with none." The phrases themselves are NOT changed (append-only menu).

Acceptance Criteria (M63zzzzzzh-AC1):
- New test file server/src/jobs/checkMenuStorage.test.ts running the REAL step file with cucumber in a temp project, in the same way the existing server/src/jobs/checkMenuInteraction.test.ts (and checkMenuPage.test.ts for "I open the page") do it. A tiny React component saves its list to localStorage on add and restores it on start. Feature with scenario 1: open the component, type "Persistent item" into input[type=text], click "Add", open the component again, then the page contains "Persistent item" -> passes. Scenario 2 in the SAME run/feature file: open the same component, the page does not contain "Persistent item" (empty storage) -> passes. Use only existing menu phrases (read them from checkMenu.ts).
- The same keep-within-scenario holds through "I open the page {string}" (a test with a small html page whose module script reads/writes localStorage, reopened in one scenario; second scenario starts empty).
- A test (may be in the same file) asserting the three entries' meanings in checkMenu.ts contain the new sentence and the phrases are unchanged.
- Red first: show the reopen scenario failing on the current step file before the fix.
- All existing tests in the Tests line pass with no expect line changed.

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts (read in full)
- server/src/jobs/checkMenu.ts (the three entries)
- server/src/jobs/checkMenuInteraction.test.ts, server/src/jobs/checkMenuPage.test.ts (harness for running the real step file)

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuStorage.test.ts (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzh-rules.txt and follow every line.
- Do not touch server/src/jobs/jobs.ts (another task is changing it concurrently).

Tests:
cd server && bun test src/jobs/checkMenuStorage.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues

Previous Attempt (attempt 3, Mid / sonnet): FAIL by the verifier.
- What was done (still in the working tree, uncommitted; keep it unless it is wrong): ken-menu.steps.ts keepSavedData() in closeSimulatedPage before unregister, restoreSavedData() right after register() in registerSimulatedPage, savedData cleared in the Before hook; checkMenu.ts three meanings gain the sentence; new server/src/jobs/checkMenuStorage.test.ts (4 tests, all pass; red log .harness/evidence/M63zzzzzzh-T1-red.log).
- Why it failed: the "second scenario starts with empty storage" checks are vacuous. The component tests use `Then the element "ul" has the text ""`, and that step asserts held.includes(text), so "" always matches; a leak of saved data between scenarios would still pass. The page test's second-scenario check must also be shown able to fail.
- What is required now: every empty-start assertion must be able to fail. E.g. have the component/page render a visible count or marker that differs when storage is non-empty (such as "Saved items: 0" vs "Saved items: 1", or "First visit" vs "Seen before") and assert it with an existing positive step ("the page contains the text ..."). PROVE non-vacuity: temporarily remove the Before-hook clear in ken-menu.steps.ts, run checkMenuStorage.test.ts and show the empty-start tests FAIL (save that output to .harness/evidence/M63zzzzzzh-T1-leak-check.log), then put the clear back and show all pass. Use only existing menu phrases. Escalated: tier (attempt 4, Top).
