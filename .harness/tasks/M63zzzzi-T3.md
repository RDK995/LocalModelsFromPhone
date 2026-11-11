TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one narrowed rung in the job runner's ladder reusing the existing FR201 (3) send-back, proven by a new job-API test".

Goal:
FR205 (3) "back to red after a forced test". In server/src/jobs/jobs.ts:
- The previous task (T2, commit 0cc9725e) added `ctx.passedAtOnceTurnDowns: Set<PlannedTask>` (RunContext ~line 482, initialised ~2669, filled in checkRed ~4244 whenever a red attempt is turned down with the "passed before any code was written" outcome, `result.passedAtOnce`). Nothing reads it yet.
- When the red stage of a task is ACCEPTED (workTask, ~line 3580-3595, where `red_passed` is pushed) and `ctx.passedAtOnceTurnDowns.has(task)`, remember that this task's protected red test was "forced" (e.g. a new `ctx.forcedRedTests: Set<PlannedTask>` on RunContext).
- In `climbLadder` (~line 2875-3000): when an attempt's green failed and the ladder would NEXT split the task (`if (!ladder.split)` block) or ask the owner (`if (!ladder.asked)` block) — i.e. after the n === 1 / n === 2 retries and after the locked-check rung, at the point right before the split / ask — and ALL hold:
    the task is in ctx.forcedRedTests; task.test_file is set; `!ctx.redGoBacks.has(task)`; the failure is a unit check failure (result.check === "unit"); and the protected red test file (task.test_file) is the ONLY failing file in that unit run's output (result.output),
  then send the task back to red ONCE through the existing FR201 (3) send-back path (the `if (result.sendBack && task.test_file)` block, ~line 2896-2920): same `red_test_send_back` event kind and detail text, `ctx.redGoBacks.add(task)`, protected test removed from job.protected_tests, worktree reset, test file removed, ctx.redTests / ctx.clashMemory entries deleted, `ladder.attempts -= 1`, the same ladder.failure text with the last unit failure, then `continue`. Extract that block into a small private helper used by both places rather than copying it; the FR201 (3) behaviour and texts must stay exactly as they are. Because it shares ctx.redGoBacks, a second time the same task reaches that point it takes today's split/ask steps (it cannot loop).
- "Only failing file": find out how bun test prints failures (file headers like `src/App.test.tsx:` followed by `(fail)` lines; see existing parsers such as leakCandidates / isolation code ~3720 or anything in server/src/jobs that reads failing test names or files from unit output — grep for "(fail)") and reuse an existing parser if one fits; otherwise add a small exported pure function (e.g. in a new server/src/jobs/unitFailingFiles.ts) with its own unit test. Compare paths with pathKey. If the output cannot be parsed to any failing file, do NOT send back (today's steps).
Every other ladder step is unchanged (retries, locked checks, split, ask, cap, budget, the FR201 (3) refused-edit send-back, the scenarios clash and isolation clash paths).

Acceptance Criteria (M63zzzzi-AC3 in .harness/milestones.md section "## M63zzzzi"; FR205 (3), (5) in .harness/requirements.md lines 3901-3943):
- New job-API test file server/src/http/jobsRedForcedSendBack.test.ts (patterns: server/src/http/jobsRedSendBack.test.ts, server/src/http/jobsRedAlreadyDone.test.ts), written first and seen failing, then passing:
  (a) a red/green job whose first red attempt passes at once and is turned down ("passed before any code was written"), whose next red attempt is accepted with a test green can never pass, and whose green attempts keep failing only that test file: exactly one red_test_send_back event, emitted at the point the ladder would split or ask (no task_split / task_question event before it); after the go-back, red runs again (a new red attempt) and if green fails again the ladder takes today's split/ask step — no second red_test_send_back.
  (b) the same failing green ladder WITHOUT a prior passed-at-once turn-down (red accepted on its first attempt): no red_test_send_back; today's split/ask step.
  (c) forced red test, but the unit run also fails another test file: no red_test_send_back; today's steps.
- If you add a parser, its unit test (e.g. server/src/jobs/unitFailingFiles.test.ts) covers one failing file, two failing files, and unparseable output.
- Existing tests' assertions unchanged (jobsRedSendBack.test.ts in particular must pass unchanged). If an existing test fails, STOP and report the test, the failing expect and the actual value; do not change any existing expect line. An existing test's made-up model answer may be edited only if its assertions stay exactly unchanged (owner's standing class-level OK) — list every such edit.

Relevant Files:
- server/src/jobs/jobs.ts (change)
- server/src/jobs/unitFailingFiles.ts (new, optional) and its test
- server/src/http/jobsRedSendBack.test.ts, jobsRedAlreadyDone.test.ts, jobsRedGreen.test.ts (patterns, read only)
- Diagnosis: .harness/evidence/e2e/2026-11-11T08-48-27-072Z-zuagv3/diagnosis.md (part 3)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/unitFailingFiles.ts (new, optional)
- server/src/jobs/unitFailingFiles.test.ts (new, optional)
- server/src/http/jobsRedForcedSendBack.test.ts (new)

Constraints:
- Do not edit any existing test file (other than a made-up model answer with assertions unchanged, listed), any fixture, any prompt or schema file.
- No git commands that change the main repository (no add, commit, stash, checkout, reset, restore, clean, push in /Users/ryankenny/Projects/CodingHarnessv2). Git inside temporary test projects created by the tests is fine. Never discard uncommitted work; others' uncommitted files (e.g. server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) are not yours.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you need none); 127.0.0.1:7799 is a test server. Never copy tokens anywhere.
- Run each test command once in the foreground with a timeout of 600000 ms; never background; no sleep/poll loops; no full test suite; at most ~8 files per bun test run.
- Write the new test BEFORE the code and run it once to see it fail (red); report what failed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedForcedSendBack.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedGreen.test.ts && bun test src/http/jobsRedIsolationClash.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedGate.test.ts src/http/jobsCheckOnlyTask.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck
(plus `bun test src/jobs/unitFailingFiles.test.ts` if you add it)

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Made-up model answer edits (list, or "none")
- Unresolved issues
