# Diagnosis: run 2026-11-08T22-23-29-893Z-eejxrr (e2e-front-end-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

The second job (20ac251e, "Add Tailwind CSS") stopped at its third task, "Create src/index.css with Tailwind import". That task kept failing until the server gave up and asked a stalled-task question (`task_question`, "How should I proceed with this stalled task?"). The runner does not answer that question, so the run ended as FAIL after 1228.9 s.

What happened step by step, from the job's events and checks:
- The first job (Vite config and HTML entry) was approved.
- In the second job, tasks 1 (package.json) and 2 (vite.config.ts) passed their checks and were committed.
- Task 3 first failed lint because the model wrote the old Tailwind v3 lines (`@tailwind base;` and the others), which Biome rejects as unknown at-rules. The model then fixed this, and lint and typecheck passed after that.
- From then on, every try failed the unit check with `command: ""`, exit 127, output "The unit command is empty." This happened ten times, over two retries and one fresh-conversation retry. The loop guard tripped three times ("same error 3 times in a row"), the split planner gave no usable split, and the job raised the stalled-task question.

## Why

The plan was accepted with task 3's `unit_test_command` set to `""`, which is an empty string. Tasks 1 and 2 used `bun test`. Leaving it empty was the model's choice. The code is to blame for letting that choice turn into a failure no one can fix:

- `server/src/jobs/taskPlan.ts` (plan validation) only checks that `unit_test_command` is a string. Task 3's only file is `src/index.css`, so `isConfigOnlyTask` is true and the red/green test_file rules are skipped. The allow-list check is skipped too, because it only runs when `argv.length > 0`. So the empty command passes validation.
- `server/src/jobs/taskChecks.ts` `planChecks` always adds a `unit` check built from `unitTestArgv(task.unit_test_command, ...)`. With an empty command that is `[]`, and `runTaskChecks` records `argv.length === 0` as exit 127 "The unit command is empty."
- The worker cannot fix this, because the command belongs to the plan and not to any file it can edit. Every retry hits the same error with no way out, so the loop guard, the split and the stall question all follow. Once the model corrected the CSS, the task's actual work was done and correct.

## Proposed fix

A code fix, which removes this whole class of failure without any change to prompt wording:

1. In `planChecks` (`server/src/jobs/taskChecks.ts`): when the task's `unit_test_command` is empty after trimming, use the project's own unit command (`commands.unit`, here `bun test`) for the `unit` check instead of an empty argv. This matches what tasks 1 and 2 ran. Another option: for a config-only task (`isConfigOnlyTask(task.files)`), leave the `unit` check out. Either way, an empty planner command must never become a check that fails every time.
2. As a backstop, have plan validation in `server/src/jobs/taskPlan.ts` auto-fill an empty `unit_test_command` with the project unit command when it accepts the plan. The stored plan and the checks then agree, and the red-stage prompt no longer shows "Unit tests: " with nothing after it.
3. Add a unit test: a plan with one config-only task (`files: ["src/index.css"]`, `unit_test_command: ""`) is accepted, and `planChecks` gives a non-empty `unit` argv equal to the project unit command (or no `unit` check, if the second option is chosen).

The Tailwind v3 directive slip was also the model's answer, but the model fixed it on its own after the lint output, so it needs no fix.
