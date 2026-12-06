TASK M63zzz-T2

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wire a settled pure function into two jobs-service code paths and add a stub-model service test"

Goal:
In server/src/jobs/jobs.ts apply `gateSharedScenariosLate` (already exported from server/src/jobs/taskPlan.ts by task T1; signature
`(tasks: PlannedTask[]) => { tasks: PlannedTask[]; moved: { scenario: string; from: number; to: number }[] }`, `from`/`to` 1-based) at two places:
1. Accepted job plan (~line 2788-2792, `if (accepted) { job.plan = { at, tasks: accepted.tasks }; job.events.push({ ... "plan_accepted" ... }); this.save(job); ...}`):
   save `job.plan.tasks` as the normalised tasks. When `moved` is non-empty, push exactly ONE job event
   `{ at, kind: "plan_normalised", detail }` after plan_accepted, where detail names each moved scenario and the task it now runs on,
   e.g. `"Scenario \"S\" moved from task 2 to task 3"` joined with "; " for several. When nothing moved, push no plan_normalised event.
2. Accepted split plan (~line 3112-3130, `into = checked.plan.tasks` ... `this.save(job); if (into) return into;`): normalise `into`
   before it is returned (the returned/used subtasks carry the normalised scenarios), and push the same single plan_normalised event
   onto job.events before the `this.save(job)` only when something moved. Task numbers in the split detail are the split's own 1-based numbers.
Unchanged: validatePlan and the plan object it returns, planChecks, the final full scenarios run, plans already saved on existing jobs, every prompt.

Relevant Requirements:
FR170 (2), AC169 (c) in .harness/requirements.md (grep -n 'FR170\|AC169').

Acceptance Criteria:
- M63zzz-AC3: Through the jobs service with a stub model (see test patterns below): (a) an accepted job plan holding a disjoint pair that share S
  (e.g. task 1 files ["index.html"], task 2 files ["src/main.tsx"], both naming S) is saved with S only on the later task and the job has exactly one
  plan_normalised event whose detail names S; (b) an accepted split plan holding such a disjoint pair is used with S only on the later subtask and
  exactly one plan_normalised event naming S is recorded; (c) a plan where nothing moves records no plan_normalised event.
  For (b) the split's subtask files must be a subset of the failing task's files (split rule), so the failing task needs 2 files and the split gives each subtask one.

Relevant Files:
- server/src/jobs/jobs.ts (the two places above)
- server/src/jobs/taskPlan.ts (gateSharedScenariosLate - DO NOT change)
- Test patterns with stub model replies: server/src/http/jobsPlanThirdAttempt.test.ts (plan), server/src/http/jobsSplitNewTest.test.ts and
  server/src/http/jobsLadder.test.ts (split). Copy their harness setup; do not modify them.
- Existing tests that must stay green unchanged: src/http/jobsStop.test.ts, src/http/jobsRestart.test.ts (their plans have shoutTask src/greet.ts and
  farewellTask src/bye.ts both naming "Shout at Ann", so task 1 will now lose that scenario; they are expected to still pass), scripts/m51-live-jobs.test.ts.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlanSharedScenario.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- No existing test file may change. If an existing test fails because of this change, STOP and report it (file:line, the failing expect) in Unresolved issues with result FAIL/BLOCKED - do not edit it.
- Red -> Green -> Refactor: write the new test first and see it fail, then implement.
- Focused tests only, foreground. NEVER run the full server suite, never background a command, no sleep/poll loops.
- Never touch the real server at 127.0.0.1:7789, never launchctl. Never git stash / reset / restore / checkout -- / clean. Do not commit.

Tests:
cd server && bun test src/http/jobsPlanSharedScenario.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlan.test.ts src/jobs/taskChecks.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts src/http/jobsPlanThirdAttempt.test.ts && bun test scripts/m51-live-jobs.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
