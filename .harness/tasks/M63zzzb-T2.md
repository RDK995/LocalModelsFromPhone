TASK  M63zzzb-T2   Tier: Mid (sonnet)  routing: reason_code ORDINARY_IMPLEMENTATION, detail "new simulated-page step definitions (module script loading in happy-dom) with a temp-project test oracle"

Goal:
In server/check-menu/typescript/ken-menu.steps.ts add the step definitions When "I open the page {string}" and Then "the element {string} has the text {string}", and make usesInteractionSteps (server/src/jobs/interactionDeps.ts) count "I open the page".

Relevant Requirements:
FR172 (1), (3) step definitions; AC171 (a) usesInteractionSteps half, (b). Read FR172 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR172\]') and AC171 (grep -n 'AC171\*\*').

Acceptance Criteria:
- When("I open the page {string}") (path): closes any open simulated page; registers the project's happy-dom exactly the way the existing "I open the component" step does (same helper, same plain errors when happy-dom is missing); refuses a missing file or a directory with a plain reason; puts the HTML file's head and body into the simulated document WITHOUT running its scripts; then imports, in document order, each <script type="module" src="..."> (src starting with "/" resolves from the project folder, otherwise from the HTML file's folder; a src resolving outside the project, or a missing file, is a plain error naming it), each with a fresh query string so the script runs again in every scenario; then dispatches DOMContentLoaded on document and load on window; records the page markup so the existing page/element checks work. Inline and non-module scripts are not run. After it, the existing "I type ...", "I click ...", "I click the button with the text ...", "the field {string} has the value {string}" and element checks work on it exactly as after "I open the component".
- Then("the element {string} has the text {string}") (selector, text): on the opened simulated page, the first element matching the selector has the given text inside it (whitespace collapsed); nothing opened, an unparsable selector, or no match is a plain failure.
- usesInteractionSteps is true for a feature containing `When I open the page "src/index.html"`.
- New test server/src/jobs/checkMenuPlainPage.test.ts, modelled on server/src/jobs/checkMenuInteraction.test.ts (temporary project created the same way, with happy-dom installed the same way that test installs/links it; downloads from the normal registry are allowed if not cached): src/index.html with an input, a submit button in a form, a <p id="result">, and <script type="module" src="./main.ts">; src/main.ts adds a submit handler that copies the input value into #result and clears the input. A scenario: When I open the page "src/index.html", When I type "Ada" into "input" (use the exact existing type phrase from TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts), When I click ... submit, Then the element "#result" has the text "Ada", Then the field "input" has the value "" — passes. Separate scenarios fail with plain reasons for: a missing page, a page whose module script is missing, and the element step with nothing opened. A second scenario in the same run opening the page again shows the script ran again (e.g. a counter or fresh handler result). Note: the menu's field-value step will accept "" once a concurrent task lands; the step DEFINITION here must accept an empty string (cucumber {string} matches "").
- A test (in the new file or server/src/jobs/interactionDepsPlainPage.test.ts) that usesInteractionSteps is true for the line above.

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts (openComponent / "I open the component" definitions and helpers, page/element checks ~lines 171-306)
- server/src/jobs/interactionDeps.ts (INTERACTION_STEP, usesInteractionSteps)
- server/src/jobs/checkMenuInteraction.test.ts (pattern; do not edit)
- server/src/jobs/checkMenu.ts (read only: menu phrases)

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/interactionDeps.ts
- server/src/jobs/checkMenuPlainPage.test.ts (new)
- server/src/jobs/interactionDepsPlainPage.test.ts (new, optional)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; existing step definitions keep their phrases and behaviour.
- Do NOT edit server/src/jobs/checkMenu.ts, jobs.ts or featurePlan.ts — another worker is editing them concurrently in this same working tree. Do not touch files outside the allowed list; never git stash/reset/checkout/restore/clean; do not commit.
- Do not weaken tests; no existing test file's expect lines may change. If an existing assertion contradicts this change, stop and report BLOCKED naming file:line.
- Never touch 127.0.0.1:7789 except GET; do not start the e2e driver.
- Red, green, refactor.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuInteraction.test.ts src/http/jobsInteractionDeps.test.ts && bun run typecheck
(add src/jobs/interactionDepsPlainPage.test.ts to the bun test list if you created it; run once in the foreground)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
