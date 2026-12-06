# Diagnosis: run 2026-11-09T11-43-15-317Z-eufiln

## Where it went wrong

The feature's first job ("Set up React app entry point", job 8325a1f9) never got past planning. The questions, the
scenario proposal, the scenario review, the frozen checks and the red gate all passed. Then the job model's task plan
was rejected three times in a row (events `plan_rejected` attempts 1-3 at 11:54:50, 11:54:56, 11:55:02), the job went
`stuck` ("The plan was rejected 3 times: Task 2 has no test_file ...") and the feature paused. The owner's real server
stayed idle the whole run, so this is not a busy-server stall.

The three rejected plans (from the job's `model_calls`, step `plan`):

1. Task 1 `package.json` + `src/App.tsx`, `unit_test_command: "bun test"`, `test_file: "kit-placeholder.test.ts"`;
   task 2 `src/main.tsx` with `unit_test_command: ""`, `test_file: ""`, no scenarios.
   Rejected: task 1's bare `bun test` does not name its test_file; task 2 has no test_file.
2. Task 2 `src/App.tsx` + `src/main.tsx` with `test_file: "features/steps/ken-menu.steps.ts"` (the frozen check
   step file). Rejected: not a test file.
3. Same shape as attempt 1 (task 2 `src/main.tsx` with empty test_file and empty command). Rejected: task 2 has no
   test_file.

## Why

The direct cause is the model's answer: in red-green mode every task that changes a source file must name its own
unit test file (`validatePlan` in `server/src/jobs/taskPlan.ts:173-186`), and the model kept leaving the small
`src/main.tsx` task with `test_file: ""` (it treats an entry-point file as needing no test), and when pushed it picked
an existing non-test file instead of inventing a new one. It also gave a bare `bun test` that does not name its
test file.

But every one of these rejections is mechanically fixable by the server, and the server currently just bounces them
back to the model. All three failures are the same class: a source task whose test_file is missing or not a test
file, or whose unit_test_command does not name the test_file. The right test file for such a task is fully
determined by its files (`src/main.tsx` -> `src/main.test.tsx`), and the right command is the allowed runner plus that
file (`bun test src/main.test.tsx`). A new test file is allowed for a task's own test_file (the "own" check at
taskPlan.ts:203-204), so the derived name would pass validation. The plan-accept paths in `server/src/jobs/jobs.ts`
(around line 2819 for the job plan and 3166 for the task re-plan) already auto-correct other plan defects after
acceptance (`gateSharedScenariosLate`, `placeScenariosByFiles`, `fixPlaceholderAndTsconfig`), but nothing repairs
test_file / unit_test_command before `validatePlan` runs, so a fixable plan is spent as a failed attempt.

## Proposed fix

Code fix (deterministic auto-correct before validation), in `server/src/jobs/taskPlan.ts` with a call from both
plan paths in `server/src/jobs/jobs.ts`:

1. Add a pure helper, e.g. `fillRedGreenTestFiles(tasks, { worktreePath, runner })`, run on the parsed reply only when
   `task_rule === "red_green"`, before `validatePlan`. For each task that is not config-only (`isConfigOnlyTask`):
   - If `test_file` is missing, empty, outside the project, not a test file (`isTestFile` false), or also listed in
     its files, replace it with a test file derived from the task's first non-test source file: same folder, same
     base name, `.test` inserted before the extension (`src/main.tsx` -> `src/main.test.tsx`; for Python
     `pkg/mod.py` -> `tests/test_mod.py` or the project's existing convention).
   - If `unit_test_command` is empty, or names no test file (`unitTestFilesInCommand` returns none, e.g. a bare
     `bun test`), set it to the first allowed unit command prefix plus the test_file (`bun test src/main.test.tsx`).
     If it names a different file, append the test_file.
   - Do not touch a task whose test_file is already valid and run by its command.
2. Record each change as a job event (`plan_test_file_added`, detail "task 2: test_file src/main.test.tsx, command
   bun test src/main.test.tsx"), like the existing `plan_files_added` events, so the repair is visible.
3. Tests: unit tests for the helper (empty test_file, non-test test_file such as a `.steps.ts` file, bare `bun test`,
   already-valid task left alone, config-only task left alone), and an HTTP-level test that replays this run's
   attempt-1 reply and gets `plan_accepted` on the first attempt with a `plan_test_file_added` event.

No prompt change is needed: this removes the failure class in code instead of asking the model to word it right.
