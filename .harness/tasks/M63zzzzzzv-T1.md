TASK  M63zzzzzzv T1 — pop-up check steps on the TypeScript menu
Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new behaviour in the simulated-page step file plus runner-driven tests.

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzv-rules.txt first.

Goal:
The TypeScript check menu can check a browser pop-up. Append two Then entries to TYPESCRIPT_MENU and implement them in the menu step file, with tests that run the step file through the check runner.

Relevant Requirements:
FR258 (1), (3); AC257. Full text: .harness/requirements.md lines 5639-5669 and 7675-7681. Milestone: .harness/milestones.md section "## M63zzzzzzv".

Acceptance Criteria:
- AC1: TYPESCRIPT_MENU (server/src/jobs/checkMenu.ts lines 28-295) ENDS with, in this order:
  { keyword: "Then", phrase: "an alert popped up with the text {string}", blanks: ["text"], meaning: says it checks a browser pop-up (window.alert, confirm or prompt) showed this text (spaces collapsed), not an element on the page; example e.g. 'an alert popped up with the text "Hello World"' }
  { keyword: "Then", phrase: "no alert popped up", blanks: [], meaning: says no browser pop-up (window.alert, confirm or prompt) was shown, not about an element on the page; example 'no alert popped up' }
  Every earlier entry unchanged, same order. The menu step file defines both steps exactly once. If checkMenu.ts has a check that every menu phrase has a step definition (or menuStepFileContent derives from the file), keep it consistent.
- AC2: In server/check-menu/typescript/ken-menu.steps.ts: when registerSimulatedPage (line ~512) registers the page (used by openComponent / openPage), replace window.alert, window.confirm and window.prompt (on the registered window / globalThis) with recorders that push each message (String(message ?? "")) in order to a module-level list; confirm returns true, prompt returns its default value argument or "". The list is cleared in the existing Before hook (line ~38) for each scenario. Note FR245: closing and reopening the page within one scenario should keep the record (do not clear it in registerSimulatedPage). Step `an alert popped up with the text {string}`: passes when one recorded message equals the text with whitespace collapsed (/\s+/g -> " ") and trimmed on both sides; otherwise assert.fail with a message listing the recorded messages (JSON, e.g. `...: the alerts shown were ["Hello World"]`) or, when none, saying no alert was shown (contains the words "no alert was shown"). Step `no alert popped up`: passes only when the list is empty; otherwise fails listing the recorded messages. Follow the existing Then style (stepText prefix, assert). These steps must not require a page to be opened first beyond what is natural (if nothing was opened, the record is empty: no-alert passes, text step fails "no alert was shown").
- Tests: new file server/src/jobs/checkMenuAlert.test.ts modelled on server/src/jobs/checkMenuStorage.test.ts (same project setup via createProject + menuStepFileContent/MENU_STEP_FILE and the same runner it uses, 180_000 ms timeouts). Cases: (a) a component (e.g. src/Screen.tsx) with an input and a `button[type=submit]` in a form whose submit calls window.alert(value): after `I type "Hello World" into ...` and `I click ...`, `an alert popped up with the text "Hello World"` passes; (b) same flow, `an alert popped up with the text "Goodbye"` fails and the failure output contains "Hello World"; (c) same flow, `no alert popped up` fails; (d) a silent component passes `no alert popped up` and fails the text step with output containing "no alert was shown"; (e) confirm and prompt messages are recorded too (a component calling window.confirm("Sure?") and window.prompt("Name?", "Ada") on click; the text step passes for "Sure?" and "Name?"); (f) record does not carry over: one feature with scenario 1 producing an alert and scenario 2 (silent) checking `no alert popped up` — scenario 2 passes; (g) TYPESCRIPT_MENU's last two entries are exactly the phrases/blanks above and the step file text contains each phrase's Then definition exactly once; (h) usesInteractionSteps / the scenario review browser-objection set-aside still treats a check of open / type / click plus `Then an alert popped up with the text "Hello World"` as browser-free: find the set-aside logic (server/src/jobs/interactionDeps.ts and its use in server/src/jobs/jobs.ts ~6607; see the existing tests server/src/jobs/interactionDeps.test.ts and server/src/http/scenarioReviewUnanswerableObjection.test.ts for how it is exercised) and assert on the exported function(s) it uses with such a feature text, without changing those functions unless the assertion fails (if it fails, report it and do not change existing behaviour of other steps).
  Combine cases in feature files as you see fit for run time, but each behaviour above must have an assertion.

Relevant Files:
- server/src/jobs/checkMenu.ts
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenuStorage.test.ts (pattern), server/src/jobs/checkMenuInteraction.test.ts (pattern for type/click)
- server/src/jobs/checkMenu.test.ts, server/src/jobs/checkMenuPlainPageMenu.test.ts (existing menu tests; must keep passing unchanged)
- server/src/jobs/interactionDeps.ts, server/src/jobs/jobs.ts (read only)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (append the two entries only)
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenuAlert.test.ts (new)
- any generated copy of the step file that the repo keeps in sync with ken-menu.steps.ts, only if an existing test requires it (report it)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests. No existing phrase, meaning or step definition changes.

Tests:
cd server && bun test src/jobs/checkMenuAlert.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenuStorage.test.ts
cd server && bun test src/http/jobsCheckMenu.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/jobs/interactionDeps.test.ts src/jobs/interactionDepsPlainPage.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result
- Unresolved issues
