# Diagnosis: run 2026-11-15T15-26-35-483Z-ot6gs3 (e2e-front-end-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

Job 1 ("Create basic screen layout with header", job 2060e02b) got through questions, scenarios and the red gate,
then failed at planning its tasks. All three plan replies from the job model were the same shape:

```
{"tasks":[{"goal":"Create the App component with a header ...",
           "files":["src/App.tsx","src/App.test.tsx"],
           "scenarios":["Header is displayed on the screen"]}]}
```

Each was turned down with "Task 1 has no test_file. Give task 1 a test_file: the unit test file for its change,
separate from its files." After three tries the job was marked stuck and the feature paused.

## Why

This is a code fault, not a bad model answer. The model's plan was sensible (one task: the component plus its unit test),
and the server could not accept it or let the model fix it:

1. The model answers in `PLAN_FORM_SCHEMA` (server/src/jobs/taskPlan.ts:70-89, used by jobs.ts:3057), which has only
   `goal`, `files` and `scenarios` and `additionalProperties: false`. The model *cannot* send a `test_file`; the server
   is supposed to derive it (FR180).
2. The derive step (`derivePlanFields` -> `deriveRedGreenSource` -> `fillRedGreenTestFiles` -> `fillTask`,
   server/src/jobs/taskPlanFillTestFile.ts:41-55) takes the first non-test file `src/App.tsx`, derives
   `src/App.test.tsx`, sees that this path is already in the task's `files`, and returns the task unchanged
   (`if (files.some((f) => pathKey(f) === pathKey(derived))) return unchanged;`). So no `test_file` is set.
3. `validatePlan` (taskPlan.ts:207-212) then requires a `test_file` on this red/green source task and rejects it. The
   rejection asks the model for a field its reply format forbids, so every retry repeats the same reply. Even if it could
   send one, the check at taskPlan.ts:217 would then reject a test file that is also in `files`.

So a plan that puts the task's own unit test inside `files` (a very natural answer, and exactly what the
"a new test goes in the same task as the code it tests" rule invites) can never be accepted.

## Proposed fix

Code fix, in the derive step (taskPlanFillTestFile.ts `fillTask`, reached from taskPlanDerive.ts `deriveRedGreenSource`):
when a red/green source task has no valid `test_file` and its `files` already contain a test file (the derived name, or
otherwise the only test file in the list), move that file out of `files` into `test_file` instead of returning the task
unchanged, then derive the unit test command as now (`<runner> <test_file>`). The test file is outside the 2-file cap,
so this never breaks the file limit, and it records the change in the existing `plan_test_file_added` event.

Add a regression test (and a plan-replay fixture from this run's three replies) that the reply
`files: ["src/App.tsx","src/App.test.tsx"]` is accepted as `files: ["src/App.tsx"]`, `test_file: "src/App.test.tsx"`,
`unit_test_command: "bun test src/App.test.tsx"`.

Secondary, also code: a rejection reason that names a field missing from the reply schema (`test_file` while answering in
`PLAN_FORM_SCHEMA`) can never be fixed by the model; such reasons should not be sent back as a retry, the job should stop at
once with a clear "server could not derive test_file" reason instead of spending three model calls.
