TASK M63zzv-T1 — Python check-menu catalogue and fixed behave step file

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new behave step file plus catalogue and tests; clear oracle.

Common rules: read .harness/tasks/M63zzv-common.txt first and obey it.

Goal:
Add the Python check menu: a PYTHON_MENU catalogue in server/src/jobs/checkMenu.ts and a fixed behave step file at server/check-menu/python/ken_menu_steps.py (copied into a job's working copy as features/steps/ken_menu_steps.py), with menuFor("python") / menuStepFileContent("python") returning them, and tests proving each step over a project made from the Python kit.

Relevant Requirements:
- .harness/requirements.md FR167 (lines ~2512-2545) — read (1), (2), (5) in full. FR163 (1) rules apply in Python form.
- AC166 (a) (requirements.md ~3869).

Acceptance Criteria (M63zzv-AC1):
- Over a project made from the Python kit (createProject with language "python", then `uv sync`), each Python menu Then fails BY ASSERTION at the Then before what it checks is there, and passes after, run through runRedGate (server/src/jobs/redGate.ts; Python adapter redGatePython.ts); each When records rather than raises (a failing command / missing file / raising function is recorded and only a later Then fails); features/steps/ken_menu_steps.py passes the kit's `uv run pyright` and `uv run ruff check` in that project; each catalogue entry is defined exactly once under its own keyword (@given/@when/@then, never @step) and every definition in the file is in the catalogue; no entry's example matches another entry's phrase.
- menuFor("python") returns PYTHON_MENU; menuStepFileContent("python") returns the file text; menuFor of any other non-typescript language stays undefined. Add an exported per-language step-file path, e.g. `menuStepFilePath(language)` → "features/steps/ken-menu.steps.ts" for typescript and "features/steps/ken_menu_steps.py" for python (keep MENU_STEP_FILE exported and unchanged for TypeScript). Do not wire it into jobs.ts in this task (T3 does that) beyond what typecheck needs.

Catalogue (FR167 (2); phrases exactly, behave `parse` patterns with quoted named fields; blanks in order):
Given  the project folder has a pyproject.toml
When   I read the project's pyproject.toml
When   I look at the project files
When   I run the project command "{command}"                         blanks [pycommand]
When   I call the function "{name}" in "{path}" with "{value}"       blanks [pyfunction, path, pyvalue]   (module loaded from its file; a coroutine is awaited; the result or the exception is recorded)
When   I call the function "{name}" in "{path}" with no arguments    blanks [pyfunction, path]
Then   the file "{path}" exists / the file "{path}" does not exist
Then   the file "{path}" contains "{text}" / the file "{path}" does not contain "{text}"
Then   pyproject.toml lists the package "{name}"   (under project.dependencies or any dependency-groups list, compared by PEP 503-normalised name before any version specifier/extras/marker)
Then   the package "{name}" is installed   (importlib.metadata in the project's environment)
Then   the command succeeded / the command failed / the command output contains "{text}"
Then   the JSON file "{path}" has the key "{key}" / the JSON file "{path}" has "{key}" set to "{value}"
Then   the TOML file "{path}" has the key "{key}" / the TOML file "{path}" has "{key}" set to "{value}"   (tomllib)
Then   the result is "{value}" / the result contains "{text}" / the call failed with a message containing "{text}"
Blank types: introduce Python-specific MenuBlank values where the rule differs from TypeScript (suggested: "pypackage", "pycommand", "pyfunction", "pyvalue"; reuse "path", "text", "keypath" where suitable — key may be a dotted path like TS keypath). T2 writes the Python blank RULES in checkBlank; in this task add the type names and a minimal checkBlank case for each new type (T2 will refine; a permissive-but-typed placeholder is acceptable here only if T2's packet can tighten it — prefer implementing FR167 (3) rules now: PEP 508 name; command exactly one of the project's unit/typecheck/lint commands and never the scenarios command / behave, no `bun run`; Python identifier for function; any value/text may not contain a double quote). Existing TypeScript blank behaviour must not change.
Every entry has keyword, phrase, one plain-words meaning, an example (filled step text without keyword) and blanks — same MenuEntry shape as TYPESCRIPT_MENU.

Step-file rules (FR163 (1) in Python form): imports only the standard library and `behave`; paths relative to the working directory; no temp folder, no installs, no network; 120 s timeout per command (subprocess); When steps never raise; Then steps fail only through `assert` with a message naming the step and its values. Store state on `context`. Must be clean under pyright strict and ruff (E, F, I, B, UP) as configured in kits/python/pyproject.toml. Header comment: fixed file, append-only, do not edit.

Relevant Files:
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU, MenuBlank, menuFor, menuStepFileContent, MENU_STEP_SOURCES, checkBlank)
- server/check-menu/typescript/ken-menu.steps.ts (the TS counterpart, for the rules' shape)
- server/src/jobs/checkMenu.test.ts, checkMenuJsonFunction.test.ts, checkMenuInteraction.test.ts (how TS menu steps are tested over a kit project via runRedGate)
- server/src/jobs/redGatePython.ts, redGatePython.test.ts (how a Python-kit project is made and the red gate run for Python)
- server/src/jobs/createProject.ts (PYTHON_COMMANDS), kits/python/ (pyproject.toml, features/)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/check-menu/python/ken_menu_steps.py (new)
- server/src/jobs/checkMenuPython.test.ts (new; you may split into checkMenuPython*.test.ts files)
- server/src/jobs/checkMenu.test.ts — ONLY lines 19-20, updated under the owner's standing rule: `expect(menuFor("python")).toBeUndefined();` → `expect(menuFor("python")).toBe(PYTHON_MENU);` (or equivalent asserting the Python catalogue), and `expect(menuStepFileContent("python")).toBeUndefined();` → asserting it equals the text of server/check-menu/python/ken_menu_steps.py. You may adjust the import line. Nothing else in that file.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not weaken tests.
- No new npm dependency. Python file uses stdlib + behave only.
- The TypeScript menu, its file and its tests are untouched in behaviour.
- Report in Return the exact old and new text of checkMenu.test.ts:19-20.

Tests:
cd server && bun test src/jobs/checkMenuPython*.test.ts src/jobs/checkMenu.test.ts src/jobs/redGatePython.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result
- Unresolved issues
