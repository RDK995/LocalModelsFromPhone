TASK M63zzv-T2 — Python menu proposal check (keyed form, blank rules) and the two missing fail-before cases

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — proposal-check change plus tests; clear oracle.

Common rules: read .harness/tasks/M63zzv-common.txt first and obey it.

Context from T1 (committed 553a07b1): server/src/jobs/checkMenu.ts now has PYTHON_MENU (22 entries), Python blank types pypath, pytext, pyvalue, pypackage, pycommand, pyfunction (rules in checkBlank: PEP 508 name; command exactly the project's unit/typecheck/lint command, never the scenarios command/behave, no `bun run`; Python identifier; no double quote), menuStepFilePath(language), PYTHON_MENU_STEP_FILE. Fixed step file server/check-menu/python/ken_menu_steps.py; tests in server/src/jobs/checkMenuPython.test.ts.

Goal (part A, M63zzv-AC2):
checkMenuProposal (checkMenu.ts) with opts.menu = PYTHON_MENU and the Python project's commands (PYTHON_COMMANDS in server/src/jobs/createProject.ts) accepts valid keyed picks and refuses, each with a reason naming the scenario, the step and (for blank failures) the blank value:
 - a new_step; - an off-menu phrase; - a menu phrase under the wrong keyword group (e.g. a Then phrase in when); - a bad package name (not a PEP 508 name, e.g. "bad name!"); - a command that is not the project's unit, typecheck or lint command (e.g. "uv run python x.py", "bun run build"); - `uv run behave` (and the project's scenarios command); - a value holding a double quote.
Python library steps are keyed (behave matches by keyword, M51e): if checkMenuProposal is given Python library phrases, a library phrase used under a keyword it is not defined under must be refused, using the existing keyed-library form (LibraryEntry / keyedLibrary as used by checkProposal in server/src/jobs/scenarios.ts ~line 365 and by jobs.ts ~3925). Add an optional `keyedLibrary` to checkMenuProposal's opts (passed through to checkProposal) and, for offeredPhrases, compare against the patterns. Keep the TypeScript behaviour and signature compatible (all existing callers and tests unchanged).
New tests in server/src/jobs/checkMenuPythonProposal.test.ts.

Goal (part B, completes M63zzv-AC1 gaps found at T1 verification):
In server/src/jobs/checkMenuPython.test.ts (new in this milestone, so you may extend it):
 - add a fail-before case run through runRedGate (the `gate()` helper) for `the TOML file "{path}" has "{key}" set to "{value}"` and for `the package "{name}" is installed` (e.g. a package not in the environment fails by assertion at that Then; then passes after it is there / with an installed package), so EVERY Then in PYTHON_MENU has a fail-by-assertion-before case through runRedGate and a pass-after case;
 - add a test that iterates PYTHON_MENU's Then entries and asserts each one has a fail-before case in the file (or restructure so coverage is per-entry by construction);
 - make the command-steps test deterministic: the verifier observed its after-run "scenarios passed" count depends on project state (a fresh createProject probe gave 0 passed / 3 failed while the test expected its own counts). Make the test set up exactly the files it relies on, and assert on the specific scenario outcomes rather than on totals that depend on other files.

Acceptance Criteria:
- Part A: each listed refusal has its own test asserting ok:false and a reason containing the scenario name, the step text, and (for blank rules) the offending value; a valid Python proposal using several menu entries (Given/When/Then, with blanks) is accepted with ok:true.
- Part B: as above; whole file passes.
- No existing test file's expect lines change (checkMenuPython.test.ts is new in this milestone and may change freely).

Relevant Files:
- server/src/jobs/checkMenu.ts, server/src/jobs/scenarios.ts (checkProposal, LibraryEntry, patternRegex), server/src/jobs/checkMenuProposal.test.ts (TS counterpart, patterns), server/src/jobs/checkMenuPython.test.ts, server/src/jobs/createProject.ts

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuPython.test.ts
- server/src/jobs/checkMenuPythonProposal.test.ts (new)
- server/check-menu/python/ken_menu_steps.py (only if a fail-before case reveals a real step bug)

Constraints:
- Follow existing patterns; do not weaken tests; do not change unrelated behaviour; no new dependency.

Tests:
cd server && bun test src/jobs/checkMenuPython.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result
- Unresolved issues
