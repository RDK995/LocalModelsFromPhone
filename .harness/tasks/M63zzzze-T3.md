TASK (drafted at handoff by the continuation-1 orchestrator; the next orchestrator reviews and finalises it before dispatch)

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "refused-edit backstop in workTask/climbLadder, sharing T2's redGoBacks flag, with a job-API test using the fake model".

Goal:
FR201 (3): when a red/green task's green loop would end on the loop guard, or the fresh retry (the attempt after task_retry_fresh, ladder attempt 3) fails at green, and during that attempt at least one worker edit to the protected test file was refused (workerTurn.ts:134 `Rejected: "<path>" is not one of this task's files`, or a taskGuards.ts:98 violation for the test file), the task goes back to red once per task instead: one `red_test_send_back` event (`task N: <test file> could not be passed and the worker asked to change it; the test goes back to red`), the same go-back steps as the T2 isolation clash (unprotect, resetJobWorktree, remove test file, ctx.redTests/clashMemory delete, fresh red stage), feedback with the last unit failure (first lines) and a line saying red may change an earlier task's assertion when this task's goal overturns it while the frozen scenarios stay as they are; before any split or task question, no ladder attempt used. Shares `ctx.redGoBacks` with the isolation clash (at most one of the two per task) and never after an FR200 (2) clash (`ctx.scenarioClashes`). Without a refused edit to the protected test the loop guard path is unchanged.

Relevant Requirements: FR201 (3)-(5) requirements.md 3755-3798; AC200 (d) 5437-5444; criterion M63zzzze-AC3 in .harness/milestones.md.

Design notes (orchestrator's, to confirm against the code):
- jobs.ts workTask: track `refusedTestEdit` per attempt (green stage, edit path === testFile rejected). The loop guard exit is ~3620 (`kind: "loop_guard"` then `return failed(...)`); the turn-cap exit ~3629. Preferred: at the loop guard exit, if redTest && refusedTestEdit && !redGoBacks && !scenarioClashes: do the go-back in place and continue the loop in red (reset the loop-guard history if needed so it does not fire again immediately; the loop guard's own rules unchanged). For the fresh-retry case (attempt 3 ending at green by turn cap or failure), either flag the AttemptFailure (e.g. `sendBack`) and handle it in climbLadder before the FR71 locked-check rung and the split, re-running workTask without counting a ladder attempt, or handle it in workTask - choose the simplest that keeps the attempt number unchanged in task_stages.
- Before coding, grep src/jobs/*.test.ts and src/http/*.test.ts for job-API tests where a protected red test's refused edits are followed by loop_guard or a task question (e.g. jobsLoopGuards.test.ts, jobsRedGreen.test.ts); any existing expect line that would change is a stop: report it, do not edit.

Files Allowed To Change: server/src/jobs/jobs.ts; server/src/http/jobsRedSendBack.test.ts (new).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedSendBack.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsLoopGuards.test.ts src/http/jobsLadder.test.ts src/http/jobsRedCrash.test.ts src/http/jobsCheckOnlyTask.test.ts && bun test src/jobs/redIsolation.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/taskRedGreenClimbing.test.ts && bun run typecheck

Constraints, Return: as in .harness/tasks/M63zzzze-T2.md.
