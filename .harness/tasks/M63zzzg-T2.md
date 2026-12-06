TASK M63zzzg-T2 — run the scenario-file placement on both plan-accept paths of the job runner, with job-API tests

Tier: Mid (sonnet). Routing: tier mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — wiring a settled pure helper into two existing call sites in a large file (server/src/jobs/jobs.ts) plus HTTP-level job tests built on existing scripted-model test patterns.

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (TypeScript, Bun; server code under server/). Branch m63zzzg-scenario-files-reachable; T1 is committed (201de8dd).

Settled by T1 (do not change): server/src/jobs/taskPlanScenarioFiles.ts exports
```ts
placeScenariosWhereTheirFilesAre(tasks: PlannedTask[], scenarios: readonly Pick<ProposedScenario,"name"|"given"|"when"|"then">[], worktree: string): { tasks: PlannedTask[]; moved: ScenarioMove[]; added: FileAdded[] }
scenarioMovedDetail(moved): string   // `Scenario "A" moved from task 1 to task 2 (it needs src/App.tsx); ...`
filesAddedDetail(added): string      // `src/extra.ts added to task 1; ...`
```

Goal:
In server/src/jobs/jobs.ts, on BOTH accept paths, insert the placement step AFTER gateSharedScenariosLate (and after its own plan_normalised event push, which stays as it is) and BEFORE fixPlaceholderAndTsconfig:
- Job plan accept path (~line 2834-2842, `if (accepted) { const gated = gateSharedScenariosLate(accepted.tasks); ... }`).
- Split accept path (~line 3178-3184, `if (into) { const gated = gateSharedScenariosLate(into); ... }`).
Write one small private helper beside fixPlaceholderAndTsconfig (~line 73), e.g.
`function placeScenariosByFiles(job: Job, tasks: PlannedTask[], worktree: string, at: string): PlannedTask[]`
that calls placeScenariosWhereTheirFilesAre(tasks, job.approved_scenarios?.proposal.scenarios ?? [], worktree), pushes ONE event `{ at, kind: "plan_normalised", detail: scenarioMovedDetail(moved) }` when moved is non-empty, and ONE event `{ at, kind: "plan_files_added", detail: filesAddedDetail(added) }` when added is non-empty, and returns the new tasks. (So on the plan path a plan could have two plan_normalised events: gateSharedScenariosLate's and this one — that is intended.) Then pass its result to fixPlaceholderAndTsconfig, and make sure job.plan.tasks / `into` end up as the final tasks. If "plan_files_added" must be added to an event-kind union type, add it next to "plan_tsconfig_added" wherever that kind is declared (find with grep). The order of events on the plan path must remain: plan_accepted, then gateSharedScenariosLate's plan_normalised (if any), then this step's events, then FR173's events.
A plan where every path is reachable must be unchanged and record no new event.

Relevant Requirements:
FR177 (5)-(6); AC176 (e)-(f). Read .harness/requirements.md lines 2820-2850 and 4264-4273.

Acceptance Criteria:
- M63zzzg-AC3: Through the job API, an accepted plan like el70k7's records a plan_normalised event naming the move and src/App.tsx with task 1 no longer carrying the scenarios, a plan with an unlisted path records plan_files_added with the path in the task's files, and an all-reachable plan records neither; the split accept path applies the same step (AC176 (e), FR177 (5)).
- M63zzzg-AC4 (part): no existing test's expect line changed or removed; server typecheck and the focused groups pass.

Tests required — new file server/src/http/jobsPlanScenarioFiles.test.ts, modelled on server/src/http/jobsPlanSharedScenario.test.ts (copy its harness/scripted-model setup; read it first; for the split case look at server/src/http/jobsSplitNewTest.test.ts / jobsSplitReset.test.ts for how a split is driven). Test names contain "M63zzzg-AC3":
1. el70k7 plan through the job API: approved scenarios "App renders a page header with a title" and "Entry point and App component files exist", each with a step quoting "src/App.tsx"; the model's plan reply has task 1 files ["index.html","src/main.tsx","tsconfig.json"] with both scenarios and task 2 files ["src/App.tsx","tsconfig.json"] with none (adjust so validatePlan accepts it — e.g. the project worktree must not already contain src/App.tsx). Assert: the job's events include a plan_normalised whose detail contains `moved from task 1 to task 2` and `src/App.tsx`; the stored plan's task 1 scenarios do not include either name; task 2 scenarios include both.
2. unlisted path: an approved scenario on task 1 naming a path (e.g. "src/extra.ts") no task lists and the worktree lacks → a plan_files_added event whose detail contains `src/extra.ts`, and the stored plan's task 1 files include "src/extra.ts".
3. all reachable: every scenario path is in its own task's files → no plan_normalised and no plan_files_added event from this step (assert neither kind appears, choosing a plan where gateSharedScenariosLate also moves nothing), plan tasks as replied.
4. split path: a failing task gets split by the scripted planner into sub-tasks where sub-task 1 carries a scenario naming a file only sub-task 2 lists (both files among the failing task's files) → after the split is accepted, a plan_normalised event naming the move appears and the scenario sits on the later sub-task. If driving a full split through the API is impractical, explain why in your return and cover the split path with the closest existing split-test pattern instead; do not skip it silently.

Relevant Files:
- server/src/jobs/jobs.ts (lines ~60-82 helpers; ~2805-2860 plan accept; ~3150-3200 split accept)
- server/src/jobs/taskPlanScenarioFiles.ts (T1; do not change)
- server/src/http/jobsPlanSharedScenario.test.ts, server/src/http/jobsPlanPlaceholderTsconfig.test.ts, server/src/http/jobsSplitNewTest.test.ts, server/src/http/jobsSplitReset.test.ts (patterns; do not change)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlanScenarioFiles.test.ts (new)
- the single file declaring job event kinds, ONLY if plan_files_added must be added to a type union (name it in your return)

Constraints:
- Red -> Green -> Refactor: write the new test file first and see it fail, then wire.
- Unchanged: every prompt, validatePlan, gateSharedScenariosLate, the file guard, givenFilePaths, the scenarios check, T1's files. No existing test file may be modified. No new dependencies.
- Never git stash/reset --hard/checkout -- <path>/restore/clean; others' uncommitted changes exist in the tree — leave them alone. Do not commit. Do not touch .harness/ except your evidence log. Never push; never switch branch. Never contact 127.0.0.1:7789 (tests must use their own in-process server/ports as the existing tests do); never use launchctl; do not start the fix-loop driver. Never copy tokens anywhere.
- Run each test group once in the foreground; never background a command; no polling loops; no full suite.

Tests (foreground, run each line separately from server/):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsChangedFiles.test.ts src/http/jobsProgressFields.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each group's pass/fail counts)
- Unresolved issues
