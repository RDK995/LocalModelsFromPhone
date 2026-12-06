## M63zzzzzg — In an e2e run, a job waiting on a task question is answered by a fresh headless Claude stand-in that picks one option with a one-line reason, the runner sends it and the run goes on (at most 3 per run), and the run report lists each helped answer and gives the result FAIL (helped N)

Status: DONE

### Outcome

First part of FR225 (AC224), split at planning on signals SUBSYSTEMS_GT_3 (runner, driver sessions, run report, round log, run table, end condition, diagnosis) and MULTIPLE_OUTCOMES (a run that carries on, and how the loop counts and diagnoses it); the seam is the runner here, the driver's round log, run table, end condition and diagnosis in M63zzzzzh. Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Owner chose "Stand-in answers (Recommended)"; amends FR135 and FR137. When a test-server job waits on a task_question, the e2e runner (server/scripts/e2e-runner.ts) gives the question, its options and the job's recent failure to a fresh headless Claude session (as the driver's other steps, server/scripts/e2e-driver-sessions.ts) acting for the owner, which picks one option with a one-line reason; the runner sends that choice through the existing answer route and the run continues. At most 3 helped answers per run; a 4th task question ends the run as today. A run with any helped answer is never a pass: the run report gives "FAIL (helped N)" and lists every helped answer (job, task, question, options, choice, reason). The real app is unchanged: the owner is still asked. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: none (traces only). Traces to: FR225, AC224, FR135, FR137. Depends on: M63zzzzzf.

### Architecture

C9

### As-Built

.harness/as-built/M63zzzzzg.md — RECORDED: C9; 5 of 6 files attributed; 3 edges; 2 claim mismatches (C9 Location ops/ vs server/scripts/; pre-existing unmapped untracked files)

### Acceptance Criteria

- [x] **M63zzzzzg-AC1**: Runner tests (stub server and stub stand-in session) show a task_question's question, options and the job's recent failure given to a fresh stand-in session, its chosen option sent through the existing answer route, and the run going on.
- [x] **M63zzzzzg-AC2**: Up to 3 helped answers are given in one run; a 4th task question ends the run as today.
- [x] **M63zzzzzg-AC3**: The run report lists each helped answer (job, task, question, options, choice, reason) and gives the run's result as "FAIL (helped N)", never a pass, even when every job is approved.
- [x] **M63zzzzzg-AC4**: The real app's task question behaviour is unchanged (the existing server task-question tests pass with no assertion changed and no server/src change from Baseline); the FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; the focused runner tests pass with counts recorded.

### Baseline

e06a092bb3dc0e9530efe1d92969363b5285ddf9 on m63zzzzzg-stand-in-answers

### Evidence

- T1 — runner stand-in answers, limit, report: Mid (sonnet), attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Verifier confirmed; commit 5da222ae. Packet .harness/tasks/M63zzzzzg-T1.md.
- AC1-AC3: server/scripts/e2e-runner-stand-in.test.ts (AC1 choice sent to /v1/jobs/{id}/task-question and run reaches sign-off; AC2 3 helped then 4th ends run, stand-in not called a 4th time; AC3 pass false, "- Result: FAIL (helped 1)", "## Helped answers" line with job, task, question, options, choice, reason; unusable reply ends run naming the job); helpers in server/scripts/e2e-driver-sessions.test.ts ("the stand-in helpers (M63zzzzzg, FR225)").
- AC4: git diff e06a092b -- server/src empty; jobsLadder + gateCorpus 167/0; focused runner groups below.
- Artifacts: .harness/evidence/M63zzzzzg-T1-verifier.log, .harness/evidence/M63zzzzzg-T1-worker.log

### Validation

- G1 `cd server && bun test scripts/e2e-runner-stand-in.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-resume.test.ts` → exit 0, 137/0/2586
- G2 `cd server && bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner-features.test.ts scripts/e2e-runner-job-question-text.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-package.test.ts scripts/e2e-runner-warnings.test.ts` → exit 1, 25/2/130; both fails are e2e-runner-busy.test.ts M63zk-AC4 and fail identically at baseline e06a092b (verifier, 2 runs per tree) — pre-existing
- G3 `cd server && bun test src/http/jobsLadder.test.ts src/jobs/gateCorpus.test.ts` → exit 0, 167/0/470 (real-app task question + FR221 gate corpus)
- `cd server && bun run typecheck` → exit 0

### Review

Cycle 1 (full milestone, diff e06a092b..9880ade8): PASS, reviewer tier Mid (sonnet), reason MID_ROUTED_IMPLEMENTATION. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL.

### Review Cycles

0

### Follow-ups

- Pre-existing at baseline: server/scripts/e2e-runner-busy.test.ts two M63zk-AC4 tests fail (the test server pauses the feature at the checks fix-up, "menu jobs pick only listed steps, not a new step"); not caused by this milestone.
- milestones.md remains ~4540 lines after archiving the only eligible full entry (M63zzzzze); the bulk is ~320 archived stubs, which the archiving rule does not trim.
- FR225 split into M63zzzzzg and M63zzzzzh (owns FR225) on signals SUBSYSTEMS_GT_3 and MULTIPLE_OUTCOMES. 4 criteria. Entry point: the e2e runner.
