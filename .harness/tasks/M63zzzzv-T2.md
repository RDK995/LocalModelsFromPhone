TASK M63zzzzv-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new post-placement scenario rule in the split acceptance path, with a fixture replay and a job-API test)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzv-rules.txt first and follow it exactly. The owner OK in it does NOT apply to this task: no existing assertion may change here.

Goal:
FR218 (2): in acceptPlanReply SPLIT mode only, after the existing scenario gates and placement, (a) a scenario that more than one sub-task names stays only on the LAST sub-task naming it; (b) a scenario on a sub-task whose steps name (as a `{string}` value) one of the failing (parent) task's files that this sub-task and no earlier sub-task lists, while a later sub-task lists it, moves to the last such later sub-task — whether or not that file exists on disk at split time (the split resets the worktree to the last commit). One `plan_scenarios_moved` event whose detail is the moves joined by "; ", each `Scenario "<name>" moved from task N to task M` (1-based). Plan mode unchanged.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4430-4466 (FR218; item (2) and (3) are yours; (1) is another task's) and lines 6242-6249 (AC217).
- Milestone: .harness/milestones.md section `## M63zzzzv` (AC3, AC4).

Where (server/src/jobs/planAccept.ts, ~lines 253-293):
- Insert the new step right after the placement block (placeScenariosWhereTheirFilesAre and its plan_path_refused event) and before giveNewScenariosTheirCheckedFiles, so a moved scenario's checked files are then given to its new task by the existing fill; guard it with `ctx.mode === "split"`. (Interpretation recorded by the orchestrator: FR218 says "after the existing scenario gates and placement"; this is the earliest point satisfying that, and it is before the last tidy.) Put the rule itself in a small exported pure function (in planAccept.ts or a new server/src/jobs/splitScenarioPlace.ts) taking the tasks, the approved scenarios and the parent task files, returning { tasks, moved }.
- For (b), reuse scenarioFilePaths + projectPath + pathKey the way server/src/jobs/taskPlanScenarioFiles.ts:48-51 does to get a scenario's file paths; only paths that are among ctx.parentTaskFiles count. Do (a) first, then (b) on the result. A scenario not found among approvedScenarios is left where (a) put it.
- A sub-task left with no scenarios is fine: it runs with its unit test command only, as a split task with no scenarios does today (confirm in jobs.ts split handling ~3089/~3349 that nothing rejects an empty scenarios list in split mode; if something does, report it rather than change it).

Acceptance Criteria:
- AC1: New test file server/src/jobs/planAcceptSplitScenarios.test.ts replays fixture server/fixtures/plan-replies/replies/2026-11-12T15-25-06-342Z-ihrhde__933708ab__split-1.json (fields reply, context.approved_scenarios, context.approved_scenario_names, context.parent_task.files, context.files, context.task_rule, context.language) through acceptPlanReply in split mode. Note planReplay.ts contextFor marks this fixture "context incomplete" (missing "project commands"); build the context yourself the same way contextFor does (TYPESCRIPT_COMMANDS etc.) but without that guard. Expect ok, sub-task 1 (package.json) scenarios [] and sub-task 2 all three, and exactly one plan_scenarios_moved event naming each of the three moves from task 1 to task 2 — both with files.exists saying src/word-count.ts is absent AND present on disk. Write it first and show it failing (red) before the code change.
- AC2: further unit cases: rule (b) moves a scenario whose steps name a later sub-task's parent file when no scenario is shared; a split where nothing is shared or misplaced has no plan_scenarios_moved event; plan mode with a reply that names the same scenario on two tasks is handled exactly as before (no plan_scenarios_moved event; same tasks as at baseline — compare against the existing plan-mode behaviour, not a new expectation you invent).
- AC3: job-API test (new file server/src/http/jobsSplitNoScenarios.test.ts, modelled on server/src/http/jobsSplitReset.test.ts or jobsSplitNewTest.test.ts and their scripted model replies): a split whose reply names the same scenario on both sub-tasks leaves sub-task 1 with no scenarios; the job records plan_scenarios_moved; sub-task 1 runs its unit test command only (no scenario run for it) and the job carries on to sub-task 2. Keep the test bounded (timeouts like the neighbours).
- AC4: all Tests below pass; no existing test assertion changed; typecheck exit 0; plan replay keeps every accepted id.

Relevant Files:
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlanScenarioFiles.ts (scenarioFilePaths usage, placeScenariosWhereTheirFilesAre)
- server/src/jobs/taskPlan.ts (gateSharedScenariosLate ~265)
- server/src/jobs/planReplay.ts (contextFor)
- server/src/jobs/jobs.ts (split path ~3089, ~3349; read only)
- server/src/http/jobsSplitReset.test.ts, jobsSplitNewTest.test.ts, jobsPlanSharedScenario.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/planAccept.ts
- server/src/jobs/splitScenarioPlace.ts (new, optional)
- server/src/jobs/planAcceptSplitScenarios.test.ts (new)
- server/src/http/jobsSplitNoScenarios.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No existing test file changes.
- Unchanged: every prompt and schema, the split prompt and retry count, plan-mode gates (FR172, FR190, FR199).
- Another worker (T1) is editing server/src/jobs/redCrash.ts, redEditCheck.ts and their tests at the same time; do not touch them.

Tests:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planAcceptSplitScenarios.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/taskPlanScenarioFiles.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitNoScenarios.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck`

Return:
- Summary; Files changed; Tests run with pass/fail counts and exit statuses; replay score lines verbatim (baseline: plan `accepted 40 of 175, 130 context incomplete`; red `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete`); red-before-green evidence; Unresolved issues; Terminal status PASS/FAIL/BLOCKED/CONTINUE.
