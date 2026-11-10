## M63zzzx — In a red/green job, a plan task that only edits test files is not turned down for having no separate test file

Status: DONE

### Outcome

FR194 (AC193). Fix loop round 4's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T09-15-42-004Z-3eoj75, diagnosis `.harness/evidence/e2e/2026-11-10T09-15-42-004Z-3eoj75/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 253197be ("Add text input, submit button, and basic stylesheet") was turned down three times at planning (09:36:27, 09:36:36, 09:36:43) and became stuck, pausing the feature; every rejection was "Task N has no test_file" for a task whose files are only existing test files (src/main.test.tsx, index.test.ts). The model answers in PLAN_FORM_SCHEMA (server/src/jobs/taskPlan.ts), which has no test_file; derivePlanFields / fillRedGreenTestFiles (server/src/jobs/taskPlanDerive.ts, server/src/jobs/taskPlanFillTestFile.ts) derive it from the task's first non-test file, so a test-only task gets none, and validatePlan's red/green check (server/src/jobs/taskPlan.ts, `if (opts.redGreen && !isConfigOnlyTask(task.files))`) rejects it with a field the model cannot send. Fix (FR194 (1)-(3)): (1) in validatePlan, the red/green test_file check applies only when the task is neither config-only nor made only of test files (`!task.files.every(isTestFile)`); every other check still applies to test-only tasks, including the "a test added after its code cannot fail first" rule, the unit-command checks and the "test file must exist or be one of the task's files" check; (2) derivation unchanged: a test-only task gets no test_file and a missing or refused command stays "" (M63zzzj-AC179b), which runs the project's unit command at check time (M63zzy); with no test_file it takes no red stage (taskRedGreen.ts); (3) tests: validatePlan with redGreen true accepts a test-only task on existing test files with no test_file after a source task, still rejects a source task with no test_file, still rejects a new test-only task after its code ("cannot fail first"); replaying server/fixtures/plan-replies/replies/2026-11-10T09-15-42-004Z-3eoj75__253197be__plan-{1,2,3}.json through derivePlanFields + validatePlan (or acceptPlanReply) with redGreen true in a context built by hand from the fixture (the fixtures are "context incomplete" for project commands, so the TypeScript kit commands are used, as the j39xin and nclx53 replays do) gives no reason naming test_file, and the plan is accepted where its test files are in the fixture's files. Unchanged (FR194 (4)): every prompt and schema, plan derivation, the red stage, the plan retry count; diagnosis option 2 (merging a test-only task into a source task) and rewording other test_file reasons are not taken; the plan replay keeps every accepted id and the red replay its score. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzv detail to .harness/archive/ (Cheap); T1 the validatePlan change with unit tests (e.g. new src/jobs/taskPlanTestOnlyRedGreen.test.ts) (Mid); T2 the 3eoj75 plan-reply replay (e.g. new src/jobs/planAcceptTestOnlyReplay.test.ts) (Mid); T3 AC4 evidence (Cheap). Signals: none (one production file, server/src/jobs/taskPlan.ts; one outcome: a test-only plan task in a red/green job can be accepted). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/taskPlan.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/planAccept.test.ts` plus the new unit test files; group 2 `bun test src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsRedGreen.test.ts`; group 3 `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR194. Traces to: FR194, AC193, FR118, FR178, FR179, FR180, FR137, FR150, FR70. Depends on: M63zzzw.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzx.md — RECORDED; 2 claim mismatches (14 untracked files outside the milestone's commits; C16 defined only in D-M36-1, absent from the Components section)

### Acceptance Criteria

- [x] **M63zzzx-AC1**: validatePlan with redGreen true accepts a task whose files are all existing test files and that has no test_file (after a source task); a source task with no test_file is still rejected; a new test-only task placed after its code is still rejected with "a test added after its code cannot fail first"; config-only tasks behave as before (AC193 (a), FR194 (1)).
- [x] **M63zzzx-AC2**: Replaying run 3eoj75's three plan replies (server/fixtures/plan-replies/replies/2026-11-10T09-15-42-004Z-3eoj75__253197be__plan-{1,2,3}.json) through derive + validate with redGreen true in a hand-built context gives no reason naming test_file, and each is accepted where its test files are in the fixture's files (AC193 (b), FR194 (3)).
- [x] **M63zzzx-AC3**: Plan derivation is unchanged: a test-only task gets no derived test_file and a missing command stays ""; prompts, PLAN_FORM_SCHEMA and RED_GREEN_PLAN_SCHEMA, the red stage and the plan retry count are unchanged (AC193 (c), FR194 (2), (4)).
- [x] **M63zzzx-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; the plan replay keeps every accepted id and the red replay its score; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC193 (c), FR194 (4)).

### Baseline

8f7aef6bde0a2d0d302d6780dab2ae958aea3efe on m63zzzx-test-only-task-test-file

### Evidence

- T1 — validatePlan red/green test_file check skipped for test-only tasks: Mid (sonnet), attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Commit a0724e68. Worker `.harness/evidence/M63zzzx-T1-worker.log`, verifier `.harness/evidence/M63zzzx-T1-verifier.log`. Red (6 of 9 new tests failing before the change) is the worker's claim, not re-run by the verifier.
- M63zzzx-AC1: taskPlanTestOnlyRedGreen.test.ts (a)-(d) pass (verifier log); commit a0724e68
- M63zzzx-AC2: taskPlanTestOnlyRedGreen.test.ts (e) loads the three 3eoj75 plan-{1,2,3} fixtures, each ok: true and no reason containing test_file (verifier log)
- M63zzzx-AC3: git diff 955924b0 on taskPlanDerive.ts, taskPlanFillTestFile.ts, taskRedGreen.ts, schemas/prompts empty; taskPlanDerive/taskPlanFillTestFile/taskChecksBlankUnit tests pass unchanged (verifier log)
- M63zzzx-AC4: no existing test file changed (server diff: taskPlan.ts + new test file only); no made-up model answer edits; planReplay + redReplay 16/0; typecheck exit 0; 7-file group 126/0 (verifier log)
- Made-up model answer edits: none. Existing test files changed: none.

### Validation

- `cd server && bun test src/jobs/taskPlanTestOnlyRedGreen.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/taskChecksBlankUnit.test.ts` — 126 pass, 0 fail, exit 0
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` — 16 pass, 0 fail, exit 0
- `cd server && bun run typecheck` — exit 0

### Review

- Cycle 1: PASS (reviewer tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: only task T1, routed Mid; whole-milestone scope, diff range 8f7aef6b..85f0c310; every criterion graded: AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; no report written; validation re-run in .harness/evidence/M63zzzx-review.log: jobs unit group 122/0, planReplay+redReplay 16/0, jobsPlanRedGreen+jobsPlanTestOnlyTask+jobsRedGreen 19/0, typecheck no errors)

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 4 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T09-15-42-004Z-3eoj75, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): only the diagnosis's fix (1) is taken; deriving a test-only task's command from its own files is not taken because it would change an existing expected "" (taskPlanDerive.test.ts, M63zzzj-AC179b, missing command becomes ""), and the blank command already runs the project's unit command (M63zzy); option (2) (merging a test-only task into its source task) and rewording other validatePlan reasons that name test_file are left for their own plans.
- The three 3eoj75 plan-reply fixtures and the job a8596e68 plan-1 / red-test fixtures are committed with this plan; they replay as "context incomplete" (no project commands recorded).
- Archived M63zzzv detail to .harness/archive/M63zzzv.md at the open of this phase (milestones.md 3994 -> 3947 lines; 59-line block replaced by a 12-line stub; archive 58 lines, trailing blank dropped). File stays above 400 lines: it is made of ~300 archive stubs plus M63zzzw (most recently settled), M63zzzx (active) and M64 (BLOCKED), none archivable.

