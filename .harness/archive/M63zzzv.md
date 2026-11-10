## M63zzzv — A scenario that checks a file is carried by a task that may edit that file: a check about package.json names package.json, and a scenario moved to a later task takes the file it checks with it

Status: DONE

### Outcome

FR192 (AC191). Fix loop round 2's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T07-02-53-766Z-j39xin, diagnosis `.harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job e090e5e9's plan listed the scenario "Vite and React dependencies are declared with a dev script" on task 1 (files package.json) and task 2 (files tsconfig.json); gateSharedScenariosLate (server/src/jobs/taskPlan.ts:265) moved it to task 2 because the tasks share no file (plan_normalised "moved from task 1 to task 2"); placeScenariosWhereTheirFilesAre (server/src/jobs/taskPlanScenarioFiles.ts) did not repair it because scenarioFilePaths (server/src/jobs/settledCommandScenarios.ts:57) sees only quoted paths, so the menu step `package.json has the script {string}` named no file (and an existing file counts as reachable). Task 2's `package.json has the script "dev"` failed every attempt; the worker's write to package.json was refused (not one of this task's files (tsconfig.json)); retries, send-back and split could not change that and the job ended on a task_question the unattended runner does not answer. Fix (FR192 (1)-(3)): (1) a new sibling of scenarioFilePaths (e.g. checkedFilePaths, in settledCommandScenarios.ts or a new small module) returns scenarioFilePaths plus package.json for each check-menu step whose phrase is about package.json (the project folder has a package.json; I read the project's package.json; package.json lists the package {string}; package.json has the script {string}) and any bare file name (word with a file extension) in a menu phrase's own text; scenarioFilePaths and givenFilePaths unchanged; a package argument is never a path (FR190 (2)); (2) in acceptPlanReply (server/src/jobs/planAccept.ts), after gateSharedScenariosLate and gateProjectCommandScenariosLast: for each scenario gateSharedScenariosLate moved, every path from (1) that the task it was moved from lists and its carrying task does not list is added to the carrying task's files, recorded as a plan_files_added event ("package.json added to task 2"); unmoved scenarios and paths the earlier task did not list are left to today's rules; inputs not mutated; (3) tests: the helper returns package.json for the four phrases and a bare file name in a menu phrase, not a scoped package argument; the rule adds package.json to the later task for a two-task plan shaped like j39xin's, nothing when the later task already lists it or the scenario was not moved; replaying server/fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json with the run's approved scenarios (from the run's saved job, .harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/jobs/) through acceptPlanReply gives a task carrying "Vite and React dependencies are declared with a dev script" that lists package.json, with a plan_files_added event; through the job API the same plan reply leaves that scenario on a task listing package.json. Unchanged (FR192 (4)): prompts, gateSharedScenariosLate's own result, placeScenariosWhereTheirFilesAre's moves, the whole-project step, the file guard, the split, the Python path; the plan replay keeps every accepted id and the red replay its score; the side issues (split unusable; runner not answering task questions) are not taken. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzt detail to .harness/archive/ (Cheap); T1 the checked-path helper and the moved-scenario file rule, with unit tests (e.g. new src/jobs/taskPlanCheckedFiles.test.ts) (Mid); T2 the j39xin plan-reply replay through acceptPlanReply and a job-API test (e.g. new src/http/jobsPlanCheckedFiles.test.ts) (Mid). Signals: none (production files server/src/jobs/settledCommandScenarios.ts or a new helper module, server/src/jobs/planAccept.ts; one outcome: a scenario's carrying task may edit the file it checks). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/settledCommandScenarios.test.ts src/jobs/settledCommandScenariosPackages.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptProjectCommand.test.ts` plus the new unit test files; group 2 `bun test src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts` plus the new job-API test file; group 3 `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR192. Traces to: FR192, AC191, FR170, FR177, FR190, FR137, FR150, FR70. Depends on: M63zzzu.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzv.md — RECORDED (C16 observed; mismatch: C16 defined only in decision D-M36-1, not under ## Components)

### Acceptance Criteria

- [x] **M63zzzv-AC1**: The new checked-path helper returns package.json for each of the four package.json check-menu phrases and a bare file name in a menu phrase's text, never a scoped package argument; scenarioFilePaths and givenFilePaths return exactly what they did; inputs are not mutated (AC191 (a), FR192 (1)).
- [x] **M63zzzv-AC2**: In acceptPlanReply, a scenario gateSharedScenariosLate moved off a task listing a file the scenario checks gets that file added to its carrying task with a plan_files_added event (e.g. "package.json added to task 2"); nothing is added when the carrying task already lists it or the scenario was not moved (AC191 (b), FR192 (2)).
- [x] **M63zzzv-AC3**: Replaying run j39xin's plan reply (server/fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json) with the run's approved scenarios through acceptPlanReply leaves "Vite and React dependencies are declared with a dev script" on a task whose files include package.json, with a plan_files_added event; through the job API the same plan reply gives the same (AC191 (c), FR192 (3)).
- [x] **M63zzzv-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, gateSharedScenariosLate's own result, placeScenariosWhereTheirFilesAre's moves, the whole-project step, the file guard, the split and the Python path unchanged; the plan replay keeps every accepted id and the red replay its score; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC191 (d), FR192 (4)).

### Baseline

62e3d530311ace3c0c66dd3208452af0b19e4db7 on m63zzzv-checked-file-carried

### Evidence

- T0 (Cheap haiku, attempt 1, PASS): commit ecc27673, M63zzzt detail archived to .harness/archive/M63zzzt.md; .harness/evidence/M63zzzv-T0-verifier.log.
- T1 (Mid sonnet, attempt 3, PASS; ORDINARY_IMPLEMENTATION): commit c1632f1c, checkedFilePaths in server/src/jobs/settledCommandScenarios.ts and carryCheckedFilesWithMovedScenarios in server/src/jobs/planAccept.ts; server/src/jobs/taskPlanCheckedFiles.test.ts; .harness/evidence/M63zzzv-T1-verifier.log (AC1, AC2).
- T2 (Mid sonnet, attempt 3, PASS; ORDINARY_IMPLEMENTATION): commit 3fc37810, server/src/jobs/planAcceptCheckedFilesReplay.test.ts (j39xin fixture: dev-script scenario on task 2 listing package.json, "package.json added to task 2") and server/src/http/jobsPlanCheckedFiles.test.ts (job API; fails at Baseline); .harness/evidence/M63zzzv-T2-verifier.log (AC2, AC3).
- T3 (Cheap haiku, attempt 1, PASS; evidence only): .harness/evidence/M63zzzv-T3-verifier.log - no existing test file or fixture in 62e3d530..HEAD, no removed expect line; taskPlan.ts, planProjectCommand.ts, taskPlanScenarioFiles.ts, file guard, prompts, Python path unchanged; split block untouched; settledCommandScenarios.ts +18/-0; replays identical at Baseline and HEAD. No made-up model answers edited (AC4).

### Validation

- `cd server && bun test src/jobs/taskPlanCheckedFiles.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/settledCommandScenariosPackages.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptProjectCommand.test.ts` - 71 pass, 0 fail.
- `cd server && bun test src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts` - 31 pass, 0 fail (~97s).
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` - 16 pass, 0 fail; plan accepted 40 of 89, 44 context incomplete; red good 9 of 13, fake 4 of 4, unlabelled 17 of 28; identical at Baseline.
- `cd server && bun run typecheck` - exit 0.

### Review

- Cycle 1 (2026-11-10): PASS. tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION (highest routed task T1/T2 Mid), diff 62e3d530..650b6bda (whole milestone). AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Re-run: group 1 71 pass, group 2 31 pass, group 3 16 pass (plan 40 of 89, red good 9/13 fake 4/4 unlabelled 17/28), typecheck exit 0. Logs: .harness/evidence/M63zzzv-review.log, .harness/evidence/M63zzzv-review-g2.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 2 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T07-02-53-766Z-j39xin, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): the diagnosis's rule "for each scenario" is narrowed to scenarios gateSharedScenariosLate moved, taking the file from the task it was moved off, so today's placement is unchanged elsewhere; the diagnosis's optional hardening of gateSharedScenariosLate is not taken (adding the file covers it).
- Seen in the run, not the cause: the split came back unusable twice and the job ended on a task_question the unattended runner does not answer; left for their own plans.
- Plan replay 'every accepted id' rests on planReplay.test.ts's gateLost check plus identical counts and rejection lines at Baseline and HEAD (output does not list accepted ids). The j39xin fixture is 'context incomplete' for contextFor (no project commands recorded), so the replay test builds the context by hand from the fixture's files and the TypeScript kit commands, as M63zzzt's nclx53 test does.
- .harness/milestones.md is ~3900 lines, far past the 400-line archiving threshold; one settled milestone (M63zzzt) was archived in T0. A bulk archive of older settled milestones is left for its own mechanical task.
