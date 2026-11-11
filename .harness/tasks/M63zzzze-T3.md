TASK M63zzzze-T3 (drafted at handoff; checked against the code and finalised by continuation 2, 2026-11-11)

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "refused-edit backstop in workTask/climbLadder, sharing T2's redGoBacks flag, with a job-API test using the fake model".

Goal:
FR201 (3): when a red/green task's green loop would end on the loop guard, or the fresh retry (the attempt after task_retry_fresh, ladder attempt 3) fails at green, and during that attempt at least one worker edit to the protected test file was refused (workerTurn.ts:134 `Rejected: "<path>" is not one of this task's files`, or a taskGuards.ts:98 violation for the test file), the task goes back to red once per task instead: one `red_test_send_back` event (`task N: <test file> could not be passed and the worker asked to change it; the test goes back to red`), the same go-back steps as the T2 isolation clash (unprotect, resetJobWorktree, remove test file, ctx.redTests/clashMemory delete, fresh red stage), feedback with the last unit failure (first lines) and a line saying red may change an earlier task's assertion when this task's goal overturns it while the frozen scenarios stay as they are; before any split or task question, no ladder attempt used. Shares `ctx.redGoBacks` with the isolation clash (at most one of the two per task) and never after an FR200 (2) clash (`ctx.scenarioClashes`). Without a refused edit to the protected test the loop guard path is unchanged.

Relevant Requirements: FR201 (3)-(5) requirements.md 3755-3798; AC200 (d) 5437-5444; criterion M63zzzze-AC3 in .harness/milestones.md.

Code pointers (checked by continuation 2 at f91c816f; line numbers approximate):
- jobs.ts workTask starts 3287 (returns true | "budget" | AttemptFailure). Loop guard exit 3619-3624 (detectLoop(history); loop_guard event; `return failed(...)`); turn-cap exit 3629.
- T2's isolation go-back: call at 3597, inline block 3598-3609 (red_test_isolation_clash event, protected_tests filter, resetJobWorktree, rmSync test file, ctx.redTests.delete, ctx.clashMemory.delete, redTest = null, stage = "red", feedback). isolationClash 3679-3708 adds ctx.redGoBacks at 3706. RunContext 460-480 (scenarioClashes 474, isolationMemory 476, redGoBacks 478); initialised ~2665.
- climbLadder 2871; task_retry_fresh emitted at 2930 inside `if (n === 2)`; after attempt 3 fails: FR71 locked-check rung at 2934 (`n === 3 ? sameLockedScenario(...)`), split at 2942-2958. AttemptFailure interface 311-322.
- Refused edits: workerTurn.ts:134 applyEdit returns { ok: false, text: `Rejected: "<path>" is not one of this task's files (...)` } - a return value, fed back via `feedback = result.text` at jobs.ts ~3795 (work loop) and ~3423. taskGuards.ts:98 violation `<p> was changed but is not one of this task's files (...); the change was undone.`, recorded as a guard check at jobs.ts ~3868 / ~4216.
- Existing tests that mention both the rejection text and loop_guard: src/http/jobsRedGreen.test.ts (also jobsPackages.test.ts, jobsWorkerActions.test.ts mention the rejection text; jobsLoopGuards.test.ts mentions loop_guard). Read them first: if any existing test has a protected red test whose edit is refused and then reaches loop_guard / a failed fresh retry / a split / a task question, and its expect lines would change under the backstop, STOP and report it (Result FAIL with the test name and line) - do not edit it.

Design notes (orchestrator's):
- jobs.ts workTask: track `refusedTestEdit` per attempt (green stage, edit path === testFile rejected). The loop guard exit is ~3620 (`kind: "loop_guard"` then `return failed(...)`); the turn-cap exit ~3629. Preferred: at the loop guard exit, if redTest && refusedTestEdit && !redGoBacks && !scenarioClashes: do the go-back in place and continue the loop in red (reset the loop-guard history if needed so it does not fire again immediately; the loop guard's own rules unchanged). For the fresh-retry case (attempt 3 ending at green by turn cap or failure), either flag the AttemptFailure (e.g. `sendBack`) and handle it in climbLadder before the FR71 locked-check rung and the split, re-running workTask without counting a ladder attempt, or handle it in workTask - choose the simplest that keeps the attempt number unchanged in task_stages.
- Before coding, grep src/jobs/*.test.ts and src/http/*.test.ts for job-API tests where a protected red test's refused edits are followed by loop_guard or a task question (e.g. jobsLoopGuards.test.ts, jobsRedGreen.test.ts); any existing expect line that would change is a stop: report it, do not edit.

Files Allowed To Change: server/src/jobs/jobs.ts; server/src/http/jobsRedSendBack.test.ts (new).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedSendBack.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsLoopGuards.test.ts src/http/jobsLadder.test.ts src/http/jobsRedCrash.test.ts src/http/jobsCheckOnlyTask.test.ts && bun test src/http/jobsWorkerActions.test.ts src/http/jobsPackages.test.ts && bun test src/jobs/redIsolation.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/taskRedGreenClimbing.test.ts && bun run typecheck

Constraints:
- Follow existing repository patterns. No new dependencies. No prompt or schema text changes. Factoring T2's inline go-back into a small shared helper is fine if the red_test_isolation_clash texts and behaviour stay identical.
- Do not weaken tests: do not edit existing test files; do not change or remove any existing expect line. src/http/jobsRedScenariosClash.test.ts and src/http/jobsRedIsolationClash.test.ts must pass unmodified.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work; untracked files you did not create (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) and anything under .harness/ are not yours - leave them.
- Never push; never contact 127.0.0.1:7789 (the owner's real server); never use launchctl; never copy tokens anywhere.
- Run tests only in the foreground, at most ~8 files per bun test run; never the full suite; never background a command; no sleep/poll loops.

Acceptance (what done looks like), all through the job API with the fake model in the new src/http/jobsRedSendBack.test.ts:
(a) refused edit to the protected test + loop guard -> exactly one red_test_send_back event with the stated text, test leaves protected_tests, a fresh red stage whose worker feedback contains the last unit failure's first lines and the earlier-assertion line; no task_split / task question / extra ladder attempt before it;
(b) separately, refused edit during the fresh retry (attempt 3) which then fails at green -> one red_test_send_back, before the FR71 locked-check rung and the split, attempt number not advanced;
(c) loop guard without any refused edit to the protected test -> today's path (no red_test_send_back);
(d) after a red_test_isolation_clash in the task, a later refused-edit + loop guard takes today's path (no red_test_send_back);
(e) after an FR200 (2) red_test_scenarios_clash in the task, no red_test_send_back.

Return:
- Summary (where the backstop is checked in workTask and climbLadder; whether the go-back was factored into a helper)
- Files changed
- Tests run
- Test result (pass/fail counts per run)
- Unresolved issues
