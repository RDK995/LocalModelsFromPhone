## M63zzzt — A scenario that runs a whole-project command is checked on the plan's last task, and a scoped package name is never taken for a file path

Status: DONE

### Outcome

FR190 (AC189). Fix loop round 5's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T03-08-17-369Z-nclx53, diagnosis `.harness/evidence/e2e/2026-11-10T03-08-17-369Z-nclx53/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 11d616ef (empty project to Vite + React) task 2 (vite config, index.html, main.tsx) had files only vite.config.ts and @vitejs/plugin-react (a package name) but carried the scenario "Entry point files exist and the project builds successfully" (`I run the project command "bun run build"`); index.html and src/main.tsx are made only in tasks 3 and 4, so every scenario run failed with `Could not resolve entry module "index.html"`, the worker's write to index.html was rejected as not a task file, and after the retry and split the job asked a task_question the unattended runner does not answer. The build scenario names no file, so placeScenariosWhereTheirFilesAre (server/src/jobs/taskPlanScenarioFiles.ts) and gateSharedScenariosLate (server/src/jobs/taskPlan.ts) left it early; collectFilePaths (server/src/jobs/settledCommandScenarios.ts) read @vitejs/plugin-react as a path (plan_files_added, a plan_normalised move) and that pinned the split. Fix (FR190 (1)-(3)): (1) a pure rule in or beside acceptPlanReply (server/src/jobs/planAccept.ts), run next to gateSharedScenariosLate, moves each approved scenario with a step using the project-command phrase (checkMenu.ts TypeScript `I run the project command {string}` and Python `I run the project command "{command}"`, matched on the step phrase) from every earlier task to the plan's last task, kept once, recording plan_normalised `Scenario "<name>" moved from task N to task M (it runs a whole-project command)`; no change when already last or one task; input not mutated; split mode uses the split's last task; (2) collectFilePaths skips the argument of `package.json lists the package {string}` and any scoped npm package name (`^@[a-z0-9-~][a-z0-9-._~]*/[a-z0-9-~][a-z0-9-._~]*$`) without a file extension, so scenarioFilePaths/givenFilePaths never return it and placeScenariosWhereTheirFilesAre never adds or moves for it; real paths unchanged; (3) tests: nclx53's plan reply (server/fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json) ends with the build scenario on the last task and the event; a scenario without a project command is not moved; split mode lands on the split's last task; scenarioFilePaths of a scenario listing @vitejs/plugin-react returns no path while src/main.tsx is returned; placeScenariosWhereTheirFilesAre adds no package name; through the job API, nclx53's plan records the move and no plan_files_added for the package. Unchanged (FR190 (4)): prompts, gateSharedScenariosLate's own rule, the check menu, the Python path apart from the phrase, the red gate, the split's own-files rule, scenarios without a project command; the plan replay keeps every accepted id and the red replay its score; the side issue (runner not answering task questions) is not taken. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzr detail to .harness/archive/ (Cheap); T1 whole-project scenario rule in the plan accept step, plan and split modes, with unit tests (e.g. new src/jobs/planAcceptProjectCommand.test.ts) (Mid); T2 package names skipped in collectFilePaths with unit tests (e.g. new src/jobs/settledCommandScenariosPackages.test.ts) (Cheap); T3 job-API test with nclx53's plan reply (e.g. new src/http/jobsPlanProjectCommand.test.ts) (Mid). Signals: none (production files server/src/jobs/planAccept.ts or taskPlan.ts, settledCommandScenarios.ts; one outcome: a task is never handed a check it cannot pass with its own files). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/checkMenu.test.ts` plus the new unit test files; group 2 `bun test src/http/jobsSettledByCommand.test.ts src/http/jobsPlanRedGreen.test.ts` plus the new job-API test file; group 3 `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR190. Traces to: FR190, AC189, FR170, FR177, FR157, FR179, FR137, FR150, FR70. Depends on: M63zzzs.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzt.md` — RECORDED; 1 claim mismatch: C9 observed but not claimed (uncommitted server/scripts/e2e-runner-package.test.ts, not this milestone's).

### Acceptance Criteria

- [x] **M63zzzt-AC1**: The plan accept step, for a plan whose task 1 carries a scenario with a project-command step (`bun run build`) while index.html sits in a later task, returns the scenario on the last task only and records plan_normalised `... moved from task 1 to task N (it runs a whole-project command)`; a scenario without a project-command step is not moved by the rule; a scenario already on the last task and a one-task plan are unchanged; the input is not mutated (AC189 (a), FR190 (1)).
- [x] **M63zzzt-AC2**: In split mode the same rule puts a project-command scenario on the split's last task, and the split's own-files rule is unchanged (AC189 (b), FR190 (1)).
- [x] **M63zzzt-AC3**: scenarioFilePaths and givenFilePaths of a scenario using `package.json lists the package {string}` with `@vitejs/plugin-react`, or naming a scoped package in quotes, return no path for it while `src/main.tsx`, `package.json` and `./index.html` are still returned; placeScenariosWhereTheirFilesAre adds no package name to a task's files and moves no scenario for it; through the job API run nclx53's plan reply records the whole-project move and no plan_files_added for the package (AC189 (c), (d), FR190 (2), (3)).
- [x] **M63zzzt-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the check menu, the red gate and the Python path unchanged apart from the phrase match; the plan replay keeps every accepted id and the red replay its score; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC189 (e), FR190 (4)).

### Baseline

85d23b68733db3c98887344d77ce7da9ff4cafea on m63zzzt-whole-project-last-task

### Evidence

- T0 — archive M63zzzr        Cheap, attempt 1, PASS (commit 5b0733c9)
- T1 — whole-project rule      Mid, attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION (commit f00560c5)
- T2 — package names skipped   Cheap, attempt 1, PASS (commit bf9d3a3d)
- T3 — job-API test            Mid, attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION (commit 4589dcf3)
- M63zzzt-AC1: T1 commit f00560c5; server/src/jobs/planAcceptProjectCommand.test.ts (nclx53 fixture through acceptPlanReply: build scenario on task 3 only, exact plan_normalised text; deps scenario not moved; already-last and one-task unchanged; Python phrase recognised, new_step free text not; input not mutated); .harness/evidence/M63zzzt-T1-verifier.log
- M63zzzt-AC2: T1 commit f00560c5; server/src/jobs/planAcceptProjectCommand.test.ts split-mode tests (moved to split's task 3 with event; out-of-parent file still rejected with the same text); planAccept.ts lines 84-92 unchanged; .harness/evidence/M63zzzt-T1-verifier.log
- M63zzzt-AC3: T2 commit bf9d3a3d; server/src/jobs/settledCommandScenariosPackages.test.ts (scenarioFilePaths/givenFilePaths skip @vitejs/plugin-react and quoted scoped names, keep src/main.tsx, package.json, ./index.html, @scope/file.ts; placeScenariosWhereTheirFilesAre adds no package); .harness/evidence/M63zzzt-T2-verifier.log | T3 commit 4589dcf3; server/src/http/jobsPlanProjectCommand.test.ts (job API: move recorded, no plan_files_added for the package, no task files with it); .harness/evidence/M63zzzt-T3-verifier.log
- M63zzzt-AC4: No existing test file changed in T1-T3 (verifier logs T1, T2, T3); no made-up model answer edited; prompts, checkMenu.ts, red gate and Python path unchanged (planProjectCommand.ts reads phrases from TYPESCRIPT_MENU/PYTHON_MENU); planReplay gateLost [] and redReplay pass in T1/T2 runs (accepted 40 of 83, 38 context incomplete); typecheck exit 0 in every task; full focused groups to be run once by the reviewer

### Validation

- `cd server && bun test src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/checkMenu.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/settledCommandScenariosPackages.test.ts` — PASS, 57 pass, 0 fail (reviewer re-run, `.harness/evidence/M63zzzt-review.log`)
- `cd server && bun test src/http/jobsSettledByCommand.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanProjectCommand.test.ts` — PASS, 11 pass, 0 fail (reviewer re-run, `.harness/evidence/M63zzzt-review.log`)
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` — PASS, 16 pass, 0 fail (planReplay, redReplay) (reviewer re-run, `.harness/evidence/M63zzzt-review.log`)
- `cd server && bun run typecheck` — PASS, exit 0, no errors (reviewer re-run, `.harness/evidence/M63zzzt-review.log`)

### Review

- Cycle 1: PASS — harness:reviewer, tier Mid, model sonnet (ORDINARY_IMPLEMENTATION), range 85d23b68..8ff69868, 2026-11-10. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer validation: group 1 57/0, group 2 11/0, group 3 16/0 (planReplay, redReplay included), typecheck clean; 3 production files changed, 3 new test files, no existing expect line changed. Log `.harness/evidence/M63zzzt-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 5 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T03-08-17-369Z-nclx53, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): a scenario is whole-project when one of its steps uses the project-command phrase (not free text); in split mode it goes to the split's last task (the diagnosis's "deferred to the original plan's last task" option is not taken); scoped names are skipped only without a file extension.
- Seen in the run, not the cause: the model asked for packages repeatedly at different versions and once tried a missing src/App.tsx; the job ended on a task_question the unattended runner does not answer; left for their own plans.
- T3's job-API package assertions (no plan_files_added for @vitejs/plugin-react) were not shown red at baseline through the API; the package rule's red is shown at unit level by T2 (worker's red run, 5 of 7 failing).

