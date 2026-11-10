# Diagnosis: run 2026-11-10T07-02-53-766Z-j39xin (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Job e090e5e9 got through questions, checks and planning, and finished task 1 (install Vite/React; file `package.json`). Task 2 ("Update tsconfig.json…", allowed file: `tsconfig.json` only) was given the scenario "Vite and React dependencies are declared with a dev script". That scenario's last step, `package.json has the script "dev"`, failed on every attempt (`found these scripts: test, typecheck, lint, scenarios`): eight scenario-check failures, one retry, one fresh retry, a skipped locked-check send-back, and a split that came back unusable twice. Then the worker asked a task question ("The 'dev' script was not added to package.json in previous attempts. How should we proceed?"), which the runner does not answer, so the run stopped at 07:23:43Z.

The worker did try to fix it. Its write to `package.json` was refused by the server: `Rejected: "package.json" is not one of this task's files (tsconfig.json).` A task that may only edit `tsconfig.json` cannot add a script to `package.json`, so the check could never pass.

## Why

The cause is in the code, not the model's answer. The plan model gave a workable plan: it listed the dev-script scenario under task 1 (which owns `package.json`) and also under task 2. Then two server steps made it impossible:

1. `gateSharedScenariosLate` (server/src/jobs/taskPlan.ts:265) moves a scenario listed on several tasks to the last of them when the tasks share no file. It moved the scenario from task 1 (`package.json`) to task 2 (`tsconfig.json`) (`plan_normalised`: "moved from task 1 to task 2"). It never checks whether the later task can edit the files the scenario checks. Here only task 1 could edit the file the scenario checks.
2. `placeScenariosWhereTheirFilesAre` (server/src/jobs/taskPlanScenarioFiles.ts) is supposed to repair this, by moving a scenario to, or adding to its task, a file the task cannot reach. It did not, because `scenarioFilePaths` (server/src/jobs/settledCommandScenarios.ts:57) does not see `package.json` in steps like `package.json has the script {string}` or `I read the project's package.json`. `package.json` appears only in the bare phrase text, not as a quoted argument. Even if it had been seen, `reachable()` counts any file that already exists on disk as reachable. But a file that exists and is checked for content still has to be editable by the task.

So the scenario ended up on a task that is not allowed to edit the one file the scenario checks. Retries, the send-back and the split could not change that. (The split could only reuse the failing task's files, which were `tsconfig.json`.)

## Proposed fix

A code fix, in the plan-accept step (server/src/jobs/planAccept.ts and its helpers):

1. Make `scenarioFilePaths` (or a sibling used by placement) report `package.json` for every check-menu step whose phrase is about package.json (`the project folder has a package.json`, `I read the project's package.json`, `package.json lists the package {string}`, `package.json has the script {string}`). Also report any bare file name in a menu phrase.
2. Add a placement rule that runs after `gateSharedScenariosLate`: for each scenario, the task that carries it must list every file the scenario checks for content (here `package.json`) and that an earlier task edits. If it does not, add that file to the carrying task (record it as a `plan_files_added` event), or else leave the scenario on the earliest task that lists the file. Adding the file is the simpler choice and works with the existing file guard.
3. Optional hardening: in `gateSharedScenariosLate`, do not move a scenario off a task that lists a file the scenario names unless the target task lists it too.

Add a replay test that feeds this run's plan reply and approved scenarios through `acceptPlanReply`. It should assert that the task carrying "Vite and React dependencies are declared with a dev script" lists `package.json`.

No prompt change is needed.
