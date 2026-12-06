# Diagnosis: run 2026-11-10T21-57-38-393Z-3lrcym

## Where it went wrong

The first job (the HTML page) was built and approved. The second job ("Style the screen", job 0255bb28) got as far as its
second task and stopped there. The plan split the job into two tasks:

1. Update `src/styles.css` (scenarios "Stylesheet file exists with header and button styling" and "Stylesheet includes a
   hover state and input padding").
2. "Verify that the HTML structure in index.html contains the necessary elements (h1, input, button)". Its files were
   `index.html`, its test file `index.test.ts`, and its only scenario was the keeps-working "keeps_working: HTML structure exists".

Task 2 runs under the red/green rule, so its red stage needs a test that fails before any code is written. All three
red attempts were refused (`task_stages`): attempt 1 and 3 "there was no test change; index.test.ts is the same as before",
attempt 2 "the new test passed before any code was written". The worker then asked a task question ("How should I proceed with
this persistent failure?"). The runner does not answer task questions, so the run stopped with the job waiting for
`task_question`. The real server stayed idle the whole run; this is not a busy-server stall.

## Why

Task 2 had nothing to build. `index.html` already has the header, input and button from job 1, and the scenario is labelled
keeps working, so it passes before and after. A red test (one that fails until the task's code exists) cannot exist for a task
with no code to write. The worker's answers (no change, or a test that already passes) were correct for the situation; the red
gate was right to say they prove nothing, but no answer could ever satisfy it.

The cause is in the code, at the job plan stage, not in the model's answer:

- `planTasks` in `server/src/jobs/jobs.ts` (around line 2757-2764) tells the planner that every approved scenario, "the
  keeps working scenarios included, must be listed under at least one task", and `validatePlan` in `server/src/jobs/taskPlan.ts`
  (lines 253-255) rejects any plan that leaves an approved scenario uncovered. A keeps-working scenario about a file no other
  task touches therefore forces the planner to invent a "verify" task that changes nothing.
- `usesRedGreen` in `server/src/jobs/taskRedGreen.ts` (line 21) puts any task with a test file and non-config files under the
  red/green rule, with no exception for a task whose scenarios are all keeps working.

So a plan that is legal by the server's own rules leads to a task the server's own red gate can never pass.

## Proposed fix

Code fix, at plan acceptance (deterministic, no prompt change):

1. In plan acceptance (`acceptPlanReply` / `planAccept.ts`, after the existing scenario placement), detect a task whose
   scenarios are all labelled `keeps_working` in the approved scenarios. Move those scenarios onto the last other task (they
   are run as part of the job's final checks anyway) and drop the task, recording a plan event such as
   `keeps_working_only_task_dropped` with the task number and scenario names. If it is the only task (no other task to carry
   the scenarios), keep it but mark it check-only (point 2).
2. Make the coverage rule in `validatePlan` (taskPlan.ts:253) apply only to `new` scenarios; keeps-working scenarios not named
   by any task are still run at the job's final checks, so they need no task of their own. Adjust the planner text in
   `planTasks` to match (keeps-working scenarios may be listed, need not be).
3. Belt and braces in `usesRedGreen`: a task whose scenarios are all keeps working is not a red/green task. Run it as a
   check-only task: run its scenarios and unit test command once; if they pass, the task is done with no change; if they fail,
   fall through to today's single flow.

Add a plan-replay fixture from this run's plan (task 2 above) asserting that the accepted plan has one task carrying all
three scenarios, and a unit test for the `usesRedGreen` exception.
