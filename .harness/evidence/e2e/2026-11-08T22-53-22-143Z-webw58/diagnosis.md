# Diagnosis: run 2026-11-08T22-53-22-143Z-webw58

## Where it went wrong

The feature's first job (38c43666) planned four tasks. Task 1 (vite.config.ts, package.json) passed and was committed. Task 2 ("Create the Vite entry HTML file", files: `index.html` only) wrote a good `index.html` and its own unit test passed (2 pass), but its scenarios check then ran the scenario "Scaffold files exist and Tailwind is wired in", which also requires `src/main.tsx`, `src/App.tsx` and `tailwindcss` in package.json. It failed on `the file "src/main.tsx" exists: found no such file`. The retry, the fresh-conversation retry and the split attempt (the planner gave no usable split in two tries) all failed the same way, so the job asked a `task_question` ("How should we proceed with this failed task?"). The runner does not answer task questions, so the run stopped. The owner's real server stayed idle, so this is not a busy-server stall.

## Why

The cause is in the code that accepts the plan, not in the worker's work. The planner (model) put the same scenario on both task 2 and task 3. `validatePlan` (`server/src/jobs/taskPlan.ts`) only checks that each named scenario is approved and that every approved scenario is covered somewhere. It allows one scenario to be listed by several tasks. Then `planChecks` (`server/src/jobs/taskChecks.ts:70`) runs every scenario listed on a task as a pass/fail gate for that task. So task 2 was gated on files that, by the plan itself, belong to task 3 (`src/main.tsx`, `src/App.tsx`). Task 2 was not allowed to touch those files, so no retry could ever pass. The model's choice to list the scenario twice started it, but the code accepted a plan that cannot pass and turned it into a dead end.

## Proposed fix

Code fix, deterministic: when a scenario is named by more than one task, gate it only on the **last** task that names it.

- In `validatePlan` (or right after the plan is accepted in `jobs.ts` around line 2788, before `job.plan` is saved), normalise the plan: for each scenario name, remove it from the `scenarios` list of every task except the last one that lists it. Record a `plan_normalised` event that names the moved scenarios.
- Do the same for split plans accepted at `jobs.ts:3107`, so a split cannot bring the problem back.
- Test: a plan where tasks 2 and 3 both name scenario S gives task 2 `scenarios: []` and task 3 `scenarios: ["S"]`. Then `planChecks` for task 2 has no `scenarios` check, and task 3 still runs S. Coverage is unchanged, and the final full scenarios run still checks everything.

This removes the whole class of failure (an earlier task gated on a later task's files) without changing any prompt.
