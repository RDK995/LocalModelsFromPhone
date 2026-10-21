TASK M51zzk-T2

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: API-level tests over a settled implementation (T1) that need a fake clock, a scripted fake Ollama driven to two different setup points (before and after the worktree exists), the throw-away confirmation flow, and FR71's budget measured from planning; more setup than a test written from a stated assertion.

Goal:
Add the tests that prove M51zzk-AC2 and M51zzk-AC4 against the FR87 setup limit implemented in task T1 (already committed). Tests only: no production change.

Relevant Requirements:
- .harness/requirements.md FR87 (lines 802-811), AC74 (lines 1370-1376), FR71 (grep `[FR71]`: job time budget, measured from planning, owner-wait excluded), FR72 throw-away (grep `[FR72]`).

Acceptance Criteria (verbatim; this task proves AC2 and AC4):
- M51zzk-AC2: A job stuck on the setup limit keeps its branch and worktree and can be thrown away like any *stuck* job, both when a worktree exists and when it does not yet.
- M51zzk-AC4: A job finishing setup in under 30 minutes is unaffected, and FR71's job time budget still starts at planning.

Background (what T1 built - read the code, do not trust this summary):
- server/src/jobs/jobModel.ts `MAX_SETUP_MS` (30 min); `TaskLimits.setupLimitMs` and `clock` in server/src/jobs/jobs.ts; setup clock helpers `resumeSetupClock`, `pauseSetupClock`, `setupTimeUsedUp`, `setupLimitPassed`; `Job.setup_ms` in server/src/jobs/jobStore.ts. A setup-limit stuck job has `stuck = { reason: "Setup took longer than N minutes", failing_check: null, output: "Setup took longer than N minutes, during <stage>.", steps_tried: [] }`.
- The existing T1 tests in server/src/http/jobsSetupLimit.test.ts show how to build the server with a fake clock (taskLimits.clock) and a scripted fake Ollama whose replies advance the clock, and how to drive a job to stuck before approval (scenario review, no worktree yet) and after approval (step definitions, worktree exists). Reuse its helpers by adding your tests to that file.
- Throw-away: JobService.throwAway (jobs.ts ~:681, FR72: after a confirmation the worktree and branch are deleted and the state becomes "thrown_away"); HTTP route in server/src/http/jobRoutes.ts ~:318 (body `confirm`, `confirm_reply`). server/src/http/jobsThrowAway.test.ts shows how existing tests throw away a stuck job and what they assert (confirmation, worktree and branch removed). Match those assertions.
- FR71 budget: runJob in jobs.ts (`ctx.start` set at planning ~:1576, budget check `clock() - ctx.start - ctx.paused >= budgetMs`, `TaskLimits.jobBudgetMs`, stuck message "The job reached its N minute time budget during ..."). jobsLadder.test.ts has budget tests with a fake clock.

New tests required (add to server/src/http/jobsSetupLimit.test.ts, through the server API with the fake clock and scripted fake Ollama):
- AC2 (a), no worktree yet: a job stuck on the setup limit before approval (e.g. during the scenario review) has no worktree; it can be thrown away through the HTTP route the same way jobsThrowAway.test.ts throws away a stuck job; afterwards state is "thrown_away" and no model call was made after the stuck.
- AC2 (b), worktree exists: a job stuck on the setup limit after approval (e.g. during the step definitions): before throw-away its worktree directory and branch exist (assert on disk / with git); after throw-away through the HTTP route its state is "thrown_away" and the worktree and branch are removed, exactly as for any stuck job in jobsThrowAway.test.ts.
- AC4 (a): a job whose setup work totals clearly under 30 minutes (e.g. 25 minutes of fake-clock time across questions, proposal, review, step definitions) reaches planning and runs on normally: never stuck with the setup reason, and it reaches the point the scripted Ollama leads it to (e.g. ready for sign-off, or at least the first task's work) with the same outcome as with no setup limit configured. Compare with a control run using a very large setupLimitMs if that is the simplest way to show "unaffected".
- AC4 (b): FR71's budget starts at planning: with 25 minutes of setup work and a small jobBudgetMs (e.g. 20 minutes), a job that then spends e.g. 15 minutes of fake time after planning starts is NOT stopped by the budget (if the budget had started at creation, 25 + 15 > 20 would have tripped it); and with more than 20 minutes after planning it IS stuck with FR71's budget message, not the setup reason. Make the scripted replies advance the fake clock so this is exact.

Relevant Files:
- server/src/http/jobsSetupLimit.test.ts (add here)
- server/src/http/jobsThrowAway.test.ts, server/src/http/jobsLadder.test.ts (patterns)
- server/src/jobs/jobs.ts, server/src/http/jobRoutes.ts (read only)

Files Allowed To Change:
- server/src/http/jobsSetupLimit.test.ts (add tests; do not change or weaken T1's 7 tests)
- .harness/evidence/M51zzk/T2-run.log (new)

Constraints:
- Tests only. If a test exposes a production defect (for example throw-away fails for a setup-limit stuck job), do NOT change production code: return FAIL with the failing test and its output in Unresolved Issues.
- Do not edit or weaken existing tests. No new dependencies.
- These tests are expected to pass on the current code (T1 already implemented FR87); to show they are not vacuous, for AC4(b) also show in your return that the assertion would fail if the budget started at creation (reason it from the arithmetic, or run it once with the numbers changed and report the output - do not leave that change in).
- Fake clock and scripted fake Ollama only. No live Ollama, no server restart, nothing on the live Mac.
- Focused tests only, foreground, under 10 minutes. NEVER run the full server suite (`bun test` with no file list); never run anything in the background.
- Do not commit; do not git stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSetupLimit.test.ts src/http/jobsThrowAway.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
