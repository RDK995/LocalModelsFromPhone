TASK M63zzv-T3 — Python jobs and features take the menu path (job API and feature API)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — wiring an existing menu path for a second language; oracle is the job/feature API tests.

Common rules: read .harness/tasks/M63zzv-common.txt first and obey it.

Context: T1 (committed 553a07b1) added PYTHON_MENU, Python blank types, menuStepFilePath(language) ("features/steps/ken-menu.steps.ts" for typescript, "features/steps/ken_menu_steps.py" for python), PYTHON_MENU_STEP_FILE, and server/check-menu/python/ken_menu_steps.py; menuFor("python") now returns PYTHON_MENU. ANOTHER WORKER IS EDITING server/src/jobs/checkMenu.ts AT THE SAME TIME (adding an optional `keyedLibrary` to checkMenuProposal's opts): DO NOT EDIT checkMenu.ts and do not depend on that new option; call checkMenuProposal with its current opts.

Goal:
FR167 (4): with `checkMenu` on, a job in a Python project is a menu job on every FR163-FR164 path — proposal from the menu, the fixed step file written as features/steps/ken_menu_steps.py, red-gate decisions by code, no step_definitions or step_definition_review model call, no step-file checks — and goes on to planning; a Python feature's plan checks allow only Python menu picks; check_menu_not_available is recorded only for a language with no menu.

Do:
- server/src/jobs/jobs.ts: writeAndProveMenuChecks (~line 2326) and any other use of MENU_STEP_FILE must use menuStepFilePath(language) (write path, check_menu_written detail, runRedGate stepFiles). Grep jobs.ts, featurePlan.ts and server/src/jobs/redGate*.ts for any TypeScript-only assumption on the menu path (e.g. `language === "typescript"` guards, MENU_STEP_FILE, the step-file checks skip for menu jobs, happy-dom interaction deps — those must stay TypeScript-only and never run for Python) and make the Python menu job follow the same path. Update the check_menu_not_available comment/detail (~3949) so it no longer says "Python until FR167"; the event is still recorded for a language with no menu.
- server/src/jobs/featurePlan.ts featureMenuOf (~line 80): already picks menuFor("python") for a Python feature; confirm the commands passed for a Python project are the project's own (PYTHON_COMMANDS via deps.projectCommands), not TYPESCRIPT_COMMANDS; fix if not.
- Note the red-gate Python adapter (server/src/jobs/redGatePython.ts) decides the menu red gate by code for Python as runRedGate does for TypeScript; if it needs a change to accept the menu step file, make it there.

Tests (new files; mirror server/src/http/jobsCheckMenuGate.test.ts and server/src/jobs/featurePlanMenu.test.ts patterns: real Python-kit project via createProject + `uv sync`, scripted model, real red gate):
- server/src/http/jobsPythonCheckMenu.test.ts: through the job API, a Python job with checkMenu on: proposal request contains "The check menu" with Python phrases and a not_checked schema; scripted reply picks Python menu entries (at least one Given, When, Then with blanks); events show check_menu_written naming features/steps/ken_menu_steps.py, the file in the worktree equals server/check-menu/python/ken_menu_steps.py; no model request for step_definitions or step_definition_review; red gate passes (menu checks decided by code); job reaches planning (the plan stage — use the same marker the TypeScript menu tests use); no check_menu_not_available event.
- a feature-API test (new file, e.g. server/src/jobs/featurePlanMenuPython.test.ts or server/src/http/featuresPythonCheckMenu.test.ts): a Python feature's plan checks call with checkMenu on offers only Python menu picks (schema enum = Python phrases) and refuses an off-menu / TypeScript-menu phrase.

Update under the owner's standing rule (ONLY these lines): server/src/http/jobsCheckMenuGate.test.ts test at ~line 248, "M63zzq-AC4 (unchanged): a Python job with checkMenu on records check_menu_not_available and takes today's path; ..." — the Python half (lines ~249-262) asserts the old behaviour FR167 replaces. Change it to the new behaviour: a Python job with checkMenu on is a menu job and records NO check_menu_not_available; its proposal request contains "The check menu"; not_checked is in the schema; the scripted Python reply must then be a menu pick (adjust pyReply to Python menu phrases). You may rename the test title to say it. The TypeScript checkMenu-off half (lines ~264-272) and every other expect line in that file stay exactly as they are. You may update the file's header comment (line 3, "Python until M63zzv"). In your Return, list each changed expect line as file:line, old text, new text.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featurePlan.ts
- server/src/jobs/redGatePython.ts, server/src/jobs/redGate.ts (only if needed)
- server/src/http/jobsPythonCheckMenu.test.ts (new)
- one new feature-API test file as above
- server/src/http/jobsCheckMenuGate.test.ts (only as stated above)

Constraints:
- Follow existing patterns; do not weaken tests; do not change TypeScript menu behaviour; no new dependency.

Tests:
cd server && bun test src/http/jobsPythonCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts <your new feature test file> src/jobs/featurePlanMenu.test.ts src/jobs/redGatePython.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result
- Changed existing expect lines (file:line, old, new)
- Unresolved issues
