TASK  M51zc-T1 — a bare Python tool at the start of a task's unit test command runs as `uv run <same words>` when the project's own commands use `uv run`

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one argv-rewrite helper used by the task-check and fail-first runners, unit tests plus one API test through the scripted fake Ollama with a PATH lacking pytest".

Goal:
1. In server/src/jobs/taskChecks.ts add and export one helper (e.g. `unitTestArgv(command: string, commands: ProjectCommands): string[]`) that splits the planner's `unit_test_command` into words (same splitting as today) and, when ALL of these hold, returns `["uv", "run", ...words]`; otherwise returns the words unchanged:
   - the first word is a bare Python tool the allow-list offers: the first word of every entry of `LANGUAGE_TOOLS.python` (server/src/jobs/allowList.ts:43-56) that does not itself start with `uv` — i.e. pytest, pyright, mypy, behave, ruff. Derive this set from `LANGUAGE_TOOLS.python` rather than hard-coding a second list;
   - the project's own commands use `uv run`: at least one of `commands.unit`, `commands.lint`, `commands.typecheck`, `commands.scenarios` (string, non-empty) starts with the words `uv run`.
   A command already starting `uv run` is unchanged (its first word is `uv`). A TypeScript project's commands (bun ...) never start `uv run`, so its unit command is unchanged.
2. `planChecks` (taskChecks.ts:40-48) builds the `unit` argv with that helper instead of `words(task.unit_test_command)`. That makes `runTaskChecks` run, allow-list-check (checkCommandInWorktree on the argv actually run — `uv run pytest ...` is on the list) and record (`command: argv.join(" ")`, taskChecks.ts:179/196) the rewritten command; the worker's `check` action (workerActions.ts:182 uses planChecks) follows automatically.
3. `runFailFirst` (server/src/jobs/taskFailFirst.ts:74-100, line 86 splits `input.unitTestCommand`) uses the same helper, so the fail-first run and its recorded `command` are the rewritten one too.
4. Add a short comment at the helper: this is a runner fix, not a new allowance — the allow-list text (allowList.ts LANGUAGE_TOOLS, allowedUnitTestCommands) is unchanged; a plan may still name bare `pytest`, and it is now run the way the project runs its tools.

Background: run 6 job 05 (.harness/evidence/M51/run6-diagnosis/c-package-cap.md, option A, row at line ~177): the planner chose `pytest tests/test_greet.py`, which allowList.ts:50/62 and the plan prompt offer; the server spawned it bare (taskChecks.ts:142 Bun.spawn, no shell) and the server's PATH has no pytest, so every unit check exited 127 "Executable not found" although `uv run pytest tests/test_greet.py` passed. The Python kit's commands are in server/src/jobs/createProject.ts:23-30 (PYTHON_COMMANDS, all `uv run ...`). `runFinalChecks` uses the project's own `commands.unit` and needs no change.

Relevant Requirements:
Traces AC47, AC49, AC52; makes FR63/FR70 work as agreed (no requirement amended). Milestone M51zc in .harness/milestones.md.

Acceptance Criteria:
- M51zc-AC1: Through the server API with a scripted fake Ollama, a Python job whose plan's task has the unit test command `pytest tests/test_greet.py` (run 6 job 05 form) runs its unit check as `uv run pytest tests/test_greet.py`, with a PATH that has no `pytest` on it (as the server's, per the diagnosis's reproduction); the check passes on code that passes its tests instead of exiting 127, and the task's check record names the command actually run.
- M51zc-AC2: In tests, each bare Python tool the allow-list offers for a unit command is run as `uv run <same words>` for a Python project whose own commands use `uv run`; a command that already starts with `uv run` is run unchanged, a TypeScript project's unit command is run unchanged, and the allow-list (what a plan may name) is unchanged.
- M51zc-AC3: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/jobs/taskChecks.ts (planChecks 40-48, runTaskChecks 172-200, run 139-169)
- server/src/jobs/taskFailFirst.ts (runFailFirst 74-100)
- server/src/jobs/allowList.ts (LANGUAGE_TOOLS 24-57, allowedUnitTestCommands 60-64, checkCommand 113) — read only
- server/src/jobs/workerActions.ts:170-190 (check action via planChecks) — read only
- server/src/jobs/createProject.ts:20-31 (Python kit commands) — read only
- server/src/jobs/taskChecks.test.ts (existing unit tests of planChecks/runTaskChecks; add AC2 tests here)
- server/src/jobs/allowList.test.ts (existing allow-list tests; AC2's "allow-list unchanged" assertion may go here or in taskChecks.test.ts)
- API test patterns with an inline scripted fakeOllama driving a Python job: server/src/http/jobsPackages.test.ts (pyPlan at ~l.138 runs task checks for a Python project), server/src/http/jobsRedGatePython.test.ts, server/src/http/jobsPlanAllowList.test.ts. Find how those tests create the Python project and whether its task checks actually spawn `uv`.

Files Allowed To Change:
- server/src/jobs/taskChecks.ts
- server/src/jobs/taskFailFirst.ts
- server/src/jobs/taskChecks.test.ts
- server/src/jobs/allowList.test.ts (additions only)
- server/src/jobs/taskFailFirst.test.ts (additions only, if it exists)
- one new API test file: server/src/http/jobsUnitCommandUvRun.test.ts

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken, delete or loosen any existing test or assertion. If an existing test asserted the bare argv for a Python project whose commands use `uv run`, STOP and report it rather than changing it.
- Do not change allowList.ts, the plan prompt (jobs.ts), taskPlan.ts, retry caps, or runFinalChecks.
- No Mac model, no server restart, no live run, nothing outside the repository and temp dirs.
- Red -> Green -> Refactor: write the failing tests first and see them fail.
- Tests, named with their AC ids:
  (AC2, taskChecks.test.ts) for a Python project with the kit's `uv run` commands: `pytest tests/test_greet.py`, `pyright`, `mypy src`, `behave`, `ruff check src`, `ruff format` each become `uv run <same words>` via planChecks' unit argv (iterate over the bare tools derived from LANGUAGE_TOOLS.python so a tool added later is covered); `uv run pytest tests/x.py` is unchanged; a TypeScript project's `bun test src/x.test.ts` is unchanged; a Python-tool command for a project whose commands do not use `uv run` is unchanged; and `allowedUnitTestCommands(<python kit commands>, "python")` still equals the same list as before (`["uv run pytest", "pytest"]`), with `checkCommand(["pytest","tests/test_greet.py"], ...)` still ok. Also a runFailFirst test (or runTaskChecks test) showing the recorded `command` is the rewritten one, if feasible without heavy setup.
  (AC1, new server/src/http/jobsUnitCommandUvRun.test.ts) through createServer with a scripted fake Ollama, a Python job whose plan's task has `unit_test_command: "pytest tests/test_greet.py"` reaches its task checks with the server process's PATH set (for the duration of the test, restored after) to the current PATH with every directory that contains a `pytest` executable removed (assert `Bun.which("pytest", { PATH })` is null for it), while `uv` stays reachable; the task's code passes its tests; assert the job's check record for the task has `check: "unit"`, `command: "uv run pytest tests/test_greet.py"`, `exit_status: 0` (not 127). Prefer a real `uv run pytest` in a real Python kit project as the other Python API tests create it, if that works offline on this machine. If real uv cannot run offline in a test, use a stub `uv` executable in a temp bin dir on that PATH which runs the real tests (e.g. python3 -m pytest via the project's venv) or otherwise records argv and returns 0, and say exactly which you used and why under Unresolved issues. If `uv` is not installed at all, skip-guard the test the way other tests in the repo guard tool availability and report it.
- `bun test` (full) takes about 16 minutes. Run the focused tests repeatedly; run the full suite once at the end.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskChecks.test.ts src/jobs/allowList.test.ts src/http/jobsUnitCommandUvRun.test.ts && bun run typecheck && bun test

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
