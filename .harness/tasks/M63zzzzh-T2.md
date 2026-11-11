TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new step in the plan accept pipeline, with fixture-based replay and existing job-API tests that assert plan files".

Goal:
FR204 (2): in `acceptPlanReply` (/Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/planAccept.ts, ~line 130-215), after the placement step (`placeScenariosWhereTheirFilesAre`, ~line 200-206) and before `setPlaceholderTestFiles` (~line 207): for each approved scenario labelled "new" (see how ctx.approvedScenarios carries labels, and how existing steps such as foldKeepsWorkingOnlyTasks / carryCheckedFilesWithMovedScenarios read them), take every path from `checkedFilePaths(scenario)` (server/src/jobs/settledCommandScenarios.ts, already imported), make it canonical with `projectPath` (skip a refused path, i.e. result not ok), and add it to the `files` of the LAST task carrying that scenario (in placed.tasks) when that task does not already list it (compare with `pathKey`) — even when the file already exists or an earlier task lists it. When anything was added, push exactly one `{ kind: "plan_files_added", detail: filesAddedDetail(added) }` event (the FileAdded shape from taskPlanScenarioFiles.ts). Scenarios labelled "keeps_working" add nothing. A scenario on no task adds nothing. Put the step in a small exported pure helper (e.g. `giveNewScenariosTheirCheckedFiles` in planAccept.ts or a new file server/src/jobs/planNewScenarioFiles.ts) so it is unit-testable.

Unchanged: every prompt and schema, validatePlan, the split mode reasons, the FR192 (2) carry step and the FR191 placement step themselves, the other events.

Acceptance Criteria (M63zzzzh-AC3 in .harness/milestones.md section "## M63zzzzh"; FR204 (2), (4) in .harness/requirements.md lines 3866-3900):
- New test file server/src/jobs/planAcceptNewScenarioFiles.test.ts, written first and seen failing (red), then passing (green):
  (a) Replay: the committed plan reply server/fixtures/plan-replies/replies/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__plan-1.json, with its approved scenarios (look at the fixture's fields and at how server/src/jobs/planAcceptCheckedFilesReplay.test.ts and server/src/jobs/planReplay.ts build a PlanAcceptContext from a fixture), through acceptPlanReply gives ok true, task 3's files contain "package.json", and exactly one plan_files_added event whose detail names package.json (and task 3). If the fixture lacks what is needed to build the context, report it rather than inventing data.
  (b) A made-up plan: a "new" scenario whose checked file (e.g. a scenario step `package.json has the script "dev"`) is listed by an earlier task and exists still gets that file added to its carrying task.
  (c) A "keeps_working" scenario with the same checked file adds nothing and no plan_files_added event from this step.
- Existing tests' assertions unchanged. If an existing test fails because of the new step (e.g. a job-API test that asserts a task's exact files list), STOP and report the test, the failing expect and the actual value; do not change any existing expect line. An existing test's made-up model answer may be edited only if its assertions stay exactly unchanged (owner's standing class-level OK) — list every such edit in your return.

Relevant Files:
- server/src/jobs/planAccept.ts (change)
- server/src/jobs/taskPlanScenarioFiles.ts (filesAddedDetail, FileAdded; read only unless a tiny export is needed)
- server/src/jobs/settledCommandScenarios.ts (checkedFilePaths; read only)
- server/src/jobs/projectPath.ts (projectPath, pathKey; read only)
- server/src/jobs/planAcceptCheckedFilesReplay.test.ts, planReplay.ts, planReplay.test.ts (patterns)
- Diagnosis: .harness/evidence/e2e/2026-11-11T08-06-04-160Z-dv17lz/diagnosis.md (part 2)

Files Allowed To Change:
- server/src/jobs/planAccept.ts
- server/src/jobs/planNewScenarioFiles.ts (new, optional)
- server/src/jobs/planAcceptNewScenarioFiles.test.ts (new)

Constraints:
- Do not edit any existing test file (other than a made-up model answer with assertions unchanged, listed), any fixture, any prompt or schema file.
- If the plan replay (planReplay.test.ts) stops accepting an id it accepted before, STOP and report.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean, push). Never discard uncommitted work; others' uncommitted files are not yours.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you need none); 127.0.0.1:7799 is a test server. Never copy tokens anywhere.
- Run each test command once in the foreground with a timeout (the src/http group is slow: use a 600000 ms timeout); never background; no sleep/poll loops; no full test suite; at most ~8 files per bun test run.
- Another worker is editing server/src/jobs/redPaths.ts and adding redClimbingAlias test files at the same time; typecheck errors located only in those files are not yours — report them, do not fix them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts && bun test src/jobs/taskPlanScenarioFiles.test.ts src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts && bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Made-up model answer edits (list, or "none")
- Unresolved issues
