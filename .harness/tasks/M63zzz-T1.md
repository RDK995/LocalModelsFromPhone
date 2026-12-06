TASK M63zzz-T1

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "small isolated pure function with stated input/output plus its unit tests"

Goal:
Add a pure exported function `gateSharedScenariosLate(tasks: PlannedTask[]): { tasks: PlannedTask[]; moved: { scenario: string; from: number; to: number }[] }`
to server/src/jobs/taskPlan.ts. For each task i (0-based index in the list) and each scenario name S in task i's `scenarios`:
remove S from task i when some LATER task j (j > i) also lists S AND tasks i and j share no file (no path in both `files` lists).
The last task naming S always keeps it, so every scenario named anywhere in the input is still named by some task in the output.
Two tasks that share a file both keep S. `moved` has one entry per removal; `from` and `to` are 1-based task numbers, `to` being the
LAST task that names S (the one it finally runs on). Do not mutate the input (return new task objects / arrays; other fields copied unchanged).
A plan with no shared scenario comes back with equal tasks and `moved: []`.
Decision rule detail: for task i and S, look at every later task j that names S; if ANY such j shares no file with i, remove S from i.
(If all later tasks naming S share a file with i, keep S on i.)

Relevant Requirements:
FR170 (1), (3), AC169 (a), (b) in .harness/requirements.md (grep -n 'FR170\|AC169').

Acceptance Criteria:
- M63zzz-AC1 (function half): given task 2 files ["index.html"] and task 3 files ["src/main.tsx", "src/App.tsx"] both naming scenario S
  (with a task 1 that does not name S), returns task 2 scenarios [] and task 3 scenarios ["S"] and moved [{scenario:"S", from:2, to:3}];
  planChecks (server/src/jobs/taskChecks.ts) for the returned task 2 yields no scenarios check, and for task 3 still yields a check running S.
  Read planChecks' signature and taskChecks.test.ts to call it correctly.
- M63zzz-AC2: two tasks sharing a file and both naming S both keep S, moved []; a plan with no shared scenario comes back unchanged (deep-equal), moved [];
  every scenario named in the input is still named by some task in the output (assert for each test plan).

Relevant Files:
- server/src/jobs/taskPlan.ts (PlannedTask at ~line 10; validatePlan ~line 118 - DO NOT change validatePlan)
- server/src/jobs/taskChecks.ts (planChecks ~line 70 - DO NOT change)
- server/src/jobs/taskPlan.test.ts, server/src/jobs/taskChecks.test.ts (patterns only - DO NOT change)

Files Allowed To Change:
- server/src/jobs/taskPlan.ts (add the function only)
- server/src/jobs/taskPlanSharedScenario.test.ts (new)

Constraints:
- Follow existing repository patterns (bun test; look at taskPlan.test.ts imports).
- Do not change unrelated behaviour; validatePlan and planChecks unchanged; no existing test file changed.
- Do not introduce dependencies. Do not weaken tests.
- Red -> Green -> Refactor: write the test first and see it fail, then implement.
- Focused tests only. NEVER run the full server suite, never background a command, no sleep/poll loops.
- Never touch the real server at 127.0.0.1:7789, never launchctl. Never git stash / reset / restore / checkout -- / clean. Do not commit (the orchestrator commits).

Tests:
cd server && bun test src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlan.test.ts src/jobs/taskChecks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
