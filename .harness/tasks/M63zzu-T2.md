TASK M63zzu-T2 — browser-like menu steps in a simulated page (happy-dom)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new step code with real runtime risks (React 19 act environment, native value setter, submit-on-click, registrator teardown) but a clear test oracle (fixture scenarios pass/fail).

Goal:
Append FR166 (3)'s five interaction entries to the TypeScript check menu and implement them in the fixed step file, using happy-dom 20.12.0 with @happy-dom/global-registrator 20.12.0, the project's own react, react-dom/client and React's act. FR165's existing page Thens must read the simulated page's CURRENT markup after an open/type/click.

New menu entries (append to the END of TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts, after every existing entry, each existing entry unchanged; each with keyword, phrase, plain-words meaning, example, blanks):
- When `I open the component in {string}` — blanks ["path"]; default export mounted with createRoot inside act in a fresh simulated page.
- When `I open the component {string} in {string}` — blanks ["function", "path"] (component name is an identifier, reuse the "function" blank like the named-export render step does — check what the existing `I render the component {string} in {string}` entry uses and use the same) ; named export.
- When `I type {string} into {string}` — blanks ["text", "selector"]; sets the value with the element's NATIVE value setter (Object.getOwnPropertyDescriptor(HTMLInputElement.prototype / HTMLTextAreaElement.prototype, "value").set) and dispatches bubbling `input` and `change` events, inside act.
- When `I click {string}` — blanks ["selector"]; dispatches a click (element.click() or MouseEvent bubbling) inside act, so a submit button submits its form.
- When `I click the button with the text {string}` — blanks ["text"]; the first `button` or `input[type=submit]` whose text content or value contains it.
- Then `the field {string} has the value {string}` — blanks ["selector", "text"].
The "selector" blank type already exists in checkMenu.ts (task T1, done).

Behaviour rules (FR166 (3)):
- A When whose target is missing, whose selector does not parse (querySelector throws), whose file is missing, whose export is missing, whose react/react-dom/happy-dom cannot be loaded, or whose code throws, RECORDS the error in the world (never throws); a later Then fails by assertion naming that recorded error. A Then with nothing opened/rendered fails by assertion saying so. Follow exactly how the existing render/page steps record and report errors.
- After an open/type/click, the existing FR165 page Thens (`the page has an element {string}`, `... with the text {string}`, `... with the attribute {string} set to {string}`, `the page contains the text {string}`) read the simulated page's current markup (e.g. document.body.innerHTML at Then time, or the world's page markup refreshed after each interaction). Their phrases and their behaviour after `I render`/`I read the page` stay unchanged.
- Set `globalThis.IS_REACT_ACT_ENVIRONMENT = true` and wrap mount and every event in React's `act` (from the project's `react`); await async act.
- Load happy-dom's registrator, react, and react-dom/client with NON-LITERAL dynamic imports resolved from the project folder (same technique the render steps use for react-dom/server), so the fixed step file typechecks in a project with no happy-dom or React types installed (the red gate typechecks it; a job project may not have happy-dom yet when its checks are frozen).
- The simulated page is removed after each scenario: register in an After hook (unmount the root inside act, then GlobalRegistrator.unregister()), and make sure it does not leak window/document into other scenarios or steps. Register only when an open step runs.
- Every new step keeps M63zzq-AC1's checks: the fixed file passes the lint (lintThenAssertionsTs: Thens assert), typecheck with and without FR162's React settings, single definition per phrase, no clash between phrases. The existing tests in checkMenu.test.ts iterate the menu for these — they must pass with the new entries.

Dependency: add `happy-dom` and `@happy-dom/global-registrator` at exact version 20.12.0 to server/package.json devDependencies (cd server && bun add --dev --exact happy-dom@20.12.0 @happy-dom/global-registrator@20.12.0; network allowed if not cached), updating server/bun.lock. Fixture tests link/copy these plus react/react-dom 19.2.3 into the fixture project the same way server/src/jobs/checkMenuPage.test.ts does for react.

Tests (new file server/src/jobs/checkMenuInteraction.test.ts, FR163 (6) rules, fixture React project with a form: a header, a text input and a submit button; on submit (form onSubmit with preventDefault) it shows "Thanks, <typed text>"):
- `When I open the component in "src/App.tsx"`, `When I type "Ada" into "input[type=text]"`, `When I click the button with the text "Submit"` → `Then the page contains the text "Thanks, Ada"` and `Then the field "input[type=text]" has the value "Ada"` pass. Also `the page has an element "header"` passes after open.
- Named-export form `When I open the component "Form" in "src/Form.tsx"` and `When I click "button[type=submit]"` behave the same.
- Fails by assertion naming the recorded error: before the file exists; a selector that matches nothing; a selector that does not parse (e.g. "input[["); a button that does nothing (fixture variant whose button has no handler → "Thanks, Ada" Then fails by assertion).
- Show the registrator is unregistered after a scenario (e.g. a following scenario without open sees no leftover page / globalThis.document undefined after the run, as fits the test style).
Copy the run harness from server/src/jobs/checkMenuPage.test.ts (it runs cucumber directly over a fixture rather than runRedGate).

Relevant Requirements:
FR166 (1), (3), (4), (5), (6); AC165 (a), (c); FR165 (1); FR163 (1), (6). .harness/requirements.md lines 2475-2511 (FR166), 2445-2474 (FR165).

Acceptance Criteria (from M63zzu-AC1 and AC3):
- M63zzu-AC1 as stated in the fixture tests above.
- M63zzu-AC3 (step part): every new step keeps lint, typecheck (with and without React settings), single-definition and no-clash checks; every earlier menu phrase still defined unchanged.

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts (the fixed step file, 401 lines; read it in full)
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU)
- server/src/jobs/checkMenuPage.test.ts, server/src/jobs/checkMenu.test.ts (patterns; do not edit their assertions)
- server/package.json, server/bun.lock

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuInteraction.test.ts (new)
- server/package.json
- server/bun.lock
- new fixture files under a test fixtures folder if the existing tests keep fixtures on disk (follow checkMenuPage.test.ts; prefer building fixtures in a temp dir inside the test)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Only the two happy-dom packages are new dependencies. Do not weaken tests.
- Red -> Green -> Refactor.
- See the run rules in .harness/tasks/M63zzu-common.txt (binding).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuJsonFunction.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuProposal.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented everything; the uncommitted work IS still in the working tree (ken-menu.steps.ts, checkMenu.ts with six appended entries, checkMenuInteraction.test.ts with 9 tests, package.json/bun.lock with happy-dom 20.12.0). Packet Tests exit 0, 74 pass 0 fail, typecheck 0 (.harness/evidence/M63zzu-T2-verifier.log). The verifier FAILED it on test evidence, not on observed defects:
  (a) Nothing demonstrates the simulated page / registrator is removed after a scenario. The only related test ("leaves no simulated page behind after a scenario") passes because the step file's `page` variable is reset in Before, so it would pass even if the registrator leaked. Teardown was moved into the existing Before hook (close the previous scenario's page) plus AfterAll, because a per-scenario After hook made existing tests' exact step-count assertions fail (cucumber counts After hooks in "N steps (...)") — those assertions must not change.
  (b) The unparseable-selector test ("input[[") only asserts the selector text, which also appears in the step text, so it does not prove the parse error was recorded.
Escalated: tier (attempt 4, Top/opus)
What this attempt must do: keep the accepted implementation unless the code is wrong; add test evidence that (1) in a scenario following one that opened a page, `globalThis.document`/`window` are not the happy-dom globals (or GlobalRegistrator.isRegistered is false) by the time that scenario's steps run — e.g. a fixture-only step file inside the test's temporary project that records/asserts the globals, run in the same cucumber run — and (2) after the whole run nothing is left registered; and (3) make the unparseable-selector test assert text that only the recorded parse error contains (e.g. the happy-dom/DOMException message or the step file's own "does not parse" wording). If you judge Before-plus-AfterAll teardown does not satisfy "the simulated page is removed after each scenario" and a hook-free way exists (e.g. closing the page at the end of the last step that uses it is impossible to know; a cucumber AfterStep counts too), say so in Unresolved Issues rather than changing existing assertions.
