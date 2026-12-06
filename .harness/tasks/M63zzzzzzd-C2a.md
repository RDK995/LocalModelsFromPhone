TASK M63zzzzzzd-C2a — cycle 1 correction F1 (BLOCKER), part a of 2: FINISH the attempt-end trigger already partly written in the tree, and bring the EXISTING test groups green. Do NOT write the new test file (that is C2b).

Tier: Top (opus). Routing: reason_code CROSS_CUTTING (attempt-end trigger shared by FR223 dispute and FR243 decision; once-per-task budget; existing FR223 expect lines under the owner's AC242 rule). This resumes C2 (attempt 4, INTERRUPTED at its turn limit — not a failed rung). Narrowed so it fits one worker's turns.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzzzzd-C2.md in full: its Finding, owner decision, design and "Existing expect lines" rule all apply here unchanged. Then read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt (follow it except the expect-line rule, replaced as in C2.md).

STARTING STATE: HEAD 1318b41e. The tree holds the previous attempt's UNCOMMITTED, UNVERIFIED edits (copy: .harness/evidence/M63zzzzzzd-C2-partial.diff) in server/src/jobs/jobs.ts (attemptEndFixedRules; the attempt-end `failed` closure now remembers the block), server/src/jobs/offLimitsDecision.ts (attemptEndDisputeDetail), server/src/http/jobsRedDispute.test.ts, server/src/http/jobsOffLimitsDecision.test.ts (e), server/src/http/jobsOffLimitsDecisionOnce.test.ts (g scaffolding). Keep what is right, fix what is wrong. Do not git stash, reset or checkout these files. Do not commit.

DO, in this order, and keep turns low (each test line is a long run — run one line at a time, foreground, only when you have changed something it covers):
1. Run `bun run typecheck` from server/ and fix.
2. Run test line A, then B, then C (below). Fix failures in code first; change an existing expect line only within C2.md's class. jobsRedDisputeReview.test.ts :191, :227, :246 are expected to need changes (see C2.md).
3. Review every existing-test change already in the tree (the partial diff) against the C2.md class: reply-sequence/stub scaffolding is allowed; every changed expect line must check exactly the replaced trigger (dispute at 2nd same failure, its events/step, attempt counts from waiting for a 2nd attempt) with the FR243 replacement. Note: jobsRedDispute.test.ts "AC1: no dispute when the failure differs between the two attempts" now expects opened/decided 1 — list it; do not rename the test title (titles are not expect lines; mention it under Unresolved).
4. Write .harness/evidence/M63zzzzzzd-C2-expects.md: EVERY changed existing expect line across all test files (the partial's and yours), as `file:line` / old / new / why it is exactly the replaced trigger; and list every scaffolding-only change separately (file:line, what).
5. Append your red/green notes and test counts to .harness/evidence/M63zzzzzzd-C2-worker.log.
If any expect line OUTSIDE the class would have to change, stop and return BLOCKED with that list.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redDispute.ts, server/src/jobs/offLimitsDecision.ts (only if needed)
- server/src/http/jobsRedDispute.test.ts, server/src/http/jobsRedDisputeReview.test.ts, server/src/http/jobsOffLimitsDecision.test.ts, server/src/http/jobsOffLimitsDecisionOnce.test.ts — expect lines only within the class, plus minimal reply/stub scaffolding; never delete or weaken a test
- .harness/evidence/M63zzzzzzd-C2-worker.log, .harness/evidence/M63zzzzzzd-C2-expects.md

Tests (each line its own foreground call; never background):
A: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsStale.test.ts src/jobs/offLimitsDecision.test.ts
B: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedDisputeReview.test.ts src/jobs/redDispute.test.ts src/jobs/redDisputeVerdict.test.ts
C: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedDispute.test.ts
D: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsAllow.test.ts src/http/jobsOffLimitsDecisionRed.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts
E: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-disputes.test.ts scripts/e2e-runner-offlimits.test.ts
F: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
(Run D and E once at the end.)

If you are running low on turns before all lines pass: stop, write what passes/fails and what remains to .harness/evidence/M63zzzzzzd-C2a-handoff.md, and return CONTINUE with that path.

Return:
- Summary (trigger as finished; fixed-rules-first handling; what happened to disputeRedTest's two-in-a-row path)
- Changed existing expect lines (file:line old/new why) — and scaffolding-only changes
- Files changed
- Tests run (pass/fail counts per line A-F)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
