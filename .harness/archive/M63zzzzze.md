## M63zzzzze — A task may edit, and read as its own, any file its job may change, a file outside the job is still refused, its own red test must still fail first, and a task whose work an earlier task already did takes the already-done path

Status: DONE

### Outcome

First part of FR224 (AC223), split at planning on signals SUBSYSTEMS_GT_3 (edit boundary, reads-as-own, checks, plan and split repairs) and MULTIPLE_OUTCOMES (the task boundary itself, and the plan checks and repairs that enforce it, are separately demonstrable); the seam is the boundary here, the plan checks, repairs and send-backs in M63zzzzzf. Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Owner chose "Any file in the job (Recommended)". The boundary for edits, reads-as-own and checks becomes the job's allowed files, not the task's. A file outside the job is still refused. Each task's own red test must still fail before its work begins; a task whose work an earlier task already did goes the existing already-done path (FR216, FR220). Existing test assertions that check exactly per-task ownership may be updated as one class (each listed in Evidence); interpretation (recorded): FR221 corpus cases whose right answer was exactly a per-task ownership refusal are relabelled under the same class agreement, each listed in Evidence; any other assertion or label change is a stop for the owner. Applies to the real app. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: none (traces only). Traces to: FR224, AC223, FR216, FR220, FR221. Depends on: M63zzzzzd.

### Architecture

C16, C4

### As-Built

.harness/as-built/M63zzzzze.md — RECORDED — components C16, C4; 6 of 6 files attributed; 2 edges; 2 claim mismatches (C4 claimed but only C4 test files under server/src/http/ changed, no C4 production source; C16 defined in Decision D-M36-1, not Components)

### Acceptance Criteria

- [x] **M63zzzzze-AC1**: Tests driving a job over the job HTTP routes show a later task's edit of a file an earlier task of the same job owns allowed and its read of it treated as its own, and an edit of a file outside the job's allowed files refused as today.
- [x] **M63zzzzze-AC2**: A task's own red test still has to fail before its work begins; a task whose work an earlier task already did ends on the existing already-done path (FR216, FR220).
- [x] **M63zzzzze-AC3**: Changed existing assertions and relabelled corpus cases are only ones that check exactly per-task ownership, each listed in Evidence; the FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; server typecheck and the focused tests pass with counts recorded.

### Baseline

2c41649686c0e8d3c4d386806be4a6abce58b676 on m63zzzzze-job-wide-files

### Evidence

- Handoff 1 (implementation, no task run yet): T1 planned, packet .harness/tasks/M63zzzzze-T1.md, session rules .harness/tasks/_M63zzzzze-rules.txt (groups G1-G11, R, TC; assertion class defined there). Routing T1: Top (opus), CROSS_CUTTING. Remaining: dispatch T1 worker, verifier, commit, then Validation and REVIEW.
- T1 — job-wide file boundary   Top (opus), CROSS_CUTTING, attempt 4: worker CONTINUE at turn limit (handoff .harness/evidence/M63zzzzze-T1-handoff.md) → continuation 1 at Top, PASS; verifier PASS (.harness/evidence/M63zzzzze-T1-verifier.log); commit 3be82609. `jobFiles(job, ownFirst?)` in server/src/jobs/jobs.ts used at the green/single edit gate, refactor gate and guard, after-green guard (guardAndCommit), redEditHandled/checkRed (same-job fileOwners removed), disputeRedTest and the green/single prompts. Red stage still writes only its test file; laterJobFiles and earlierTaskListsFile unchanged; workerTurn.ts and redRules.ts unchanged.
- AC1: server/src/http/jobsJobWideFiles.test.ts "M63zzzzze-AC1 (a, b)" (task 2 green edit of task 1's src/greet.ts applied on disk, no "Rejected"; src/other.ts refused with today's `Rejected: "src/other.ts" is not one of this task's files`; task 2's red test reading greet.ts not sent back) and "M63zzzzze-AC1 (a)" (read of another same-job task's file not sent back).
- AC2: same file, "M63zzzzze-AC2 (a)" (red test passing before work still refused: "Red stage: the new test passed before any code was written", today's wording; no task_already_done) and "M63zzzzze-AC2 (b)" (task_already_done "task 2: its checks already pass after an earlier task's commit; nothing to build; the new test is kept", ready_for_sign_off).
- AC3 assertion changes (per-task-ownership class, verifier confirmed same-job files): (1) server/src/http/jobsRedOutOfTaskWarning.test.ts AC196 (b) ~113-120 — old: check_failed with "may not create" and `" (they belong to task 2)"`; new: no such detail, red_passed and a settled state; replies extended to [edit, finish x4]; `red_out_of_task_warning` absence kept; config/owned.json is listed by task 2 of the same plan. (2) server/src/http/jobsRedTestShape.test.ts FR182 ~249-262 — old: "reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3)", reds [], not protected, no red_passed; new: no such detail, reds > 0, protected, red_passed; files listed by tasks 2 and 3 of the same plan. No gate-corpus labels changed (empty diff under server/fixtures/gate-corpus/ against 2c416496).

### Validation

- Task verifier (.harness/evidence/M63zzzzze-T1-verifier.log): `cd server && bun test src/http/jobsJobWideFiles.test.ts` 5/0/19; G5a 68/0/2243; G5b 11/0/130; G6 33/0/251; G7 30/0/210; G1 206/0/491 (gate count and replay lines identical to .harness/evidence/M63zzzzza-review.log); G3 109/0/260; G4 174 pass / 7 fail (the known redTaskFileImport seven, same diff) / 273; G11 40/0/212; TC exit 0.
- Reviewer to run from server/, each its own foreground call: the new file, groups G1-G4, G5a (5 src/jobs files), G5b (3 src/http files), G6, G7, G8a, G8b, G9, G10, G11, R, TC per .harness/tasks/_M63zzzzze-rules.txt. FR221 gate corpus: `cd server && bun test src/jobs/gateCorpus.test.ts` (in G1). Expect G1-G8 at 790 pass + new tests, 7 known redTaskFileImport failures. Assertion check: `git diff -U0 2c416496 -- 'server/src/**/*.test.ts' 'server/scripts/*.test.ts' server/fixtures/gate-corpus/` (new file plus the two listed rewrites only).

### Review

- Cycle 1: report .harness/reviews/M63zzzzze-cycle1.md (CHANGES REQUIRED, scope SUBSTANTIVE: F1 IMPORTANT, F2 OPTIONAL; AC1 PASS, AC2 FAIL, AC3 PASS). Pre-correction: 5e269b9ba1e8f389762c5ac0611201db92c7f62a
- Cycle 1 corrections: C1 (F1 IMPORTANT + F2 OPTIONAL), routed Mid (sonnet, ORDINARY_IMPLEMENTATION). Mid attempt 3 FAIL (verifier .harness/evidence/M63zzzzze-C1-verifier.log: all groups pass, but F2 wording half done, no F2 test, AC2 (a) no direct no-green assertion) → Top (opus) attempt 4 PASS (verifier .harness/evidence/M63zzzzze-C1-verifier-a4.log), commit 3452aa42. F1: the FR205 (1) already-done trigger also fires when `git diff --name-only <job.worktree.base_commit> HEAD` (earlier tasks' committed changes only) includes one of this task's files (helper earlierTasksChangedFile in redRules.ts; earlierTaskListsFile, checkOnlyTaskPasses, guardAndCommit and the event text unchanged). Interpretation (recorded): FR224's "a task whose work an earlier task already did goes the existing already-done path" covers an earlier task that changed the file without listing it; the reviewer's preferred deterministic correction, no requirement wording changed. F2: refactor prompt lists jobFiles(job, task) and says "in one of this job's files"; refusal wording in workerTurn.ts/taskGuards.ts unchanged.
- Correction diff 5e269b9b..3452aa42. Files the corrections changed (server/): server/src/http/jobsJobWideFiles.test.ts (F1, F2), server/src/jobs/jobs.ts (F1, F2), server/src/jobs/redRules.ts (F1), server/src/jobs/earlierTasksChanged.test.ts (NEW — a unit test for the F1 helper; NO finding named this file, so it is a file outside the findings). No existing assertion that existed at 2c416496 changed in this cycle (only tests in jobsJobWideFiles.test.ts, added by this milestone, and the new file).
- Cycle 1 validation (verifier a4): jobsJobWideFiles + earlierTasksChanged 10/0/39; G5a 68/0/2243; G5b 11/0/130; G7 30/0/210; G8b 21/0/96; G11 40/0/212; G1 206/0/491 (gate and replay lines identical to .harness/evidence/M63zzzzza-review.log); TC exit 0. Not re-run this cycle: G2, G3, G4, G6, G8a, G9, G10, R.
- Cycle 2: report .harness/reviews/M63zzzzze-cycle2.md (CHANGES REQUIRED, scope SUBSTANTIVE: F3 IMPORTANT; F1, F2 resolved; AC1 PASS, AC2 FAIL, AC3 PASS; validation log .harness/evidence/M63zzzzze-cycle2-review.log). Review tier Top (opus), scope widened to the whole milestone (diff 2c41649686c0e8d3c4d386806be4a6abce58b676..27f2cfc8) because cycle 1's correction changed server/src/jobs/earlierTasksChanged.test.ts, which no finding named. Pre-correction: 27f2cfc85bcf48752176e4d681a4b206265918a5
- Cycle 2 corrections: C2 (F3 IMPORTANT), routed Mid (sonnet, ORDINARY_IMPLEMENTATION). Mid attempt 3 PASS (red run before fix .harness/evidence/M63zzzzze-C2-red.log; verifier .harness/evidence/M63zzzzze-C2-verifier.log), commit 8f38f0b7. The FR205 (1)/FR224 earlier-commit diff now starts at `fixRoundBase(job) ?? job.worktree.base_commit` (jobs.ts ~4811); new test jobsJobWideFiles.test.ts "M63zzzzze-C2 F3" (send-back round: task 2's red passing at once against round 1's src/b.ts is turned down, no task_already_done; guard asserts src/b.ts in base_commit..HEAD).
- Correction diff 27f2cfc8..8f38f0b7. Files the corrections changed (server/): server/src/jobs/jobs.ts (F3), server/src/http/jobsJobWideFiles.test.ts (F3; the review named this file for the new test). No correction touched a file no finding named. (.harness/ record files and the cycle-2 review report are also in the range.) No existing assertion changed (test file insertions only).
- Cycle 2 validation (verifier): jobsJobWideFiles + earlierTasksChanged 11/0/45; G7 30/0/210; G5b 11/0/130; jobsLockedCheckFixRound + jobsStuckExits 10/0/147; G1 206/0/491 (gate and replay lines identical to .harness/evidence/M63zzzzza-review.log); TC exit 0. Not re-run this cycle: G2, G3, G4, G5a, G6, G8a, G8b, G9, G10, G11, R.
- Review after fix cycle 2: PASS. Tier Mid (sonnet), reason MID_ROUTED_CORRECTION (C2 Mid-routed, touched only files F3 named), scope correction diff 27f2cfc85bcf48752176e4d681a4b206265918a5..b1eca423. AC1 PASS, AC2 PASS, AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer ran jobsJobWideFiles 8/0/41, G1 206/0/491 (already-done corpus 3 cases, 3 right), jobsRedGreen+jobsRedAlreadyDone+jobsRedSendBack+jobsWorkerEdits+jobsRedForcedSendBack 32/0, TC exit 0; it did not re-run G2-G11 or R this pass (full set ran at cycle 2 review, .harness/evidence/M63zzzzze-cycle2-review.log). No report file (PASS).

### Review Cycles

2

### Follow-ups

- FR224 split into M63zzzzze and M63zzzzzf (owns FR224) on signals SUBSYSTEMS_GT_3 and MULTIPLE_OUTCOMES. 3 criteria. Interpretation recorded: per-task-ownership corpus labels are in the same class as the test assertions.
- refactorMessage prompt still lists only task.files although the refactor gate and guard accept job files (wording only).
- Gate corpus / redReplay recorded red cases with same-job fileOwners still print "(they belong to task N)" when replayed through the unchanged rules; the live server no longer passes same-job owners. Relabelling would be a corpus class change (not done).
- The after-green changed-file guard's out-of-job refusal wording is not separately asserted by the new test (only the worker edit refusal).
- Packet named "It must fail first." for AC2-a; that wording is the scenario fail-first check; a passing red unit test is refused with "Red stage: the new test passed before any code was written" (today's), which the test asserts.
- Refactor user message in server/src/jobs/taskRefactor.ts (refactorMessage) still says "tidy-up of the task's files only" while its file list is the job's files (wording; outside C1's allowed files).
- .harness/milestones.md is ~4600 lines, far past the 400-line archiving threshold; archiving settled milestones not done this phase.
