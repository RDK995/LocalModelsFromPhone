# Diagnosis: run 2026-11-10T03-08-17-369Z-nclx53

## Where it went wrong

The job (11d616ef) was to set up an empty project as a Vite + React app. It got past questions, scenarios and the plan, and
finished task 1 (package.json). It then got stuck on task 2, "Create the Vite configuration, index.html, and main.tsx entry
point files". That task was allowed to edit only `vite.config.ts` and `@vitejs/plugin-react`, which is a package name and not a
file. But it carried the scenario "Entry point files exist and the project builds successfully", whose check is
`bun run build` must succeed.

Every scenario run failed with the same error, `Could not resolve entry module "index.html"`, at 03:21:38, 03:22:05,
03:24:06 and 03:24:15. When the worker tried to create `index.html`, the server refused it with
`Rejected: "index.html" is not one of this task's files` (03:22:04). After 12 turns, a fresh retry and a split, the job
asked a task question ("How should we proceed with this failed task?") at 03:24:55. The runner does not answer task
questions, so the run stopped there. The owner's real server stayed idle the whole time, so this was not a busy-server stall.

## Why

This is a code problem, not a bad model answer. The task was impossible as planned, for two reasons in the planning code:

1. **A whole-project build scenario was put on an early task.** The build check (`I run the project command "bun run build"`)
   names no file. So `placeScenariosWhereTheirFilesAre` (server/src/jobs/taskPlanScenarioFiles.ts) and
   `gateSharedScenariosLate` (server/src/jobs/taskPlan.ts) had nothing to work with and left it on the task the model chose.
   But a Vite build needs `index.html` and `src/main.tsx`, and the plan only creates those in tasks 3 and 4. No set of edits
   to task 2's allowed files could make the build pass. The worker saw this, tried to write `index.html`, and was blocked.
2. **A package name was taken for a file path.** `collectFilePaths` in server/src/jobs/settledCommandScenarios.ts counts any
   quoted word or step argument that contains `/` as a path. The argument `@vitejs/plugin-react` in
   `package.json lists the package {string}` was read as a file. `placeScenariosWhereTheirFilesAre` then added it to the task's
   files (event `plan_files_added: @vitejs/plugin-react added to task 1`) and moved a scenario because of it
   (`plan_normalised ... (it needs @vitejs/plugin-react)`). That fake file then pinned the split: split tasks can only use the
   failing task's own files (`acceptPlanReply`, split mode), so the split could not hand `index.html` to the task carrying the
   build scenario. The worker also lost turns trying paths like `@vitejs/plugin-react/package.json`.

Some lesser model mistakes added noise: repeated package requests at different versions, and one try at a missing
`src/App.tsx`. Neither caused the stop.

## Proposed fix

These are code fixes (deterministic), in the plan-accept step:

1. **Move whole-project scenarios to the last task.** In `acceptPlanReply` (server/src/jobs/planAccept.ts), next to
   `gateSharedScenariosLate`, add a rule for any scenario whose steps run a project command (`I run the project command {string}`,
   the TypeScript and Python versions in checkMenu.ts). Such a scenario checks the whole project, so it moves to the last task
   in the plan, and a `plan_normalised` event is recorded ("... moved from task N to task M (it runs a whole-project command)").
   Apply the same rule to split replies, so a project-command scenario lands on the last task of the split. Better still, it
   stays deferred until the original plan's last task.
2. **Stop counting package names as file paths.** In `collectFilePaths`, skip the argument of the package step
   (`package.json lists the package {string}`). Also skip any word that is a valid npm package name with a scope
   (`^@[a-z0-9-~][a-z0-9-._~]*/[a-z0-9-~][a-z0-9-._~]*$`) and has no file extension. That way `@vitejs/plugin-react` is never
   added to a task's files, and no scenario is moved because of it.
3. Tests: a plan whose task 1 carries a `bun run build` scenario while `index.html` sits in a later task ends with the scenario
   on the last task. `scenarioFilePaths` of a scenario listing `@vitejs/plugin-react` returns no path.
   `placeScenariosWhereTheirFilesAre` adds no package name to the files.

Answering task questions in the runner would only hide the problem. The task had no way to pass.
