## M63zzzzzf — Plan checks, repairs and send-backs that exist only to enforce per-task file ownership are removed or relaxed, so a plan whose check needs another task's file in the same job is accepted, while a check needing a file outside the job is still turned down

Status: DONE

### Outcome

FR224 (AC223), second part (first part M63zzzzze). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Plan checks, repairs and send-backs that exist only to enforce per-task ownership (for example moving a shared check to the last task, rejecting a check that needs another task's file, and scenario placement by per-task files such as gateSharedScenariosLate in server/src/jobs/taskPlan.ts and placeScenariosWhereTheirFilesAre in server/src/jobs/taskPlanScenarioFiles.ts where they exist only for that) are removed or relaxed; each one removed, relaxed or kept is listed in Evidence with its file and reason. Existing per-task-ownership assertions and corpus labels may be updated as one class, each listed; any other change is a stop for the owner. Applies to the real app. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: FR224. Traces to: FR224, AC223, FR221, FR179. Depends on: M63zzzzze.

### Architecture

C16, C4

### As-Built

.harness/as-built/M63zzzzzf.md — RECORDED — components C4, C9, C16; 20 of 51 files attributed (diff plus pre-existing uncommitted/untracked files); 3 edges; 2 claim mismatches (C9 observed only via the pre-existing untracked server/scripts/e2e-runner-package.test.ts, not this milestone's work; C4 claimed but only five C4 test files under server/src/http/ changed, no C4 production source)

### Acceptance Criteria

- [x] **M63zzzzzf-AC1**: Tests over the job and feature HTTP routes with a stub model show a plan (or split) whose check or scenario needs another task's file in the same job accepted with no send-back and no check moved to the last task; each per-task-ownership check, repair or send-back removed, relaxed or kept is listed in Evidence with file and reason.
- [x] **M63zzzzzf-AC2**: A plan check that needs a file outside the job is still turned down as today.
- [x] **M63zzzzzf-AC3**: Changed existing assertions and relabelled corpus cases are only per-task-ownership ones, each listed in Evidence; the FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; the plan replay keeps every accepted id; server typecheck and the focused tests pass with counts recorded.

### Baseline

dfb634b3dcc2618e84d4d98124caf69fcb9ef74c on m63zzzzzf-plan-checks-job-wide

### Evidence

- **M63zzzzzf-AC1**: server/src/http/jobsPlanJobWideChecks.test.ts:125,141 (job plan: task 1 scenario checks task 2's file, accepted as written, nothing moved/refused/added), :152 (goal naming another task's file kept), :163 (unit test file listed by task 2 accepted), :175 (split naming another job file accepted, no move); red-first .harness/evidence/M63zzzzzf-T1-red.log (6 fail/3 pass before production change); inventory of every per-task-ownership site removed/relaxed/kept with file and reason: .harness/evidence/M63zzzzzf-T1-inventory.md section A
- **M63zzzzzf-AC2**: server/src/http/jobsPlanJobWideChecks.test.ts:194 (split file outside the job turned down, same message 'Task 2 names the file "src/elsewhere.ts", which is not one of the failing task's files.'), :208 (scenario path outside project still refused climbs_out; command on a file no task lists still replaced), :219 (validatePlan unit-test file outside the job refused, in-job accepted)
- **M63zzzzzf-AC3**: 19 changed existing assertions across 8 test files, all per-task ownership, each listed in .harness/evidence/M63zzzzzf-T1-inventory.md section B (verifier checked each); no test deleted, no corpus label changed; gateCorpus.test.ts passes unchanged; planReplay.test.ts gateLost==[] passes ('accepted 40 of 180'); typecheck exit 0; G1 125/0/343, G2 215/0/550 (.harness/evidence/M63zzzzzf-T1-verifier.log)
- Tasks: T1 — Top (AMBIGUOUS), attempt 4 INTERRUPTED at 40-turn limit (partial diff on disk) → fresh Top continuation from .harness/tasks/M63zzzzzf-T1-handoff.md PASS; verifier PASS; commit 9bd2780e.
- Cycle 1 corrections: C1 — Mid (ORDINARY_IMPLEMENTATION), attempt 3 PASS; verifier PASS (.harness/evidence/M63zzzzzf-C1-verifier.log); commit 31596a40. F2: split jobFiles is now every other task's files (server/src/jobs/jobs.ts splitTask ~:3544), the failing task's files only in the planAccept listing check; jobsSplitNewTest.test.ts (M51zzn-AC1) passes unedited; new AC2 split case in jobsPlanJobWideChecks.test.ts (parent-only test file no sub-task lists still replaced), red first .harness/evidence/M63zzzzzf-C1-red.log. F1: five HTTP scenario-move assertions updated as per-task ownership and listed in inventory section B (jobsPlanSharedScenario (a)(b), jobsPlanScenarioFiles (a) and (d) — (d) already failing at baseline dfb634b3, now passes — jobsSplitNoScenarios FR218 (2), incl. 'sub-task 1 runs no scenario' -> 'runs at least one', a direct consequence of the removed move). F3: movedDetail removed. Tree: nothing of this milestone left uncommitted outside .harness/ (pre-existing unrelated changes under .harness/evidence/e2e/, server/fixtures/, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts untouched).
- Cycle 2 corrections: C2 — Mid (ORDINARY_IMPLEMENTATION), attempt 3 PASS; verifier PASS (.harness/evidence/M63zzzzzf-C2-verifier.log); commit 61de340a. F1: server/src/http/jobsPlanCheckedFiles.test.ts:96-100 (M63zzzv-AC3, j39xin) updated as per-task ownership (two dev-script holders, task 1 first listing package.json; no 'package.json added to task 2' event), red first .harness/evidence/M63zzzzzf-C2-red.log, listed in inventory section B. Whole HTTP plan/split sweep (every src/http jobsPlan*/jobsSplit* file and every src/http test naming acceptPlanReply|task_splits|plan_normalised|plan_scenarios_moved|plan_files_added|plan_tasks_|splitTask — 27 files) green; no other test failed, no production code changed.

### Validation

- G1 `cd server && bun test src/http/jobsPlanJobWideChecks.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptSplitScenarios.test.ts` → exit 0, 125/0/343 (T1); cycle 1: 126/0/347
- `cd server && bun test src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts` → exit 0, 215/0/550 (gate corpus pass; plan replay accepted 40 of 180, gateLost []) (G2; T1 and cycle 1 identical)
- G3 `cd server && bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitNoScenarios.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts` → exit 0, 35/0/179 (cycle 1)
- G4 `cd server && bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsDelete.test.ts src/http/jobsLadder.test.ts src/http/jobsPlanProjectCommand.test.ts src/http/jobsPlanRequestFiles.test.ts src/http/jobsProgressFields.test.ts` → exit 0, 45/0/668 (cycle 1; G3+G4 = every HTTP plan/split test file per the review's grep)
- Cycle 2 sweep (C2 verifier, from server/, each foreground):
  - H1 `bun test src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanJobWideChecks.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanProjectCommand.test.ts` → exit 0, 46/0/268
  - H2 `bun test src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsPlanRequestFiles.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsPlanThirdAttempt.test.ts` → exit 0, 27/0/130
  - H3 `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitNoScenarios.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts` → exit 0, 181/0/425 (replay accepted 40 of 180; gateLost [] assertions pass)
  - H4 `bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsDelete.test.ts src/http/jobsLadder.test.ts src/http/jobsProgressFields.test.ts` → exit 0, 41/0/652
  - H5 `bun test src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/planAccept.test.ts src/jobs/taskPlan.test.ts` → exit 0, 72/0/186
- `cd server && bun run typecheck` → exit 0 (T1, cycle 1, cycle 2)
- Artifacts: .harness/evidence/M63zzzzzf-C2-verifier.log, .harness/evidence/M63zzzzzf-C2-H1..H5.log, .harness/evidence/M63zzzzzf-T1-verifier.log, .harness/evidence/M63zzzzzf-T1-worker.log, .harness/evidence/M63zzzzzf-C1-verifier.log, .harness/evidence/M63zzzzzf-C1-G1..G4.log

### Review

- Cycle 1: .harness/reviews/M63zzzzzf-cycle1.md — CHANGES REQUIRED (opus, SUBSTANTIVE): F1 BLOCKER (5 HTTP plan/split tests fail at HEAD, outside recorded groups), F2 IMPORTANT (split mode counts failing task's own files as the job's after the splice), F3 OPTIONAL (unused movedDetail). Pre-correction: 5695983c4fbbc9023bf03e26de18ad1f2f12c687
  - Correction diff `git diff 5695983c 31596a40` — files changed: server/src/jobs/jobs.ts (F2), server/src/jobs/planAccept.ts (F3), server/src/http/jobsPlanJobWideChecks.test.ts (F2 suggested case), server/src/http/jobsPlanSharedScenario.test.ts, server/src/http/jobsPlanScenarioFiles.test.ts, server/src/http/jobsSplitNoScenarios.test.ts (F1); .harness/ records only. No file outside what the findings named.
- Cycle 2: .harness/reviews/M63zzzzzf-cycle2.md — CHANGES REQUIRED (sonnet, SUBSTANTIVE): F1 IMPORTANT (server/src/http/jobsPlanCheckedFiles.test.ts:96 fails — 2 dev-script holders, expects 1 — and is not in inventory B). Pre-correction: 749865fc393cf4a8c4b79155a1bb0caf274f2760
  - Correction diff `git diff 749865fc 61de340a` — files changed: server/src/http/jobsPlanCheckedFiles.test.ts (F1); .harness/ records only. No file outside what the finding named.
- Final review after fix cycle 2: PASS (sonnet, Mid tier, MID_ROUTED_CORRECTION), correction diff 749865fc393cf4a8c4b79155a1bb0caf274f2760..345f36ff; per-criterion AC1 PASS, AC2 PASS, AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; no report written; evidence re-run by reviewer (typecheck exit 0; 27-file HTTP plan/split sweep plus gateCorpus and planReplay 56/36/29/174 pass, 0 fail; replay 'accepted 40 of 180', no gate-lost id).

### Review Cycles

2

### Follow-ups

- Second part of the FR224 split (see M63zzzzze). 3 criteria.
- T1 plan replay (server/src/jobs/planReplay.ts) builds split context from the failing task's files only, so 3 split replies (3xz2oe split-1, el70k7 split-1/2) still read as refused in replay though the real app now accepts them; none were previously accepted, nothing lost.
- Unused-in-acceptance helpers left exported with their own unit tests: gateSharedScenariosLate, carryCheckedFilesWithMovedScenarios, placeSplitScenarios, scenarioMovedDetail — candidates for removal.
- With the last-task gate gone an earlier task can carry a scenario a later task completes (e.g. ihrhde sub-task 1 carries all three word-count scenarios); relies on M63zzzzze's job-wide edits and the already-done path — confirm in the next e2e run.
- AC2 plan-mode HTTP coverage is via split route and validatePlan unit call; no plan-mode HTTP case for a goal/check needing a file no task lists (FR177 still adds it to the carrying task, unchanged).
- Cycle 1 (owner class rule): 5 more per-task-ownership assertions updated in HTTP tests (jobsPlanSharedScenario.test.ts (a)(b), jobsPlanScenarioFiles.test.ts (a)(d), jobsSplitNoScenarios.test.ts FR218 (2)), each with file:line and old/new expect in .harness/evidence/M63zzzzzf-T1-inventory.md section B; movedDetail now deleted (remaining exported removal candidates above unchanged).
- planAccept.test.ts events-order: toContain('plan_normalised') -> not.toContain for that fixture only; planAccept.ts FR199 keeps-working fold still emits plan_normalised.
- .harness/milestones.md is ~4560 lines with only stubs left for settled milestones (318 archived); archiving cannot bring it under 400 — the stub format itself is the floor.
- Cycle 2 (owner class rule): jobsPlanCheckedFiles.test.ts:96-100 (M63zzzv-AC3, j39xin) holders 1 -> 2 (task 1 first), plan_files_added includes('package.json') true -> includes('package.json added to task 2') false; titles reworded; listed in inventory B.

