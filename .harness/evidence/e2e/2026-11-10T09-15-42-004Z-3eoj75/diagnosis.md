# Diagnosis: e2e-front-end-screen run, 2026-11-10T09-15-42-004Z-3eoj75

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

Job 1 (a8596e68…, set up React + Vite) finished. Job 2 (253197be…, "Add text input, submit button, and basic
stylesheet") got through questions, scenarios, approval and the red gate, then got stuck at **planning**: the
server turned the plan down three times in 16 seconds (09:36:27, 09:36:36, 09:36:43) and marked the job stuck,
which paused the feature.

Each rejection was the same kind:

- attempt 1: tasks 4 and 5 had no test_file — task 4 files `["src/main.test.tsx"]`, task 5 files `["index.test.ts"]`
- attempt 2: task 3 had no test_file — files `["src/main.test.tsx"]`
- attempt 3: task 3 had no test_file — files `["index.test.ts"]`

Every rejected task was a task that **only edits test files that already exist** (the owner's request asked to
"update the existing test assertions in src/main.test.tsx / index.test.ts"). All other tasks in all three plans passed.

## Why

This is a code gap, not a bad model answer. Two parts of the server disagree:

1. The model answers in the small plan form (`PLAN_FORM_SCHEMA`, `server/src/jobs/taskPlan.ts:69`): only `goal`,
   `files` and `scenarios`, with `additionalProperties: false`. It **cannot** send `test_file`; the server is meant
   to derive it (`derivePlanFields`, `server/src/jobs/taskPlanDerive.ts`).
2. The derivation (`deriveRedGreenSource` → `fillRedGreenTestFiles`, `server/src/jobs/taskPlanFillTestFile.ts`,
   `fillTask`) builds the test_file from the task's first **non-test** file. When every file in the task is a test
   file (`const first = files.map(stripDotSlash).find((f) => !isTestFile(f)); if (first === undefined) return unchanged;`),
   nothing is derived and the task is left without a test_file.
3. `validatePlan` (`server/src/jobs/taskPlan.ts:199-203`) then applies the red/green rule to every task that is not
   config-only, including test-only tasks, and rejects with "Task N has no test_file. Give task N a test_file…".

So a test-only task in a red/green job can never pass: the server cannot derive a test file for it, and the model is
told to add a field its answer form does not allow. The retry message asks for something impossible, so the three
tries were spent with no way to succeed. The model's plans were reasonable — editing existing tests is what the
owner asked for — and moving a test file into a source task (the only way out) is something the rejection never says.

## Proposed fix

Code fix (deterministic), in the plan derivation and validation:

1. **Treat a task whose files are all existing test files as a test-only task** in a red/green job, in both
   `derivePlanFields`/`deriveRedGreenSource` (`taskPlanDerive.ts`) and `validatePlan` (`taskPlan.ts:199`):
   - it needs no separate `test_file` (its own files are the tests);
   - its derived `unit_test_command` is `<runner> <its test files>` (they are its files, so the existing
     "test file must exist or be one of the task's files" check already passes);
   - the existing "a new test after its code cannot fail first" rule (`taskPlan.ts`, the `allNew && j > 0` check)
     keeps covering the case where those test files are *new*, so red/green is not weakened for new tests.
   Simplest form: `if (opts.redGreen && !isConfigOnlyTask(task.files) && !task.files.every(isTestFile))` at the
   test_file check, and route all-test-file tasks to a derive branch that fills the command from the task's own files.
2. **Alternative / in addition:** when a test-only task edits the test file that an earlier source task would get as
   its derived `test_file` (here `src/main.test.tsx` for `src/main.tsx`), merge it into that task in code (drop the
   duplicate task, keep its scenarios on the source task) rather than rejecting.
3. **Never send the model a rejection for a field it cannot set.** Any reason from `validatePlan` that names
   `test_file` or `unit_test_command` while the model answers in `PLAN_FORM_SCHEMA` should be fixed in code by
   the derivation, or reworded to a change the model can make (its files or tasks). A unit test should feed the
   three replies from this run's job file (`jobs/253197be-….json`, `model_calls` step "plan") through
   derive + validate and expect the plan to be accepted (or merged), and should be added to the plan replay set.

No prompt change is needed: the failure is removed in code.
