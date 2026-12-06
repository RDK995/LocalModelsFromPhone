TASK  M63zzzzzzw T2 — console check step on the TypeScript menu
Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new step behaviour in the simulated-page step file, check-runner test oracle clear (same shape as M63zzzzzzv's pop-up steps).

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzw-rules.txt first.

Goal:
The TypeScript check menu gains `Then the console logged {string}`, implemented in the menu step file, with tests that run the step file through the check runner, and a check of open / type / click plus this step is set aside as browser-free at scenario review like the pop-up steps.

Relevant Requirements:
FR259 (2) and (4); AC258. Full text: .harness/requirements.md lines 5670-5712 (part (2) is at lines ~5697-5705). Milestone: .harness/milestones.md section "## M63zzzzzzw" (criterion M63zzzzzzw-AC4).
Prior art to copy: M63zzzzzzv added the pop-up steps the same way — see `git show ccc610a5 --stat` and its diff (recordPopups() called from registerSimulatedPage, record cleared in Before; test server/src/jobs/checkMenuAlert.test.ts runs the step file through the check runner and checks the set-aside via usesInteractionSteps / isMenuInteractionScenario).

Acceptance Criteria:
- TYPESCRIPT_MENU (server/src/jobs/checkMenu.ts) gains one new entry placed immediately BEFORE `an alert popped up with the text {string}` (the two pop-up entries stay the last two; owner decision 2026-11-20 "Put it before the pop-ups (Recommended)"):
  { keyword: "Then", phrase: "the console logged {string}", blanks: ["text"], meaning: says it checks what the opened page's code wrote with console.log / info / warn / error (one logged message contains the text, spaces collapsed), not the output of a command; example e.g. 'the console logged "Test Value 123"' }
  Every other entry unchanged and in order. No existing test file is changed (checkMenuAlert.test.ts slice(-2) must keep passing as is). Do NOT touch checkMenuProposal or anything else in checkMenu.ts — another task edits checkMenuProposal next.
- server/check-menu/typescript/ken-menu.steps.ts defines the step exactly once. From the moment a page is opened (registerSimulatedPage, used by openComponent / openPage) until the scenario ends, calls to console.log, console.info, console.warn and console.error — on the global console and on the simulated window's console (if it is a different object) — are recorded in order, each as its arguments joined by single spaces (strings as they are, other values as text, e.g. String() or a JSON form for plain objects), and still passed on to the real console function. The record is cleared at the start of each scenario (Before) and the real console functions put back at the end of each scenario (After). Wrapping must be idempotent: opening a second page in the same scenario must not double-wrap or double-record.
- The step passes when one recorded message contains the text, comparing with whitespace collapsed (/\s+/g -> " ") and trimmed on both sides. Otherwise it fails with a message listing the recorded messages (JSON, e.g. `the console logged "X": the console messages were ["a","b"]`) or, when none, saying nothing was logged (e.g. `the console logged "X": nothing was logged to the console`).
- New test file server/src/jobs/checkMenuConsole.test.ts, driving the step file through the check runner as checkMenuAlert.test.ts does: (a) the console step is third from the end of TYPESCRIPT_MENU, directly before the two pop-up entries, and every other entry is unchanged (compare the prefix against the pop-up test's expectations, or snapshot the phrases before the new entry); the step file defines it once; (b) a component that console.log's the typed value on submit: open, type "Test Value 123", click the button with the text "Submit", `the console logged "Test Value 123"` passes; (c) same with another text fails and the failure output lists "Test Value 123"; (d) a component that logs nothing fails with "nothing was logged"; (e) the record does not carry over to the next scenario (scenario 1 logs, scenario 2 opens a silent component and its console step fails with nothing logged); (f) the real console still receives the call (e.g. the logged text appears in the runner's stdout/stderr, or an equivalent observable check); (g) a scenario of open / type / click plus the console step counts as browser-free at scenario review (usesInteractionSteps / isMenuInteractionScenario or whatever interactionDeps exposes, the same check checkMenuAlert.test.ts uses).
- If interactionDeps (server/src/jobs/interactionDeps.ts, INTERACTION_STEP) needs the new phrase to set the scenario aside, add it there; check how the pop-up phrases got covered first.

Relevant Files:
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU ends at ~line 309 with the two pop-up entries)
- server/check-menu/typescript/ken-menu.steps.ts (Before ~line 38, registerSimulatedPage ~512, pop-up recorder)
- server/src/jobs/interactionDeps.ts
- server/src/jobs/checkMenuAlert.test.ts (pattern to copy)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU append only)
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/interactionDeps.ts (only if needed)
- server/src/jobs/checkMenuConsole.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No existing test file edited.
- No existing menu phrase, meaning or step changes.

Tests:
- cd server && bun test src/jobs/checkMenuConsole.test.ts src/jobs/checkMenuAlert.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenuStorage.test.ts src/jobs/checkMenuInteraction.test.ts
- cd server && bun test src/jobs/interactionDeps.test.ts src/jobs/interactionDepsPlainPage.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/jobsCheckMenu.test.ts
- cd server && bun test src/jobs/planReplay.test.ts
- cd server && bun test src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Unresolved issues
