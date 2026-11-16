TASK M63zzzzzzd-C2b — cycle 1 correction F1 (BLOCKER), part b of 2: the new route tests for the attempt-end decision.

Tier: Mid (sonnet), attempt 3. Routing: reason_code ORDINARY_IMPLEMENTATION, detail: route tests with stubbed worker/review replies across the per-attempt turn cap; the assertions are stated below, but reply sequencing is not mechanical (a Top attempt ran out of turns on the combined task).

Context: part a (C2a, commit e7861601) landed the code: in server/src/jobs/jobs.ts a green attempt that ENDS with the locked red test still failing on an assertion mismatch is remembered as a block (attempt-end `failed` closure), FR223 fixed rules run first (attemptEndFixedRules), and otherwise decideOffLimits opens the one review-model decision at that first attempt end. Read .harness/tasks/M63zzzzzzd-C2.md (Finding and owner decision) and .harness/tasks/_M63zzzzzzd-rules.txt (follow it; no existing test file may change in this task).

STARTING STATE: an UNTRACKED draft server/src/http/jobsOffLimitsAttemptEnd.test.ts (207 lines, tests setup, (i), (ii), (iii)) is in the tree from an interrupted earlier attempt; it has never been run or verified. Keep it if it is right; fix it otherwise. Pattern files to copy helpers from: server/src/http/jobsOffLimitsDecision.test.ts, server/src/http/jobsRedDispute.test.ts.

The tests must assert (keep the strength):
(i) a green attempt ends with the locked red test failing on an assertion mismatch and no FR223 fixed rule decides → exactly one off_limits_decision event, opened at the end of attempt 1 (before any attempt-2 turn: assert via event order / attempt counts), made by the review model (captured model requests: the decision request goes to the review model, not the job/worker model); stub allow → the test goes back through the red gate (the rewrite must fail first) and a NEW lock sha is recorded for the test.
(ii) stub keep → attempt 2 runs as today with the same lock, and no second off_limits_decision and no red_test_dispute opens in that task (the second stubbed review reply is never asked for).
(iii) an assertion mismatch inside an attempt that later passes (same attempt) opens nothing: no off_limits_decision, no red_test_dispute, no review-model request.

RED evidence (required, without touching tracked files): create a temporary git worktree of commit 1318b41e (code before part a), e.g. `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree add /tmp/m63d-red 1318b41e`, copy the test file into its server/src/http/, run it there (you may need `bun install` in /tmp/m63d-red/server, registry downloads allowed), record that (i) fails, then `git worktree remove --force /tmp/m63d-red`. (ii)/(iii) may pass there; say which. Then GREEN in the real tree.

Files Allowed To Change:
- server/src/http/jobsOffLimitsAttemptEnd.test.ts (new)
- .harness/evidence/M63zzzzzzd-C2b-worker.log

Tests (each its own foreground call; never background):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsAttemptEnd.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return: Summary; red result (per test, at 1318b41e); green counts; Files changed; Test result (PASS / FAIL / CONTINUE); Unresolved issues. Write red/green output to .harness/evidence/M63zzzzzzd-C2b-worker.log. Do not commit.
