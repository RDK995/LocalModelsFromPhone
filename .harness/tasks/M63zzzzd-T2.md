TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "bounded change to the red/green green loop in jobs.ts with a job-API test using the fake model".

Goal:
In a red/green task, when the protected red test and the frozen scenarios cannot both pass (the unit check fails on a tree where the scenarios pass, and the unit check passes on a tree where the scenarios fail), the server detects the clash once per task, stops green, records one `red_test_scenarios_clash` event, unprotects and removes the test, and gives the task a fresh red stage - before any split or task question and without using a ladder attempt. A second clash in the same task takes today's path.

Relevant Requirements:
- FR200 (2), (3), (4) and AC199 (c): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3713-3754 (FR200, part (2)) and 5383-5392 (AC199). Read them.
- FR118 (protected red test): the existing behaviour in jobs.ts that restores the protected test after a rejected green attempt.

Where the code is:
- server/src/jobs/jobs.ts: the task work loop. `let redTest = ...` ~3290, `let stage` ~3296, red stage passes and protects the test ~3531-3549 (`ctx.redTests.set`, `job.protected_tests`), green branch ~3550-3580 (`this.checkTask(job, index)` returns `{ ok:false, output, check, failing_scenarios }`; `check` is the CheckName that failed: lint, typecheck, unit, scenarios - checks stop at the first failure, so `check === "scenarios"` means unit passed), FR118 restore ~3575-3580. `checkTask` ~4029; `RunContext` ~469 and its construction ~2656. `runTaskChecks` / `planChecks` in server/src/jobs/taskChecks.ts (a scenarios-only run can be done with `planChecks(...)` filtered to the `scenarios` entry, or by a small helper that runs just that check and pushes its check record into `job.checks` the same way `checkTask` does).

Design (follow it; it is the agreed interpretation):
- Clash tracking is per task and per protected red test in force (same path and sha256 as the `job.protected_tests` entry); it resets when the red test changes or is replaced.
- Remember, under the current protected test: `unitPassScenariosFail` = the first line of the output of a green check that failed with `check === "scenarios"`; `unitFailScenariosPass` = the first line of the unit failure output of a green check whose tree passed a server scenarios run.
- When a green check fails with `check === "unit"` and the task has scenarios: the server runs the task's scenarios check once on the current tree (recorded in `job.checks` as a check record like any other) if (a) `unitPassScenariosFail` is already remembered, or (b) no server scenarios run has yet been made under this protected test (one look-ahead so the other order can be recognised). If that run passes, remember `unitFailScenariosPass`. No `check_failed` event for the server scenarios run itself.
- Clash = both remembered. Check after each green failure.
- If rule (b) makes any EXISTING test fail (for example a fake command runner that serves scripted results in order, or an assertion on the exact list of check records), drop rule (b) only, keep rule (a), do not edit that test, and say so under Unresolved Issues with the test file:line.
- On a clash, once per task (a per-task flag in RunContext, e.g. `ctx.scenarioClashes: Set<PlannedTask>`): record the green stage as failed (recordStage), push one event `{ kind: "red_test_scenarios_clash", detail: "task N: <testFile> and the approved scenarios ask for different things; the test goes back to red" }`, remove the test from `job.protected_tests`, delete the test file from the worktree (do NOT run the FR118 restore for this turn), `ctx.redTests.delete(task)`, set `redTest = null` and `stage = "red"`, and make the next worker message a red-stage feedback that carries both failure outputs (first lines: the unit failure and the scenarios failure) and says the test must agree with the frozen scenarios (the approved scenarios are fixed and cannot change) and that a new failing test must be written in <testFile>. This happens inside the same attempt: no ladder attempt is used, no split, no task question.
- A second clash in the same task: nothing special - today's path (green keeps failing, then the ladder / split / task question as today).
- Unchanged: every prompt and schema text, correctClimbingPaths and the red content checks, the split, the ladder and its counts, the frozen scenarios, the job's final checks, single (non red/green) tasks.

Acceptance Criteria:
- (AC3) New job-API test server/src/http/jobsRedScenariosClash.test.ts, modelled on the existing red/green job-API tests (server/src/http/jobsRedGreen.test.ts, server/src/http/jobsRedEndings.test.ts, server/src/http/jobsCheckOnlyTask.test.ts) with the fake model and fake check commands: a red/green task whose protected red test fails the unit check on a tree where the scenarios pass, and passes the unit check on a tree where the scenarios fail, gives exactly one `red_test_scenarios_clash` event with the detail text above, the test no longer in `job.protected_tests`, a fresh red stage (a later red `task_stages` entry / red check after the clash) whose worker feedback contains both failure output lines and the words about the frozen scenarios, and no `task_split`, `task_split_skipped` or `task_question` event before the clash and no extra ladder attempt (the clash's red stage is recorded with the same attempt number). Cover both orders (unit-fail first then scenarios-fail; scenarios-fail first then unit-fail) if rule (b) was kept; at least the scenarios-fail-first order otherwise.
- A second case: after the first clash, the fresh red test clashes again -> no second `red_test_scenarios_clash` event; the task goes on as today (e.g. ends in the split / task question path or a failed attempt as today's code does).
- Existing tests: no existing test file is edited; every existing test in the Tests command passes.
- Write the new test first and see it fail (red), then implement (green).

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/jobs/taskChecks.ts (read; change only if a scenarios-only helper is clearly better placed there)
- server/src/http/jobsRedGreen.test.ts, server/src/http/jobsRedEndings.test.ts, server/src/http/jobsCheckOnlyTask.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/taskChecks.ts (only an added export, no behaviour change to existing functions)
- server/src/http/jobsRedScenariosClash.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests: do not edit existing test files; do not change or remove any existing expect line.
- No prompt or schema text changes.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work; untracked files you did not create (e.g. server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) and changes under .harness/ are not yours - leave them. Do not touch .harness/.
- Never push; never contact 127.0.0.1:7789 (the owner's real server); never use launchctl; never copy tokens anywhere.
- Run tests only in the foreground, at most ~8 files per bun test run; never the full suite; never background a command; no sleep/poll loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedScenariosClash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedClimbingPaths.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsPlanRedGreen.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/taskRedGreenClimbing.test.ts && bun run typecheck

Return:
- Summary (state whether rule (b) was kept)
- Files changed
- Tests run
- Test result (pass/fail counts per run)
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented the clash in jobs.ts (rule (b) kept; on a clash resetJobWorktree to the last commit, then the test file removed; red_test_scenarios_clash event; ctx flag once per task) and added an optional `only?: CheckName` input to runTaskChecks in taskChecks.ts (no behaviour change when omitted - accepted as within scope). New test server/src/http/jobsRedScenariosClash.test.ts. All Tests pass (29 + 25, typecheck 0). The work is still in the working tree (uncommitted) - start from it, do not redo it. It FAILED verification on coverage only: (1) nothing asserts the test left job.protected_tests at the clash (only the final state is checked, where the new red test is re-protected); (2) nothing asserts the test file was removed from the worktree at the clash (e.g. observe it from the fake model at the fresh red turn: the file must not exist and job.protected_tests must not contain it at that moment); (3) nothing asserts the server's scenarios run is recorded in job.checks (the `checksOf` helper at ~line 138 is unused); (4) the second-clash test asserts only "one clash event and not ready_for_sign_off" - it must assert the concrete path today's code takes after the green turns run out (e.g. a task_split / task_split_skipped / task_question event, or the attempt's failure record), whichever today's code produces. Also make the feedback assertion (both failure lines + frozen-scenarios wording) cover the scenarios-fail-first order too. Fix the code only if one of these new assertions exposes a real defect.

Escalated: tier (Mid -> Top). Attempt 4.
