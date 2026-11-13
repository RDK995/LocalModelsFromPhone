## M63zzzzzc — When a task's green attempts fail twice in a row with the same failure against its locked red test, the server opens one dispute, and a fixed rule that proves the test cannot pass unlocks it so a new red test for the same scenario is written, failing first and passing the red gate before it is locked

Status: DONE

### Outcome

First part of FR223 (AC222), split at planning on signals CONCURRENCY_LIFECYCLE (a locked test is unlocked and relocked inside a running task) and SUBSYSTEMS_GT_3 (green ladder, red-stage gate, review model, e2e run report); the seam is the decider: fixed rules here, the review model and the run report in M63zzzzzd. Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Owner chose "Rules, then checker (Recommended)". After 2 green attempts in a row against a locked red test with the same failure (same failing assertion or error) the server opens a dispute for that task; fixed rules that prove the test cannot pass are tried (it reads outside the project; it needs a file no task of the job may create; it crashes before any assertion; it contradicts another locked check of the job), as rows of the FR222 table where they fit. A rule that decides "wrong" unlocks the test and a new red test is written for the same scenario; it must fail first and passes the same red-stage gate before it is locked. Until M63zzzzzd, a dispute no rule decides leaves the test locked and the task goes on as today. At most one dispute per task; after it the task goes stuck or asks as today. The worker cannot open or win a dispute and cannot change the locked test. Every dispute, its decider (rule name) and outcome are job events. Applies to the real app. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: none (traces only). Traces to: FR223, AC222, FR221, FR222. Depends on: M63zzzzzb.

### Architecture

C16, C4

### As-Built

.harness/as-built/M63zzzzzc.md — RECORDED — components C16, C4; 6 of 45 files attributed; 1 edge; 2 claim mismatches (C4 only a test file in its location; C16 defined in Deviations D-M36-1, not Components)

### Acceptance Criteria

- [x] **M63zzzzzc-AC1**: Tests driving a job over the job HTTP routes with a stub model show a dispute opened after 2 green attempts in a row with the same failing assertion or error against the locked red test, and none opened when the failure differs between the two attempts.
- [x] **M63zzzzzc-AC2**: For each fixed rule (reads outside the project; needs a file no task of the job may create; crashes before any assertion; contradicts another locked check of the job) a test shows the wrong test unlocked and a new red test for the same scenario written, which must fail first and pass the red-stage gate before it is locked (a new test that passes at once or fails the gate is not locked).
- [x] **M63zzzzzc-AC3**: A second qualifying failure run on the same task after its dispute opens no second dispute and the task goes stuck or asks as today; the worker cannot open a dispute or change the locked test (its edits to the locked test refused as today); a dispute no rule decides leaves the test locked.
- [x] **M63zzzzzc-AC4**: Each dispute, its decider (rule name) and outcome are job events readable from GET /v1/jobs/{id}; the FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; existing test assertions unchanged; server typecheck and the focused tests pass with counts recorded.

### Baseline

677416caad15f70074385ecdf97c6fa9c9a6ec78 on m63zzzzzc-red-test-dispute

### Evidence

- T1 (Mid, attempt 3, PASS): dispute rows and detectors (server/src/jobs/redDispute.ts, redRules.ts); verifier `.harness/evidence/M63zzzzzc-T1-verifier.log`: redDispute.test.ts + redRules.test.ts 22 pass 0 fail 487 expect; G1 206 pass 0 fail 491 expect with gate/replay lines = BEFORE; typecheck exit 0.
- T2 (Top DIFFICULT_CONCURRENCY, attempt 4: first worker INTERRUPTED at its turn limit, no rung spent; continuation 1 PASS, commit 71b2d158): dispute wired into climbLadder (jobs.ts disputeRedTest, after the refused-edit send-back, before the attempt cap and every rung; returnTestToRed shared with sendRedTestBack), redRules.ts disputeOpenedFor/disputeDecidedDetail, HTTP tests server/src/http/jobsRedDispute.test.ts (AC1 same/different failure; AC2 one test per rule incl. passes-at-once and gate-failing rewrites not locked; AC3 refused edit, no second dispute then stuck at cap, undecided keeps sha256; AC4 events from GET /v1/jobs/{id}). Verifier `.harness/evidence/M63zzzzzc-T2-verifier.log`: dispute+unit 32 pass 0 fail 600 expect; red HTTP group 41/0/277; gate/replay group 185/0/406; G7 30/0/210; G8b 21/0/96; typecheck 0; no pre-existing test file modified. Worker log `.harness/evidence/M63zzzzzc-T2-worker.log` claims G1-G8 790 pass, 7 known fail, 4332 expect (not re-run by verifier).

### Validation

- Reviewer to run from server/, each its own foreground call: G1-G7, G8a, G8b, G9, TC in .harness/tasks/_M63zzzzzc-rules.txt, plus `bun test src/http/jobsRedDispute.test.ts src/jobs/redDispute.test.ts`; compare with .harness/evidence/M63zzzzza-review.log (before: G1-G8 790 pass, 7 known redTaskFileImport fail, 4332 expect; gate and replay lines verbatim; G9 grows from new blocks only). Test-assertion check: `git diff -U0 677416ca -- 'server/src/**/*.test.ts'` (new file jobsRedDispute.test.ts and new blocks in redDispute.test.ts only).

### Review

- Cycle 1: CHANGES REQUIRED (SUBSTANTIVE) — report .harness/reviews/M63zzzzzc-cycle1.md, evidence .harness/evidence/M63zzzzzc-review.log, diff 677416ca..0a2c8b11; AC1-AC4 PASS; 0 BLOCKER, 1 IMPORTANT (F1 once-per-task key is the test path across the job), 2 OPTIONAL (F2 doubled full stop, F3 reads-outside on a self-written scratch file). Pre-correction: 0a2c8b114fbe63b802dfce094ccf0dd16c220735 (recorded before routing).
- Cycle 1 fix (complete): T4 (Cheap BOUNDED_LOW_RISK, attempt 1, PASS; verifier .harness/evidence/M63zzzzzc-T4-verifier.log: redDispute.test.ts 15/0/46, typecheck 0; commit 3286575a) corrects F3. T3 (Mid ORDINARY_IMPLEMENTATION, attempt 3, PASS; verifier .harness/evidence/M63zzzzzc-T3-verifier.log: jobsRedDispute+redRules 24/0/570, jobsRedGreen+SendBack+SplitReset 22/0/146, gateCorpus+redReplay 172/0/379, typecheck 0; commit 288c4d25) corrects F2 and the F1 key (decision: task number + path from persisted events; first split sub-task inherits the parent's dispute, later sub-tasks open their own). T3b (Top, Escalated: tier from T3, attempt 4, PASS; verifier .harness/evidence/M63zzzzzc-T3b-verifier.log: bun test src/http/jobsRedDispute.test.ts 11 pass 0 fail 122 expect, exit 0, +15/-0 lines; commit 792bc82c) adds F1's suggested job-API test: two tasks sharing src/loud.test.ts, task 1 undecided dispute, task 2 opens its own (2 opened events, task 1:/task 2: prefixes, same path); running it showed T3's stated blocker does not exist. Correction files (git diff --name-only 0a2c8b11 792bc82c -- server): server/src/http/jobsRedDispute.test.ts, server/src/jobs/jobs.ts, server/src/jobs/redDispute.test.ts, server/src/jobs/redDispute.ts, server/src/jobs/redRules.test.ts, server/src/jobs/redRules.ts. Files not named by any cycle-1 finding: server/src/jobs/redRules.test.ts (new unit blocks for disputeOpenedFor/disputeFeedback) and server/src/jobs/redDispute.test.ts (new F3 unit blocks; F3 asked for a unit case but did not name the file). No production file outside the findings changed. Uncommitted outside .harness/: only the pre-existing server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/, server/fixtures/ (not this milestone's).
- Cycle 2: PASS (tier Top, opus, reason TOP_ROUTED_TASK_IN_DIFF; scope widened to the whole milestone because corrections touched files no cycle-1 finding named) — diff 677416ca..ae766e25, evidence .harness/evidence/M63zzzzzc-cycle2-review.log; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; cycle-1 F1, F2, F3 confirmed resolved. Focused groups G1-G9 and typecheck re-run by the reviewer (G1-G8 790/7 known/4332, same as before); full suite not run (owner focused-tests rule).

### Review Cycles

1

### Follow-ups

- Size check 2026-11-13: 4 criteria; entry point the job HTTP routes (AC1, AC4); one remaining signal CONCURRENCY_LIFECYCLE (lock/unlock/relock inside a running task) -> seam check: the planning seam (fixed-rule decider here, review model and run report in M63zzzzzd) holds, no further split. M63zzzzza archived (milestones.md 4672 -> 4628 lines).
- T1 interpretation (not a deviation): "contradicts another locked check" is detected statically as the same `expect(<expr>)` with a different literal in another protected test; "reads outside the project" by a static source scan (the existing outsideEnoentReads works on run output).
- FR223 split into M63zzzzzc and M63zzzzzd (owns FR223) on signals CONCURRENCY_LIFECYCLE and SUBSYSTEMS_GT_3. 4 criteria. Entry point: job HTTP routes.
- T2 interpretation (not a deviation): the dispute runs before the attempt-cap check, so a test a rule finds wrong on the attempt that reaches the cap goes back to red (attempt refunded) instead of the task going stuck, as the refused-edit send-back does. Once-per-task is keyed on the locked test file path (a split sub-task with a different test file can open its own).
- T2 note: disputeDecidedDetail and disputeOpenedFor are helpers in redRules.ts, not table rows (like T1's sameFailureReason); under a strict FR222 reading the decided-detail wording could become a row.
- milestones.md is ~4640 lines but nothing is archivable: the only settled unarchived milestone is M63zzzzzb (most recently settled); M64 is BLOCKED; the rest are TODO.
