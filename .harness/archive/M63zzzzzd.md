## M63zzzzzd — When no fixed rule decides a dispute, the job's review model judges whether the locked test is wrong; a "wrong" verdict unlocks it for a rewrite, a "right" verdict keeps it locked, and every dispute shows in the e2e run report

Status: DONE

### Outcome

FR223 (AC222), second part (first part M63zzzzzc). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). If no fixed rule decides, the job's review model (never the worker or the job model's own green attempt) judges, from the task, the scenario, the test and the failure, whether the test is wrong. Wrong: the test is unlocked and a new red test is written as in M63zzzzzc. Right: the test stays locked and the task goes on as today. Interpretation (recorded): a verdict that cannot be read leaves the test locked, recorded with decider "review model" and its outcome. Every dispute, its decider (rule name or "review model") and outcome appear in the e2e run report (server/scripts/e2e-runner.ts report). Applies to the real app. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: FR223. Traces to: FR223, AC222, FR221, FR222, FR82. Depends on: M63zzzzzc.

### Architecture

C16, C4, C9

### As-Built

.harness/as-built/M63zzzzzd.md — RECORDED — components C4, C16, NEW-e2e-runner; 11 of 49 files attributed; 5 edges; 3 claim mismatches (C9 claimed but no ops/ file changed; e2e runner observed but not claimed; C16 defined in Deviations D-M36-1, not Components)

### Acceptance Criteria

- [x] **M63zzzzzd-AC1**: With no fixed rule deciding, a stub review model's "wrong" verdict unlocks the test and a new red test for the same scenario is written and gated as in M63zzzzzc; the recorded model calls show the judgement went to the job's review model with the task, scenario, test and failure, not to the worker or the job model's green attempt.
- [x] **M63zzzzzd-AC2**: A "right" verdict keeps the test locked and the task goes on as today; an unreadable verdict also leaves it locked; both recorded as job events with decider "review model" and the outcome.
- [x] **M63zzzzzd-AC3**: Runner tests show each dispute (job, task, decider, outcome) listed in the e2e run report.
- [x] **M63zzzzzd-AC4**: The FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; existing test assertions unchanged; server typecheck and the focused tests pass with counts recorded.

### Baseline

47ce632c045e511b89c14b7f43e60f619c40d6b3 on m63zzzzzd-review-model-dispute (branched from m63zzzzzc-red-test-dispute; pre-existing untracked/modified files under .harness/evidence/e2e/, reports/, research_notes/, server/fixtures/, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts are not this milestone's and were not committed)

### Evidence

- Size check at pickup: 4 criteria; shape OK (AC1/AC2 through the HTTP job API with a stub model, AC3 through the e2e runner); complexity signals: none (jobs dispute path, rules module, runner report: 3 subsystems, ~3 production files, 2 worker tasks). Archived M63zzzzzb before planning (state file 4646 -> 4602 lines).
- Tasks: T1 dispute review-model judge (Mid, sonnet, ORDINARY_IMPLEMENTATION, packet .harness/tasks/M63zzzzzd-T1.md); T2 run report disputes section (Cheap, haiku, BOUNDED_LOW_RISK, packet .harness/tasks/M63zzzzzd-T2.md); session rules .harness/tasks/_M63zzzzzd-rules.txt.
- T1 review model judges an undecided dispute: Mid attempt 3 FAIL (rewritten test byte-identical so no new sha shown; no job model_calls record; step-label cast) -> Top attempt 4 PASS (escalated tier after a falsified Mid attempt). Verifier .harness/evidence/M63zzzzzd-T1-verifier-a4.log. Files: server/src/jobs/jobs.ts (judgeDispute), redRules.ts (row dispute-review-model, parseDisputeVerdict, disputeReviewDecidedDetail), jobModel.ts (step union), server/src/http/jobRoutes.ts (disputeReview option, default on); tests new server/src/http/jobsRedDisputeReview.test.ts (AC1 wrong -> rewritten test locked with new sha, one review-model request with goal/scenario/test/failure, one model_calls entry on the review model; AC2 right and unreadable keep the lock with exact details; disputeReview off -> no request, decided by none), new server/src/jobs/redDisputeVerdict.test.ts. Only change to an existing test file: `disputeReview: false` in makeServer of server/src/http/jobsRedDispute.test.ts (a setup line, no expect).
- T2 run report disputes: Cheap attempt 1 PASS. Verifier .harness/evidence/M63zzzzzd-T2-verifier.log. server/scripts/e2e-runner.ts disputeLines + "## Red-test disputes" section; new server/scripts/e2e-runner-disputes.test.ts (rule/wrong, review model/right, review model/unreadable verdict, none/undecided lines; absent heading; raw odd detail). Commit 088cca52.

### Validation

- Reviewer to run from server/, each its own foreground call: groups G1-G7, G8a, G8b, G9, G10, R, TC in .harness/tasks/_M63zzzzzd-rules.txt (G10 add src/jobs/redDisputeVerdict.test.ts). FR221 gate corpus: `cd server && bun test src/jobs/gateCorpus.test.ts` (in G1). Compare with .harness/evidence/M63zzzzza-review.log (G1 gate and replay lines identical at task verification; G4 known 7 redTaskFileImport failures). Test-assertion check: `git diff -U0 47ce632c -- 'server/src/**/*.test.ts' 'server/scripts/*.test.ts'` (new files plus the one disputeReview: false setup line only).
- Task-level verifier results: G10 36/0/255, G9 14/0/460, G1 206/0/491, G6 33/0/251, R 23/0/2211, TC exit 0.
- Cycle 1 corrections (C1 verifier): G7 30/0/210, G10 36/0/255, TC exit 0. Re-review should re-run G1-G6, G8a, G8b, G9, R as well and confirm G1-G8 back to 790 pass / 7 known redTaskFileImport fails.

### Review

- Cycle 1: report .harness/reviews/M63zzzzzd-cycle1.md (CHANGES REQUIRED: F1 BLOCKER, F2 OPTIONAL, F3 OPTIONAL). Pre-correction: 5a92ec6f25dad3405f18c0fadd7416bc1f890d57
- Cycle 1 corrections: C1 (F1+F2+F3) Cheap (haiku, BOUNDED_LOW_RISK), attempt 1 PASS, commit cee37688, verifier .harness/evidence/M63zzzzzd-C1-verifier.log. Correction diff 5a92ec6f..cee37688. Files the corrections changed (git diff --name-only, server/ only): server/src/http/jobsRedDisputeReview.test.ts (F3), server/src/http/jobsRedSendBack.test.ts (F1), server/src/jobs/jobs.ts (F2). No file outside the findings.
- Cycle 2: PASS (tier Mid, sonnet, reason CHEAP_CORRECTION_FLOOR; scope the correction diff 5a92ec6f..fb1ae519, all criteria re-graded) — evidence .harness/evidence/M63zzzzzd-review-c2.log; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; cycle-1 F1, F2, F3 confirmed resolved. Focused groups G1-G10, R and typecheck re-run by the reviewer (G1-G8 790 pass / 7 known redTaskFileImport fails, back to baseline; G7 30/0); full suite not run (owner focused-tests rule).

### Review Cycles

1

### Follow-ups

- Runner disputeLines accepts only the four named outcomes; any other outcome word is listed raw (T2 verifier note).
- The dispute review loads the review model then the job model again: one model swap per undecided dispute on the real server.
- Second part of the FR223 split (see M63zzzzzc). 4 criteria. Interpretation recorded: unreadable verdict leaves the test locked.
- Owner decision 2026-11-13 (fix cycle 1, F1, asked in chat, answer "Yes, add the line (Recommended)"): approved one setup line `disputeReview: false` in the createServer jobs options of server/src/http/jobsRedSendBack.test.ts. Covers only that file and that line; no expect/assertion change; a one-off, not a standing rule.
