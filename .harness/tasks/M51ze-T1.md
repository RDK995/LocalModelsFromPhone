TASK  M51ze-T1 — a plan whose task's unit test command names a test file that is neither in the worktree nor one of that task's files is sent back with a reason naming the task and the path; one planning-prompt sentence says so

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new validatePlan rule (command-word parsing for test file paths, existence check against the worktree) plus one prompt sentence and API/unit tests; may surface existing fixture plans that the new rule refuses".

Goal:
1. server/src/jobs/taskPlan.ts `validatePlan` (l.54-113): add a check, per task, after the existing unit-command allow-list check (l.98-102). From the task's `unit_test_command` (already split into `argv` words), find the test file words:
   - a word is a test file word when, after cutting anything from the first `::` onward, it ends in a source file extension (`.py`, `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`) and does not start with `-`;
   - the word that follows `-k` (a pytest name pattern) is never a test file word;
   - flags (`-v`, `-q`, `-x`, ...) and runner words (`uv`, `run`, `pytest`, `bun`, `test`, `python`, `-m`) are not test file words.
   For each test file word (file part only, e.g. `tests/test_greet.py` from `tests/test_greet.py::test_greet_no_name`): if it is NOT one of that task's `files` (compare after normalising a leading `./`) AND it does not exist in the worktree (`existsSync(resolve(opts.worktreePath, path))`, and only when `pathInsideWorktree` holds for it — a path outside the worktree is simply treated as not existing), push the reason:
   `Task ${n}'s unit_test_command "${argv.join(" ")}" runs the test file "${path}", which does not exist yet and is not one of task ${n}'s files. A task's unit test file must already exist or be one of that task's files.`
   A command that names no test file word is left to the existing rules (no new reason). Export a small helper (e.g. `unitTestFilesInCommand(argv: string[]): string[]`) so it can be unit tested. Keep every existing reason text and rule unchanged. The re-plan limit (FR68: one re-plan, then stuck) is in jobs.ts and must not change; the rejection flows through the existing re-plan path automatically because validatePlan returns `{ ok: false, reasons }`.
2. Planning prompt: in server/src/jobs/jobs.ts, the planning system text gets one added sentence saying that a task's unit test file must already exist or be one of that task's files. The unit-command sentence is built in `unitCommandRules` (jobs.ts ~l.1292-1301, `sentence: \` The unit test command must start with one of these allowed commands ...\``) and appended to the planning system message at ~l.1335 and to the re-split at ~l.1513. Add the new sentence as an exported constant (e.g. `UNIT_TEST_FILE_RULE` exported from taskPlan.ts, text such as `The unit test command's test file must already exist in the project or be one of that task's own files.`) and append it wherever `unitRules.sentence` is appended (both places), without changing any existing sentence.

Background: in run 7 job 04 the plan gave task 1 the unit test command `pytest tests/test_farewell.py`, but `tests/test_farewell.py` was task 2's file and task 1 might only edit `src/kit/farewell.py`; every unit check exited 4 "file not found" (18 of 18) and the task hit its 5-attempt cap. This milestone adds the plan check that would have sent that plan back.

Relevant Requirements:
FR68 (.harness/requirements.md l.620-636): planning call, "its unit test command", code rejects a bad plan and re-plans once before the job is stuck. Milestone M51ze in .harness/milestones.md.

Acceptance Criteria:
- M51ze-AC1: Through the server API with a scripted fake Ollama, a Python job whose first plan gives task 1 the unit test command `pytest tests/test_farewell.py` while `tests/test_farewell.py` is not in the worktree and is listed only in task 2's files (run 7 job 04 form) has that plan sent back with a reason naming task 1 and `tests/test_farewell.py`; the re-plan request the fake Ollama receives carries the reason, and a corrected re-plan is accepted and the job goes on to its tasks.
- M51ze-AC2: In tests, the plan check accepts a unit test command whose test file is in the worktree or is one of that task's own files, checks a `path::test_name` or `-k`/`-v` form by its file path (accepting `uv run pytest tests/test_greet.py::test_greet_no_name -v` when tests/test_greet.py exists), applies the same rule to a TypeScript command (`bun test src/farewell.test.ts`), and leaves a command that names no test file to the existing rules; the existing plan rejections and the re-plan limit are unchanged.
- M51ze-AC3: The planning request the fake Ollama receives contains one sentence saying that a task's unit test file must already exist or be one of that task's files.
- M51ze-AC4: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/jobs/taskPlan.ts (PlannedTask l.8-13, pathInsideWorktree l.45-52, validatePlan l.54-113)
- server/src/jobs/jobs.ts (unitCommandRules ~l.1292-1301; planTasks ~l.1302-1400, validatePlan call l.1351; re-split ~l.1500-1530, validatePlan call l.1529)
- server/src/jobs/taskPlan.test.ts (80 lines; tests at l.48, 62, 76 show the opts shape)
- server/src/http/jobsPlanAllowList.test.ts (154 lines; M51l): fake Ollama l.18-27, Python fixtures `pyProposal` l.52-60, `createProject(configFile, { name: "pydemo", language: "python" })` l.118, representative test l.121-135 (asserts `calls[0].detail` contains the reason and `plans[1].messages[1].content` contains it). Copy this shape for AC1 and AC3. Check what files the Python fixture project's worktree actually contains (e.g. whether `tests/test_greet.py` exists) before writing the fixture plans.

Files Allowed To Change:
- server/src/jobs/taskPlan.ts
- server/src/jobs/jobs.ts (the planning/re-split system-text sentence appends and imports only)
- server/src/jobs/taskPlan.test.ts
- server/src/http/jobsPlanTestFile.test.ts (new)

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken, delete or loosen any existing test or assertion. Do not change the re-plan limit, the allow-list, any existing reason text, or the `uv run` runner rewrite (taskChecks.ts).
- If any EXISTING test fails because its fixture plan names a test file that is neither in its worktree nor in that task's files, do NOT edit that test: stop, and report under Unresolved issues each such test (file, test name, the command and path) and return FAIL. The orchestrator decides.
- No Mac model, no server restart, no live run.
- Do not use git stash; do not commit (the orchestrator commits).
- Red -> Green -> Refactor: write the failing tests first and see them fail, then implement.
- Tests to add, named with their AC ids:
  (AC1, new file server/src/http/jobsPlanTestFile.test.ts) `it("M51ze-AC1: ...")`: Python job; fake Ollama's first plan reply has task 1 `{ files: ["src/kit/farewell.py"], unit_test_command: "pytest tests/test_farewell.py", ... }` and task 2 `{ files: ["tests/test_farewell.py", ...], ... }` covering the approved scenarios, with `tests/test_farewell.py` absent from the fixture project; assert the first plan call's detail/rejection contains `Task 1` and `tests/test_farewell.py`; the second plan request's messages carry that reason; the corrected re-plan (e.g. task 1 also lists `tests/test_farewell.py`, or its command runs an existing test file) is accepted and the job proceeds to its tasks (assert as the M51l test does that the job got past planning).
  (AC3, same file) `it("M51ze-AC3: ...")`: the first planning request's system text contains the exported sentence constant and the words "must already exist" (or the exact phrase your constant uses for that idea) and "one of that task's".
  (AC2, server/src/jobs/taskPlan.test.ts) `it("M51ze-AC2: ...")` cases using a temp worktree directory: accepted when the test file exists in the worktree; accepted when it is one of the task's files though absent; rejected (reason names the task number and path) when neither; `uv run pytest tests/test_greet.py::test_greet_no_name -v` accepted when tests/test_greet.py exists and rejected when it does not and is not a task file; `-k some_name` value ignored; `bun test src/farewell.test.ts` rejected when absent and not a task file, accepted when it is a task file; `bun test` and `uv run pytest -q` (no test file) produce no new reason; unit tests for the exported helper.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlan.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsUnitCommandUvRun.test.ts && bun run typecheck && bun test

The full `bun test` takes about 16 minutes, over the 10-minute per-command limit. Run the focused files and typecheck first. Then run the full suite as FOREGROUND groups of explicit test files (enumerate with `cd server && find . -path ./node_modules -prune -o \( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.js' \) -print | sort`, split into about 7 groups of ~16 files, each `bun test <files...>` run in the foreground with a timeout under 10 minutes), never in the background. Append each group's output and exit status to .harness/evidence/M51ze-T1-worker.log, and confirm the groups together cover every enumerated file exactly once.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
