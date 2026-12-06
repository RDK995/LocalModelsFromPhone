# M63zzzzzzd review, cycle 1

Verdict: CHANGES REQUIRED
Scope: SUBSTANTIVE

Validation (reviewer, HEAD 418683a4): groups 75/0, 30/0, 32/0, 28/0; planReplay+redReplay+gateCorpus 177/0; typecheck exit 0. Full log: .harness/evidence/M63zzzzzzd-review.log. Whole server suite not run: owner rule (focused groups only, suite over shell limit).


## Finding F1 (confirmed)
Severity: BLOCKER
Problem: The attempt-end locked-test assertion mismatch does not open the FR243 (4) review-model decision; the code deliberately skips it, contrary to the owner's 2026-11-16 decision "Use it more widely".
Evidence: server/src/jobs/jobs.ts ~4058-4065 (comment "Not remembered for the FR243 (4) decision ... Needs an owner/orchestrator call"); requirements.md:9268 (Decisions 2026-11-16: "when a green attempt ENDS with the locked red test still failing on an assertion mismatch ... known fixes first, then the one review-model decision of M63zzzzzzd ... This replaces FR223's 'same failure 2 attempts in a row' trigger"); state.json follow_ups "T1 decision 2026-11-16".
Why it matters: an owner decision recorded in requirements is overridden by a build-time orchestrator decision; FR223's old two-in-a-row trigger remains the only path for this case. AC242 explicitly permits widening FR223 tests (the 3 jobsRedDisputeReview expects cited) where FR243 widens them.
Suggested correction: remember the attempt-end block for the decision (ctx.unclearedBlocks) so the first such attempt end opens the one decision; update the FR223 expects that check exactly the replaced two-in-a-row trigger and list each file:line old/new in follow_ups. If that is not wanted, the owner must be asked, not the orchestrator.

## Finding F2 (confirmed)
Severity: IMPORTANT
Problem: A remembered uncleared block is never cleared when a later check run in the same attempt is not blocked, so the attempt-end decision can be opened on a stale block even though the attempt's last failure points at a file the task may change.
Evidence: server/src/jobs/jobs.ts:3514-3516 (rememberUnclearedBlock only sets when blocked, never deletes); call sites :4330 and :4415; consumed at :3527-3528 via decideOffLimits at :3255.
Why it matters: FR243 (3)/(4): when a failure points at a changeable file the task goes on as today. A stale block spends the one per-task budget (blocking FR223's dispute) and asks the review model about a file that is no longer the cause; an allow could unlock a locked test whose last failure was ordinary code.
Suggested correction: at both green check sites, delete ctx.unclearedBlocks for the task whenever a check run is not blocked (or passes / is repaired); add a route test: a blocked finish, then an ordinary failing finish in the same attempt, opens no decision.

## Finding F3 (confirmed)
Severity: IMPORTANT
Problem: The decision is opened only for green-stage blocks; red-stage blocks (e.g. tsconfig or a server-written file breaking the red check) and the job's final checks open none. This narrowing is recorded only as an orchestrator "scope decision" in follow_ups, not agreed with the owner nor in requirements/architecture.
Evidence: state.json M63zzzzzzd follow_ups "Scope decision 2026-11-16 (orchestrator)"; jobs.ts rememberUnclearedBlock only at :4330/:4415 (green); requirements.md:5104-5111 FR243 (2) "After any check run of an attempt (red, green, the final checks, the type check)" then (4) "Otherwise the job's review model ...".
Why it matters: a red-stage task blocked by an off-limits file still burns attempts with no escape, the exact failure FR243 was written for; the requirement no longer describes the system and nobody with authority decided that.
Suggested correction: either extend the decision to red-stage blocks of a task (final checks have no task, so recording that exclusion is reasonable), or ask the owner and record the narrowing as a Decisions entry in requirements.md.

## Finding F4 (confirmed)
Severity: OPTIONAL
Problem: (a) An allow on a non-test file reached on the attempt that hits the cap is recorded but the task goes stuck immediately, so the allowed "next attempt" never happens. (b) disputeRedTest still passes jobFiles(job) rather than taskFiles.
Evidence: jobs.ts:3255-3262 (decision, then n >= cap stuck); jobs.ts ~:3400 disputeRedTest.
Why it matters: a wasted allow; minor inconsistency in the file set given to the dispute.
Suggested correction: on allow for a non-test file at the cap, grant one extra attempt (or record that it is spent); use this.taskFiles in disputeRedTest.

## Criteria
Acceptance Criterion: M63zzzzzzd-AC1 decision call + allow on locked test through red gate
Implementation Evidence: jobs.ts decideOffLimits :3525-3567, offLimitsDecisionRequest :3570-3612, returnTestToRed call :3256-3259
Test Evidence: jobsOffLimitsDecision.test.ts (a); jobsOffLimitsAllow.test.ts (1),(1b) — pass (reviewer run). But an uncleared attempt-end block (M63zzzzzzc's locked-test mismatch block, widened by owner 2026-11-16) gets no call (F1).
Result: FAIL

Acceptance Criterion: M63zzzzzzd-AC2 allow on another file; keep/unreadable
Implementation Evidence: taskFiles :3500-3511, guard/applyEdit call sites, off_limits_file_changed :3734-3738
Test Evidence: jobsOffLimitsAllow.test.ts (2)-(4),(5) (commit files checked via git show); jobsOffLimitsDecision.test.ts (b),(c)
Result: PASS

Acceptance Criterion: M63zzzzzzd-AC3 once per task; worker cannot open or win
Implementation Evidence: offLimitsDecisionOpenedFor; disputeRedTest guard :3393-3394
Test Evidence: jobsOffLimitsDecision.test.ts (d),(e),(e control),(f); jobsOffLimitsDecisionOnce.test.ts (g),(h)
Result: PASS

Acceptance Criterion: M63zzzzzzd-AC4 events + run report
Implementation Evidence: e2e-runner.ts offLimitsLines + report section
Test Evidence: scripts/e2e-runner-offlimits.test.ts; route tests read GET /v1/jobs/{id}
Result: PASS

Acceptance Criterion: M63zzzzzzd-AC5 existing assertions unchanged; replays, typecheck, groups
Implementation Evidence: git diff --name-status: only added test files
Test Evidence: reviewer run: 75/0, 30/0, 32/0, 28/0, replays 177/0, typecheck exit 0 (.harness/evidence/M63zzzzzzd-review.log)
Result: PASS
