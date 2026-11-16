TASK M63zzzzzzd-C1 — cycle 1 corrections F2, F3, F4(b): forget a stale uncleared block when a later check run is not blocked; open the one FR243 (4) decision for red-stage blocks of a task too; disputeRedTest gets the task's files

Tier: Top (opus). Routing: reason_code CROSS_CUTTING — changes when the per-task decision opens across the red and green stages of the attempt lifecycle and which files the file guard lets through; being wrong silently spends the one per-task budget or unlocks the wrong file.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it exactly (session rules; its "Baseline" for "existing expect lines" is ed7d0751 — no existing expect line may change in THIS task; if one must, STOP and return BLOCKED naming file:line old/new).

Findings to correct: read .harness/reviews/M63zzzzzzd-cycle1.md, findings F2, F3 and F4 part (b) only. F1 (attempt-end locked-test mismatch) and F4 (a) are NOT this task — do not touch the attempt-end `failed` observation (server/src/jobs/jobs.ts ~:4055-4063).

Current code (server/src/jobs/jobs.ts at 418683a4): rememberUnclearedBlock :3514 only sets ctx.unclearedBlocks when blocked; called at the green finish site :4330 and the turn-cap finish site :4415; decideOffLimits :3525 reads-and-deletes it, called once at the attempt end :3252 (green ladder); disputeRedTest :3383 passes `jobFiles: jobFiles(job)` (~:3400); taskFiles :3501 adds the one allowed file. The red-stage known-repair call site is offLimitsBlock/knownRepairsFirst with stage "red" (grep `"red", block` / `offLimitsBlock(job, ctx, index, "red"`); final checks call site (no task) around the job's final checks.

Goal:
 F2. At every check site that remembers a block, a check run of that task that is not blocked (passes, is repaired/cleared by a known fix, or fails with a failure pointing at a changeable file) deletes ctx.unclearedBlocks for the task, so only the attempt's latest check run counts. New route test: in one green attempt a blocked finish (e.g. tsconfig-only type error no known repair clears) followed by an ordinary failing finish (failure in the task's own changeable file) → at that attempt's end no off_limits_decision event and no off-limits decision model call; the budget is left for later.
 F3. A red-stage block of a task (FR243 (2): "After any check run of an attempt (red, green, the final checks, the type check)") that the known fixes do not clear is remembered too and opens the same one-per-task review-model decision (same budget shared with FR223, same event/model-call shape, decider the review model) at the end of that red attempt, before the red attempt cap / next red attempt. Allow on a non-test off-limits file (e.g. tsconfig.json) → that one file is changeable for that task from the next attempt on (taskFiles already reads it from the event); keep/unreadable → goes on as today. The job's final checks have no task, so they open no decision: leave them as they are and add a one-line code comment saying so (FR243 (4) decision is per task). New route test: a red-stage block (tsconfig-only error breaking the red check, no known repair clears it) → one off_limits_decision for that task with a review-model call; stub allow → the next red attempt's tsconfig.json edit is accepted and shown in the task commit / off_limits_file_changed event; and a second test or case that keep leaves the edit refused.
 F4(b). disputeRedTest passes this.taskFiles(job, task) instead of jobFiles(job). Existing tests must still pass unchanged.

Relevant Requirements: .harness/requirements.md 5097-5116 (FR243), 9268 (owner decision 2026-11-16), 7049-7054 (AC242). Criteria M63zzzzzzd-AC1..AC3 in .harness/milestones.md section "## M63zzzzzzd". Deterministic code; no prompt text change.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/offLimitsDecision.ts (only if the red-stage decision needs a stage/check field it lacks)
- NEW test files only: server/src/http/jobsOffLimitsStale.test.ts, server/src/http/jobsOffLimitsDecisionRed.test.ts (you may add a unit test file server/src/jobs/offLimitsDecisionRed.test.ts if useful)
- .harness/evidence/M63zzzzzzd-C1-worker.log (your raw red/green outputs)

Red → Green → Refactor: write the new tests first, run them and record that they fail for the right reason, then fix.

Tests (run each line as its own foreground call from server/):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsStale.test.ts src/http/jobsOffLimitsDecisionRed.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsAllow.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsRedDispute.test.ts src/http/jobsRedDisputeReview.test.ts src/jobs/offLimitsDecision.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (what changed at each site; red counts before the fix; green counts)
- Files changed
- Tests run (pass/fail counts per line)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
