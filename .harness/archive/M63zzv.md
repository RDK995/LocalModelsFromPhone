## M63zzv — Python projects get their own fixed check menu for behave with the same rules, so a Python job's checks are picked and filled in too and no Python check code is written by the model

Status: DONE

### Outcome

FR167 (AC166). Owner's answer 2026-11-08, via question in chat (when to build a Python menu; default "Later"): "Now, alongside". App code, server jobs module C16. Recon (planning): the Python check runner is behave (kit `uv run behave`, behave==1.3.3 in kits/python/pyproject.toml; red gate adapter server/src/jobs/redGatePython.ts; PYTHON_COMMANDS in server/src/jobs/createProject.ts); pyright strict and ruff (E, F, I, B, UP) cover `features/`; behave matches steps by keyword, so proposals for Python use the keyed library form (`readStepLibraryEntries`, `keyedLibrary` in proposeScenarios ~line 3698, M51e). Scope (FR167): a Python catalogue in checkMenu.ts and a fixed file copied as features/steps/ken_menu_steps.py (stdlib and behave only; quoted named fields; Given pyproject.toml; Whens read pyproject, look at files, run project command, call function with a value or none; Thens file exists / does not exist / contains / does not contain, pyproject lists package, package installed, command succeeded / failed / output contains, JSON key / value, TOML key / value, result is / contains, call failed); Python blank rules (PEP 508 name, project's own uv commands only, never behave, no double quote in a value); Python projects become menu-language projects on every M63zzq-M63zzr path; check_menu_not_available stays only for a language with no menu. Signals: none at the split threshold (one subsystem; about 4-5 production files: the Python step file, checkMenu.ts, scenarios.ts or the menu proposal check for the keyed form, jobs.ts language gate, featurePlan.ts keyed form if needed; 4 worker tasks; one outcome).

Owns: FR167. Traces to: FR167, AC166, FR163, FR164, FR66, FR150.

### Architecture

C16

### As-Built

- .harness/as-built/M63zzv.md — RECORDED; 11 of 17 files attributed; C16, NEW-check-menu, C9 observed; 3 edges; 3 claim mismatches (NEW-check-menu observed but not claimed; C9 test file uncommitted, header M63zx, observed but not claimed; C16 responsibility text does not name the check menu).

### Acceptance Criteria

- [x] **M63zzv-AC1**: Over a project made from the Python kit (createProject, `uv sync`), each Python menu Then fails by assertion at the Then before what it checks is there and passes after, run through runRedGate; each When records rather than raises; features/steps/ken_menu_steps.py passes the kit's `uv run pyright` and `uv run ruff check`; each catalogue entry is defined once under its own keyword and every definition is in the catalogue; no example matches another entry (AC166 (a), FR167 (1), (2), (5)).
- [x] **M63zzv-AC2**: The Python menu proposal check accepts valid keyed picks and refuses a new_step, an off-menu phrase, a phrase under the wrong keyword, a bad package name, a command that is not the project's unit, typecheck or lint command, `uv run behave`, and a value holding a double quote, each with a reason naming scenario, step and blank (AC166 (b), FR167 (3)).
- [x] **M63zzv-AC3**: Through the job API with a scripted model and `checkMenu` on, a Python job's checks are picked from the Python menu, ken_menu_steps.py is written, no step_definitions or step_definition_review call is made, the red gate passes and the job goes on to planning; through the feature API a Python feature's plan checks allow only Python menu picks; no Python job records check_menu_not_available (AC166 (c), FR167 (4)).
- [x] **M63zzv-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck and the focused tests (the Python menu tests, redGatePython.test.ts, the Python jobs API tests, in foreground groups of about 8 files) pass with counts recorded (AC166 (d), FR167 (6)).

### Baseline

cc7860c1f2cd3c5ddb0eb1ef8407acd3169d1fc0 on m63zzv-python-check-menu

### Evidence

- T0 archive settled M63zzr, M63zzs - Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS - 8a086689 - .harness/evidence/M63zzv-T0-worker.log (check-state exit 0 before/after; 3790 -> 3676 lines, reconciled)
- T1 PYTHON_MENU (22 entries) + server/check-menu/python/ken_menu_steps.py + checkMenuPython.test.ts - Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS - 553a07b1 - .harness/evidence/M63zzv-T1-verifier.log (48 pass 0 fail; typecheck 0; pyright 0 errors, ruff clean in a kit copy)
- T2 checkMenuProposal keyedLibrary + Python blank refusals (checkMenuPythonProposal.test.ts) + every Then fail-before/pass-after via runRedGate - Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS - 2ae355ae - .harness/evidence/M63zzv-T2-verifier.log (96 pass 0 fail; typecheck 0)
- T3 Python jobs/features on the menu path (jobsPythonCheckMenu.test.ts, featuresPythonCheckMenu.test.ts) - Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS - a8f1362f - .harness/evidence/M63zzv-T3-verifier.log (35 pass 0 fail; typecheck 0)
- T4 keyedLibrary + Python command fallback at the four menu call sites (jobs.ts 3939, 4045; featurePlan.ts 211, 259) + job-API wrong-keyword refusal test - Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS - 605d4391 - .harness/evidence/M63zzv-T4-verifier.log (4 files 16 pass 0 fail; typecheck 0; no existing expect line changed)

### Validation

For the reviewer to run once (foreground, groups under 8 files):

- `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuPython.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/redGatePython.test.ts src/jobs/featurePlanMenu.test.ts`
- `cd server && bun test src/http/jobsPythonCheckMenu.test.ts src/http/featuresPythonCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts`
- `cd server && bun run typecheck`
- AC4 expect check: `git diff cc7860c1 HEAD -- 'server/**/*.test.ts' | grep -E '^-[^-].*expect' (only the standing-rule lines listed in Follow-ups may appear)`

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet, ORDINARY_IMPLEMENTATION), diff cc7860c1..da261772; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; log .harness/evidence/M63zzv-review.log (jobs group 83 pass 0 fail; http group 13 pass 0 fail; typecheck clean; expect-line check shows only the standing-rule lines).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from the owner's "Now, alongside". 4 criteria; signals none; one outcome. Starts after M63zzu is DONE (it needs M63zzq-M63zzr's menu paths; it does not depend on M63zzs-M63zzu's page steps).
- No page or browser steps for Python (no Python front ends here).
- BLOCKED 2026-11-08 at the implementation phase, before any task was routed (orchestrator; no code changed). Human Escalation Contract:
  Problem: FR167 cannot be built without changing existing expect lines, and FR167 (6) / M63zzv-AC4 say any existing expect line changing is a stop for the owner. Two existing tests assert the very behaviour FR167 removes (Python has no menu):
    (1) server/src/jobs/checkMenu.test.ts:19-20 -- `expect(menuFor("python")).toBeUndefined();` and `expect(menuStepFileContent("python")).toBeUndefined();` (test "has the 14 first-menu entries first, in order, found by language").
    (2) server/src/http/jobsCheckMenuGate.test.ts:248-262 -- test "M63zzq-AC4 (unchanged): a Python job with checkMenu on records check_menu_not_available and takes today's path ..." asserts, for a Python-kit project with `checkMenu` on: exactly one check_menu_not_available event whose detail contains "python" (256-258), a proposal request without "The check menu" (260), no `not_checked` in the schema (261), and a new_step Then accepted (262). The file's header (line 3) itself says "a project with no menu (Python until M63zzv)".
  Requirement/milestone affected: FR167 (4), (6); AC166 (c), (d); M63zzv-AC3 ("no Python job records check_menu_not_available", Python checks picked from the menu, no step_definitions call) and M63zzv-AC4 ("no changed or removed expect line").
  Attempts made:
    1. Read FR167 (requirements.md 2512-2540), AC166 (3869-3876) and the M63zzv entry; grepped every *.test.ts under server/src for menuFor("python"), menuStepFileContent("python") and check_menu_not_available -- exactly the two sites above.
    2. Checked whether anything in the repository lets both hold. Test (2) uses createProject(..., language: "python") with serverWith("menu", true): exactly the case FR167 (4) and AC3 cover (a Python-kit project, checkMenu on), so no project setting, switch or language value separates them; a second switch for Python would break FR167 (4) "a job in a Python project is a menu job on every FR163-FR164 path". Test (1) could be dodged by leaving menuFor TypeScript-only and adding a new lookup, but that keeps a function documented as "the menu for a project language" lying, and test (2) cannot be dodged at all. AC3's assertions and test (2)'s lines 256-262 cannot both pass on one code commit.
  Remaining issue: building FR167 needs the owner's OK to change the expect lines named above; nothing else is in the way (size 4 criteria, shape OK through the job API, no split signals).
  Recommended decision: allow exactly these expect lines to change, as superseded by FR167 -- checkMenu.test.ts:19-20 become the Python menu being found (menuFor("python") is the Python catalogue, menuStepFileContent("python") is the ken_menu_steps.py text), and the Python half of jobsCheckMenuGate.test.ts:248-262 becomes "a Python job with checkMenu on is a menu job and records no check_menu_not_available" (the TypeScript checkMenu-off half, 264-272, unchanged). Every other existing expect line stays as it is, and each changed line is listed in Evidence. Then rerun M63zzv as planned (baseline above; branch m63zzv-python-check-menu has only this record). Alternative: keep Python off the menu (FR167 not built now) and restart the fix loop on TypeScript only.
- State file size: milestones.md is ~3780 lines, far past the ~400-line archiving threshold; not archived in this blocked phase (no planning happened). Archive settled milestones at the next implementation phase that plans work.
- Owner's answer 2026-11-08, via question in chat: "Update both + standing rule (Recommended)". checkMenu.test.ts:19-20 (Python has no menu) and jobsCheckMenuGate.test.ts:248-262 (Python job records check_menu_not_available and takes today's path) are updated to the new behaviour FR167 brings; standing rule recorded in requirements Decisions 2026-11-08. Unblocked: status TODO, starts from Baseline.
- test updated under the owner's standing rule: server/src/jobs/checkMenu.test.ts:19 old `expect(menuFor("python")).toBeUndefined();` new `expect(menuFor("python")).toBe(PYTHON_MENU);` (T1).
- test updated under the owner's standing rule: server/src/jobs/checkMenu.test.ts:20 old `expect(menuStepFileContent("python")).toBeUndefined();` new `expect(menuStepFileContent("python")).toBe(readFileSync(join(import.meta.dir, "..", "..", "check-menu", "python", "ken_menu_steps.py"), "utf8"));` (T1).
- test updated under the owner's standing rule: server/src/http/jobsCheckMenuGate.test.ts:248-268 (T3), Python half only: `expect(events).toHaveLength(1);` and `expect(events[0].detail).toContain("python");` -> `expect(kinds(pyJob)).not.toContain("check_menu_not_available");`; `expect(userText(pyProposal)).not.toContain("The check menu");` -> `.toContain("The check menu")`; `expect(pyProposal.format.properties.not_checked).toBeUndefined();` -> `.toBeDefined()`; then[0] `{ new_step: 'the greeting shouts "HELLO, ANN!"' }` -> `pick('the file "{path}" exists', "src/shout.py")`; title renamed; TypeScript half unchanged.
- T2 verifier: the new_step refusal names scenario and "Then step" but no step text; accepted by the orchestrator (shared, unchanged FR163 refusal text; a new_step has no menu phrase).
- Handoff 2026-11-08 (orchestrator turn budget): remaining in this implementation phase is T4 (.harness/tasks/M63zzv-T4.md), then record the AC4 validation command and set REVIEW.
- T4 verifier: the language-aware command fallback in jobs.ts (3939, 4045) is checked by typecheck only, not at runtime; the worker's RED run was not re-run by the verifier.
- milestones.md still ~3690 lines, far past the ~400-line archiving threshold; a dedicated archive pass of settled milestones is due.
- M63zzm (DEFERRED) left unarchived: no recorded human decision closing it was found by T0.
- Review cycle 1 (sonnet): reviewer noted, not a finding, that the PYTHON_COMMANDS fallback in jobs.ts (used only when a project has no commands of its own) was not confirmed as test-covered.

