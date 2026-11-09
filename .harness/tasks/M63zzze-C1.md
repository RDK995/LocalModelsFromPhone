TASK

Tier: Mid (sonnet) — routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "test-isolation regression between tests in one file; cause suspected, not pinned; test-only fix with a clear oracle"

Goal:
Make the unchanged existing test "M63zzp-AC1: a skipped split (no usable plan) records task_split_skipped and carries on as before" in server/src/http/jobsSplitReset.test.ts pass again on the milestone branch, without changing any expect/assertion line, by fixing the cross-test bleed the FR175 (2) fresh-ladder change exposed.

Relevant Requirements:
FR175 (2) (already implemented, commit 12d2c3bb: in climbLadder's split branch, server/src/jobs/jobs.ts ~line 2900, only into[0] inherits the parent's ladder; into[1..] start fresh `{ attempts: 0, split: true, asked: false, ... }`). FR162. Review finding: .harness/reviews/M63zzze-cycle1.md, Finding 1 (BLOCKER). Read it.

Background (the orchestrator's reading; verify it, do not trust it):
- All tests in jobsSplitReset.test.ts share ONE module-level fake model `replies` queue (an empty queue answers "{}"). `run()` clears and refills `replies` at the start of each test.
- Test 2 ("the first sub-task is committed ...", server "commit") returns as soon as task 1 has a task_committed event. Its job is NOT finished: sub-task 2 ("tidy greet") still runs. Before FR175 (2), sub-task 2 inherited the parent's used-up ladder and quickly ended at a task_question, so the job went quiet. Now sub-task 2 starts fresh and keeps retrying in the background, calling the shared fake model — so it can consume test 3's queued replies, and test 3's job gets the wrong answers (reviewer saw test 3's events end "step_definitions_rejected x4, checks_sent_back_untestable, proposal_rejected x3, stuck", no task_split_skipped; or a 240 s timeout).
- On Baseline 3c0079d6 the file passes 4/0; on HEAD the last test fails every time.

Acceptance Criteria:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitReset.test.ts` passes 4 pass / 0 fail, and run a second time also passes.
- The whole milestone group 2 passes: `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts`.
- No `expect(` line in any existing test file is added-changed or removed (git diff of jobsSplitReset.test.ts shows no changed/removed expect line). Allowed kinds of change: test harness only — e.g. after test 2's assertions, stop/cancel that job via the existing job API (`POST /v1/jobs/{id}/stop` or `/cancel`, see server/src/http/jobRoutes.ts ~lines 287, 341) and/or wait until it settles; isolate the fake model per test (e.g. give each test's job its own replies, or ignore calls from a previous test's job); or adding made-up model answers (fake replies) with assertions unchanged (owner's class-level OK). List exactly what you changed.
- Pin the cause: in your summary, state the confirmed cause (with what you observed), not a guess.

Relevant Files:
- server/src/http/jobsSplitReset.test.ts (the failing file)
- server/src/http/jobRoutes.ts (stop/cancel routes)
- server/src/jobs/jobs.ts (split branch ~line 2900; read only)
- server/src/http/jobsSplitFreshLadder.test.ts (the milestone's new test, for comparison)
- .harness/reviews/M63zzze-cycle1.md

Files Allowed To Change:
- server/src/http/jobsSplitReset.test.ts

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. Do NOT change any production file. If you conclude a production change is needed (i.e. FR175 (2) itself is wrong, not the test isolation), stop and return BLOCKED with the evidence.
- Do not introduce dependencies.
- Do not weaken tests: do not change, remove or loosen any expect line, timeout-skip, `.skip`, or `.todo` anything.
- Run bun tests only in the foreground, one bun test process at a time — never concurrently with any other bun test run, never backgrounded (concurrent runs caused a false FAIL earlier). This file takes ~20 s per run when healthy; a 240 s hang means still broken.
- Never touch the owner's real server (127.0.0.1:7789), never launchctl. No git stash / reset --hard / checkout -- / restore / clean. Do not commit. Leave other uncommitted/untracked files (e.g. server/scripts/e2e-runner-package.test.ts) alone.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitReset.test.ts && bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts && bun run typecheck

Return:
- Summary (including the confirmed cause)
- Files changed
- Tests run
- Test result
- Unresolved issues
