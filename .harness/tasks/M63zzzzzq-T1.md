TASK M63zzzzzq-T1   (tier: Top, model opus, reason ARCHITECTURE - changes the red gate's accept/turn-down decision; a wrong accept lets an untested task through)

Read first: .harness/tasks/_M63zzzzzq-rules.txt (session rules, test groups).

Goal:
FR233 (1) and (2). A red test that passes at once because an earlier task already wrote this task's file part-way, and whose only remaining failure is one or more of THIS task's frozen scenarios, goes straight to green (test locked) instead of being turned down. Any other passed-at-once turn-down after the already-done check ran and failed gets one extra reason line naming the first failing line. Built red -> green -> refactor.

Relevant Requirements:
FR233 and AC232 in .harness/requirements.md (grep -n 'FR233' / 'AC232'; read the full bullets). Milestone M63zzzzzq ### Outcome and ### Follow-ups in .harness/milestones.md (grep -n '^## M63zzzzzq'; section ~4095-4142). Diagnosis: .harness/evidence/e2e/2026-11-14T22-01-46-139Z-j98ix8/diagnosis.md (fixes 1 and 2 only; fix 3 is NOT to be done).

Exact behaviour (server/src/jobs/jobs.ts):
(1) checkRed's passed-at-once branch (~5011-5031). Keep the already-done check run's result: make checkOnlyTaskPasses (~5073) return (or add a sibling that returns) the runTaskChecks result ({ok} | {ok:false, output, check, failing_scenarios}); the existing boolean caller at ~3132 must behave exactly as today. When `earlier` is true, testFile !== "", and the run FAILED with check === "scenarios" and a non-empty failing_scenarios every name of which is in task.scenarios, return a partly-done red: ok-as-held (do NOT reset the worktree, do NOT push a check_failed event), carrying the scenario failure output and the failing scenario names (e.g. `{ ...result, ok: true, partlyDone: { scenarios, output } }` - shape is yours). A partly-done red must NOT stay in ctx.passedAtOnceTurnDowns (today the task is added at ~5013 before the check; remove it / add only on turn-down), so no forcedRedTests follows.
  The caller (~4043-4068, red-held path) then does exactly the red-held work (redTest, carryClashMemory, ctx.redTests, lockRedTest, stage = "green", recordStage red passed) and additionally pushes ONE event kind `red_partly_done` with detail from a NEW redRules.ts row `red-partly-done` (module "jobs", decision "accept", reason => `task N: ...` naming the test file and the failing scenario names, plus a feedback function). Green feedback = the red-partly-done feedback + "\n" + the failing scenario output + "\n" + greenNote() (keep the existing optional redSetup/corrections suffixes as on the red-held path). Whether the plain `red_passed` event is also pushed is your call; say which in Interpretations.
  Any other failure (lint, typecheck, unit, or a failing scenario not in task.scenarios, or empty failing_scenarios) keeps today's turn-down.
(2) When the turn-down happens AFTER the already-done check ran and failed, append ONE line to result.reason after today's full text: the first failing scenario step line of that run's output (or, when the failing check is not scenarios, the first failure line of that check's output - pick a clear rule, e.g. first non-empty line containing "error"/"fail"/"✗", else first non-empty line; say which). The reason's FIRST line, and so the check_failed event detail (`task N: <first line>`), stays exactly as today. A passed-at-once red with no earlier task's file (earlier false, so no check ran) is turned down exactly as today, reason byte-identical.
Rule-text constraint: ADD the new `red-partly-done` row to server/src/jobs/redRules.ts; do not change any existing row's text, prompt or schema. If redRules.test.ts enforces something per row (e.g. a listed module or doc), satisfy it without changing existing assertions.

Existing test change (owner one-off OK 2026-11-15, ONLY this test): server/src/http/jobsRedAlreadyDone.test.ts test 'M63zzzzi-AC1 (b): task 2 has a scenario that still fails, so the red attempt is turned down as today' (line ~142). Its task 2 (scenario "Shout at Bob" expecting "HELLO, BOB!!") will now get red_partly_done and go to green. Update that one test to the new behaviour (assert one red_partly_done event naming "Shout at Bob", no AT_ONCE check_failed, no task_already_done; the scripted worker's replies may need a green-stage fix edit so the job finishes - setup edits allowed); its title may be updated to match. In your return give the OLD and NEW expect lines of that test verbatim. Every other test in that file, and every other existing test file, keeps its expect lines unchanged. server/src/http/jobsJobWideFiles.test.ts must not be touched.

New test file server/src/http/jobsRedPartlyDone.test.ts (reuse the harness of jobsRedAlreadyDone.test.ts / jobsJobWideFiles.test.ts; scripted worker, no fixtures added):
 (a) AC1 replay of run 2026-11-14T22-01-46-139Z-j98ix8's shape: plan of two tasks (task 1 setup, no scenarios, writes task 2's file missing what task 2's frozen scenario checks, committed; task 2 lists that file, has one frozen scenario, a test_file; its red test passes at once; lint, typecheck and unit pass, the scenario fails). Expect: exactly one red_partly_done event naming the failing scenario; no check_failed containing "passed before any code was written"; the test path in job.protected_tests (locked); the green-stage prompt/feedback sent to the worker holds the failing scenario line; after the worker's fix edit the task commits and the job reaches ready_for_sign_off; no forced red (no later red/turn-down for task 2).
 (b) AC2: same shape but the already-done check fails at unit (or on a scenario not of the task): turned down as today, check_failed detail unchanged (startsWith today's text, first line identical), the reason/stage detail has one more line holding the first failing line.
 (c) AC2: a passed-at-once red with no earlier task's file is turned down exactly as today (reason has no extra line).
Show (a) and (b) failing before the change (red evidence: failing test names).

Relevant Files:
- server/src/jobs/jobs.ts (checkRed ~4960-5040, checkOnlyTaskPasses ~5073, red stage caller ~4043-4068, ~3132 boolean caller, RunContext ~561-620)
- server/src/jobs/redRules.ts (rows ~683 passed-at-once, ~707 red-held, ~722 already-done)
- server/src/http/jobsRedAlreadyDone.test.ts, server/src/http/jobsJobWideFiles.test.ts (harness patterns; the latter read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts
- server/src/http/jobsRedPartlyDone.test.ts (new)
- server/src/http/jobsRedAlreadyDone.test.ts (test 'M63zzzzi-AC1 (b)' only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. All session rules apply. Do not implement diagnosis fix 3.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedPartlyDone.test.ts src/http/jobsRedAlreadyDone.test.ts src/jobs/redRules.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsJobWideFiles.test.ts src/http/jobsRedForcedSendBack.test.ts src/http/jobsRedGreen.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (new tests failing before the change: failing test names)
- AC1 (b) old and new expect lines, verbatim
- Interpretations made
- Unresolved issues
