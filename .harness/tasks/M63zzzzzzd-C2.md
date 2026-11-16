TASK M63zzzzzzd-C2 — cycle 1 correction F1 (BLOCKER): a green attempt that ENDS with the locked red test still failing on an assertion mismatch opens the one FR243 (4) review-model decision at that first attempt end, replacing FR223's "same failure 2 attempts in a row" trigger

Tier: Top (opus). Routing: reason_code CROSS_CUTTING — changes the attempt-end trigger shared by FR223's dispute and FR243's decision (attempt lifecycle, once-per-task budget) and requires changing existing FR223 test assertions under the owner's AC242 rule.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it, EXCEPT the expect-line rule, which this packet replaces for this task as stated under "Existing expect lines" below. HEAD is 355c0b84 (C1 already committed: stale blocks are forgotten on an unblocked run and the remembered block is cleared at each attempt start; red-stage blocks open the decision — do not undo that).

Finding: read .harness/reviews/M63zzzzzzd-cycle1.md finding F1. Owner decision (binding, verbatim at .harness/requirements.md line 9268, read it in full): "when a green attempt ENDS with the locked red test still failing on an assertion mismatch (expected vs received), the task counts as blocked at that first attempt (not after two in a row): known fixes first, then the one review-model decision of M63zzzzzzd, which for a locked test may only allow a rewrite through the red gate (the new test must fail first) - never accept code with the old test still failing. This replaces FR223's 'same failure 2 attempts in a row' trigger; FR223's one dispute per task cap and its fixed rules stay." Within an attempt, an assertion mismatch in the locked red test stays ordinary red-green (the worker keeps its turns) — only the attempt END counts.

Current code: server/src/jobs/jobs.ts the attempt-end `failed` closure (grep `attemptEnd: true`) calls offLimitsBlock as observation only, with a comment saying it is not remembered and "Needs an owner/orchestrator call" — that call is now made: remember it (ctx.unclearedBlocks for the task, via rememberUnclearedBlock) so the attempt-end decideOffLimits (grep `const offLimits = await this.decideOffLimits`) opens the decision at the first such attempt end; replace the comment. Allow on the locked test → existing returnTestToRed path (rewrite must fail first and pass the red gate; no attempt used). Keep/unreadable → task goes on as today (next attempt / cap). Known fixes first: FR243 (3) lists "the FR223 fixed rules" among known fixes — if FR223's fixed rules (redDispute.ts rule-based verdicts that decide without the model) can decide this failure, they run first and decide as today without opening a model decision; only when no fixed rule decides does the review-model decision open. Keep FR223's once-per-task cap (the shared budget, offLimitsDecisionOpenedFor / disputeOpenedFor). Whether disputeRedTest's two-in-a-row path still runs at all after this: it must not be the trigger for this case any more; if after the change it can never fire for a locked red test assertion mismatch, leave the code path in place only if it is still reachable for something else, otherwise make it consistent and say what you did. Deterministic code; no prompt text change; no new model reply schema.

Existing expect lines (owner rule AC242, replaces the rules-file STOP for this task only): you MAY change an existing expect line in an FR223 test file (server/src/http/jobsRedDisputeReview.test.ts, server/src/http/jobsRedDispute.test.ts, and other red-dispute test files) ONLY where it checks exactly the replaced behaviour: the dispute opening on the 2nd same failure / its red_test_dispute(_decided) events / its red_test_dispute_review model step / attempt counts that follow from waiting for a 2nd attempt — and the new expect checks the FR243 replacement (decision at the first attempt end: off_limits_decision event, review-model decision call, same outcome via returnTestToRed or keep). Earlier T1 notes said 3 expects broke when this was tried: jobsRedDisputeReview.test.ts :191, :227, :246. Change only the expect line (and the minimal non-expect scaffolding such as stub reply ordering needed for the scenario to reach the new decision); never delete a test; never weaken (same strength, new subject). List EVERY changed existing expect line in your return and in .harness/evidence/M63zzzzzzd-C2-expects.md as `file:line` / old / new / why it is exactly the replaced trigger. If any existing expect line OUTSIDE that class would have to change (anything not about the dispute's trigger timing/events/step being replaced), do NOT change it: return BLOCKED with that list.

New tests (red first): server/src/http/jobsOffLimitsAttemptEnd.test.ts — (i) a green attempt ends with the locked red test failing on an assertion mismatch, no fixed rule decides → exactly one off_limits_decision at the end of attempt 1 (before any attempt 2 turn), made by the review model (captured requests: review model, not the job/worker model); stub allow → the test goes back through the red gate (new test must fail first; locked new sha); (ii) stub keep → attempt 2 runs as today and no second decision or dispute opens in that task; (iii) an assertion mismatch inside an attempt that later passes opens nothing.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redDispute.ts, server/src/jobs/offLimitsDecision.ts (only if needed)
- server/src/http/jobsOffLimitsAttemptEnd.test.ts (new)
- existing FR223 test files, expect lines only within the class above (+ minimal scaffolding), each listed
- .harness/evidence/M63zzzzzzd-C2-worker.log, .harness/evidence/M63zzzzzzd-C2-expects.md

Tests (each line its own foreground call from server/; never background; if a line runs over ~150 s split it):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsAttemptEnd.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsStale.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedDisputeReview.test.ts src/jobs/redDispute.test.ts src/jobs/redDisputeVerdict.test.ts src/jobs/offLimitsDecision.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedDispute.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsAllow.test.ts src/http/jobsOffLimitsDecisionRed.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-disputes.test.ts scripts/e2e-runner-offlimits.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (the trigger change; fixed-rules-first handling; what happened to disputeRedTest's two-in-a-row path; red counts; green counts)
- Changed existing expect lines (file:line old/new why) — or "none"
- Files changed
- Tests run (pass/fail counts per line)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
