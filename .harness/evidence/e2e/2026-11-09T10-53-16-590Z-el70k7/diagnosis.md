# Diagnosis: run 2026-11-09T10-53-16-590Z-el70k7 (e2e-front-end-screen, job 24ce62b3)

The owner's real server stayed idle for the whole run, so this is a real app failure, not a busy-server stall.

## Where it went wrong

The job ("set up the React app so it shows a header") got through questions, scenario approval and planning.
It then stopped on task 1 of 2, in state `waiting_for_you` / `task_question`, which the runner does not answer.

- The accepted plan (11:15:09) had two tasks:
  - task 1 `files: [index.html, src/main.tsx, tsconfig.json]`, scenarios **"App renders a page header with a title"** and **"Entry point and App component files exist"**;
  - task 2 `files: [src/App.tsx, tsconfig.json]`, no scenarios.
- Both of task 1's scenarios need `src/App.tsx`. The first opens `"src/App.tsx"` in its When step. The second checks `the file "src/App.tsx" exists`.
- Task 1's unit test passed. Its scenarios check then failed three times (11:16:53, 11:17:04, 11:17:13) with `the file "src/App.tsx" exists: found no such file in the project folder`.
- The worker tried to write `src/App.tsx` (11:16:55). The edit was refused (`worker invalid`) because the file was not on task 1's list. The worker's next summary says so directly: "it was rejected as not being in the list of allowed files … there is a contradiction in the instructions vs allowed files". It then inlined `App` into `src/main.tsx` instead, which cannot satisfy a file-exists check.
- The automatic split was tried twice and both answers were invalid (`task_split_skipped`). The job then asked a task question (11:17:30), and the run ended there.

## Why

The plan gave a task scenarios that it could never pass on its own. Those scenarios name a file (`src/App.tsx`) that this task may not touch. The file belongs to the *later* task 2, and nothing earlier creates it. Task 1 was a dead end from the start: every retry, fresh retry and split attempt failed for the same reason.

The planner model wrote this inconsistent plan: its own task-1 goal even says "create … src/App.tsx" but leaves the file off the list. But the code accepted it without checking. The plan checks after acceptance are:

- `validatePlan`;
- `gateSharedScenariosLate` in `server/src/jobs/taskPlan.ts`, which only moves a scenario listed on *two* tasks;
- `fixPlaceholderAndTsconfig` in `server/src/jobs/jobs.ts`, which only fixes the test file name and adds `tsconfig.json`.

None of them compares the file paths quoted in a task's scenario steps with the files that task, or an earlier one, may write. So this whole class of plan gets through: "a scenario on task N needs a file that only a later task, or no task, can create". The model's mistake is the trigger, but the missing guard is in the code. The same pattern has broken earlier runs (a scenario about `App.tsx` placed on a task that could not write it).

Not the cause: the scenario reviewer objected four times to the file-existence scenario, and the proposal was approved anyway. That is a separate quality point, and it did not cause the stall.

## Proposed fix

A deterministic code fix, applied right after the plan is accepted, next to `gateSharedScenariosLate` and `fixPlaceholderAndTsconfig` in the plan-accept path of `server/src/jobs/jobs.ts`. A new helper in `server/src/jobs/taskPlan.ts`, e.g. `placeScenariosWhereTheirFilesAre(tasks, scenarios, worktree)`, does this:

1. For each task, and each of its scenarios, collect the file paths quoted in **all** steps (Given, When and Then). Reuse the path detection from `givenFilePaths` in `settledCommandScenarios.ts`, widened to every step: a quoted argument with a `/` or a file extension.
2. A path is *reachable* for task N if any of these hold: it is in task N's `files`; it is in the `files` of an earlier task; or it already exists in the worktree.
3. If a path is not reachable and a **later** task lists it, move the scenario to the last such later task. This keeps the planner's split and works like `gateSharedScenariosLate`. Record one `plan_normalised` event per move, e.g. "Scenario "…" moved from task 1 to task 2 (it needs src/App.tsx)".
4. If no task lists the path at all, add it to task N's `files` instead, and record a `plan_files_added` event (like `plan_tsconfig_added`).

In this run, step 3 would have moved both scenarios to task 2. Task 2 can write `src/App.tsx`, and `src/main.tsx` already exists from task 1. So the scenarios check could pass.

Add unit tests in `taskPlan.test.ts`:

- this exact plan: both scenarios move to task 2;
- a scenario whose path no task lists: the path is added to the task;
- a scenario whose paths are all reachable: nothing changes.

No prompt change is needed. The fix removes the failure class in code, whatever the planner writes.
