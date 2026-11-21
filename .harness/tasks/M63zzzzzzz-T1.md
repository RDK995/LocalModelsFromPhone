TASK  M63zzzzzzz-T1  (tier: Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION — change to the shared check-menu step file's page open/interaction under React's act, with a new fixture test; existing plain-page behaviour must stay)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzz-rules.txt first; every line applies.

Goal:
In server/check-menu/typescript/ken-menu.steps.ts, a page opened with `I open the page` in a project that has React runs under React's act, and the page steps read the live page, so typing and clicking in a React page are seen by `the page contains the text`.

Relevant Requirements:
FR262 (1), (2) and the page-fixture part of (5) in .harness/requirements.md (lines 5777-5816); AC261 (line 7849). Background: .harness/evidence/e2e/2026-11-20T23-55-15-068Z-2ievnf/diagnosis.md.

Acceptance Criteria:
- M63zzzzzzz-AC1: openPage (ken-menu.steps.ts ~674-725), when the project has react (try `loadAsProjectFile("react")` after registerSimulatedPage, exactly as openComponent ~618-669 does; take act as `react.act ?? (react.default).act`), sets `IS_REACT_ACT_ENVIRONMENT = true`, sets the simulated page's act (`registeredPage.value.act`) to React's act, and runs the module-script imports AND the DOMContentLoaded / load dispatch inside `await act(async () => { ... })`. When react cannot be loaded (or has no usable act), the pass-through act and today's behaviour stay exactly as now (no error recorded for missing react — a plain page never needed it). Keep every existing error message and the outside-folder / not-found script checks unchanged (an early `return` inside the act callback must still leave `page` set to that error).
- M63zzzzzzz-AC2: interact (~728-746) waits one macrotask (`await new Promise((r) => setTimeout(r, 0))`) after `await sim.act(...)` before recording `page = { value: document.body.innerHTML }`; and pageNow (~249-255) returns the open simulated page's `document.body.innerHTML` (via windowNow()) when a simulated page is open (`sim !== undefined`) and the recorded page is not an error, else the recorded value as today (an error stays an error; same assert messages).
- M63zzzzzzz-AC4 (page part): NEW test file server/src/jobs/checkMenuReactPage.test.ts, built like server/src/jobs/checkMenuPlainPage.test.ts (createProject, menuStepFileContent, symlinked happy-dom), plus the project's React: symlink react and react-dom from server/node_modules the way an existing `I open the component` test does (e.g. server/src/jobs/checkMenuInteraction.test.ts — read it for how it symlinks React and how it runs a feature and reads the result). Fixture: src/index.html with `<div id="root"></div>` and `<script type="module" src="./main.tsx">`, and src/main.tsx rendering with createRoot a controlled `<input>` (useState), a button with text "Add" that appends the value to a list, and a `<ul>` of items each with a "Delete" button. Tests:
  (a) scenario `I open the page "src/index.html"` → `I type "Buy milk" into "input"` → `I click the button with the text "Add"` → `the page contains the text "Buy milk"` → `the page has an element "button" with the text "Delete"` passes;
  (b) a no-React plain page (a plain .ts module that sets text on a click, as in checkMenuPlainPage.test.ts) still passes with type/click/contains steps in a project with NO react symlinked;
  RED: before changing ken-menu.steps.ts, run test (a) and record that it FAILS (quote the failure line in your return) — this is the "fails on the step file at Baseline" proof.

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenuPlainPage.test.ts, server/src/jobs/checkMenuPlainPageMenu.test.ts, server/src/jobs/checkMenuInteraction.test.ts (read only; patterns; do NOT edit)
- server/src/jobs/checkMenu.ts (read only; menuStepFileContent)

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenuReactPage.test.ts (new)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. If an existing test (e.g. one that compares the step file to a stored copy or hash) fails because the step file changed, STOP and return BLOCKED naming file:line — do not edit it.
- Other workers are concurrently editing server/src/jobs/taskQuestionOptions.ts, server/src/jobs/meansStop.ts, server/src/jobs/jobs.ts and adding new test files; do not touch those.

Tests:
cd server && bun test ./src/jobs/checkMenuReactPage.test.ts
cd server && bun test ./src/jobs/checkMenuPlainPage.test.ts ./src/jobs/checkMenuPlainPageMenu.test.ts ./src/jobs/checkMenuStorage.test.ts ./src/jobs/checkMenuImpossibleOrder.test.ts ./src/jobs/interactionDepsPlainPage.test.ts ./src/jobs/checkMenuInteraction.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts), including the RED run of (a)
- Test result
- Unresolved issues
