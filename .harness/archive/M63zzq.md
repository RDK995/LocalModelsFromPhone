## M63zzq — A TypeScript job's checks are picked from the server's fixed menu of tested steps with the blanks checked by code, and the job reaches planning with no model-written step code, no step-file lint and no step-definition review

Status: DONE

### Outcome

FR163 (AC161). Owner decision 2026-11-08 in chat: "Fixed menu of checks (Recommended)", then "Plan the fixed menu". FR150 standing rule: deterministic, mechanical fixes over prompt wording; no fine-tuning. Evidence: `.harness/evidence/e2e/run-table.md` (19 runs of e2e-front-end-screen, 0 passes, nearly all stuck in the model-written check pipeline on job 1), round-log Runs 1-19, last diagnosis `.harness/evidence/e2e/2026-11-08T09-05-02-457Z-0rzj0n/diagnosis.md`; the job-model trial (qwen3.6:35b-a3b) stalled the same way. Walking skeleton of the menu, first because the job pipeline seam (proposal -> feature file -> red gate -> freeze) is the integration most likely to be wrong. App code, server jobs module C16. Recon (planning): the proposal format is already pick-and-fill (`proposalSchema` in server/src/jobs/scenarios.ts ~line 131: library steps are `{phrase (enum), args}`, new steps `{new_step}`; `stepText` ~line 458 renders `{string}` args quoted and escaped; `checkProposal` ~line 365); the library is the project's own step files (`readStepLibrary`) plus the server store (server/src/jobs/stepLibrary.ts); `proposeScenarios` (server/src/jobs/jobs.ts ~line 3669) and `writeAndProveChecks` (~line 1685-2237: step_definitions call ~1817, tidyAndCheckStepFiles ~1971, reviewStepDefinitions ~2066, runRedGate ~2084, hashChecks/commit ~2165-2190); the locked-check rung `sendBackLockedChecks` at n === 3 in `climbLadder` (~line 2644); `JobModelOptions.scenarioReview` / `stepDefinitionReview` (~line 518) and `JobsOptions` (server/src/http/jobRoutes.ts line 18, `featureChecks` precedent line 52, passed at ~line 86) show the switch pattern; red-gate tests build a real kit project with `createProject` (server/src/jobs/redGate.test.ts). The M63zzm partial build (branch m63zzm-fixed-setup-checks, cb6abeab `server/src/jobs/setupChecks.ts` SETUP_STEP_FILE_CONTENT) has package, file and command steps to start from. Scope: checkMenu.ts catalogue (phrases, meanings, examples, blank types) and the fixed step file (first menu: 1 Given, 3 When, 10 Then, FR163 (1)); the menu proposal schema, request listing and blank checks (FR163 (2), (3)); `checkMenu` on `JobsOptions` -> `JobService` (default off; FR164 turns it on in main()); the menu path in writeAndProveChecks (FR163 (4)); the red-gate decisions by code and the skipped locked-check rung (FR163 (5)); each step's own tests (FR163 (6)); Python and checkMenu-off unchanged (FR163 (7)). Signals: none at the split threshold (one subsystem C16; about 5 production files: server/src/jobs/checkMenu.ts (new), the fixed step file (new, e.g. server/check-menu/typescript/ken-menu.steps.ts), server/src/jobs/scenarios.ts, server/src/jobs/jobs.ts, server/src/http/jobRoutes.ts; about 5 worker tasks; one outcome). Seam check: the feature-level calls and the switch-on are M63zzr, the page/JSON/function steps M63zzs.

Owns: FR163. Traces to: FR163, AC161, FR66, FR67, FR71, FR78, FR79, FR84, FR131, FR132, FR150, FR156, FR159, FR162.

### Architecture

C16

### As-Built

.harness/as-built/M63zzq.md — RECORDED; 10 of 16 files attributed, C16 and C4 observed (C4 jobRoutes switch not claimed), 2 edges; 3 claim mismatches: C4 unclaimed, uncommitted e2e-runner test files outside commits, 6 unmapped report/research files

### Acceptance Criteria

- [x] **M63zzq-AC1**: Over a project made from the TypeScript kit (createProject), each first-menu Then fails by assertion at the Then before what it checks is there and passes after it is added, run through runRedGate; each When records rather than throws (a missing file, a failing command); the fixed step file passes the kit's `bun run lint` and `bun run typecheck` with and without FR162's jsx/DOM settings; every catalogue phrase is defined exactly once in the file and every definition is in the catalogue; no catalogue example matches another entry's phrase (AC161 (a), FR163 (1), (6)).
- [x] **M63zzq-AC2**: The menu proposal check accepts valid picks and refuses a `new_step`, an off-menu phrase and each bad blank (a path with `..`, a leading `/`, a path under `features/`, a bad npm name, a command that is not the project's unit, typecheck or lint command or `bun run <script>`, the scenarios command) with a reason naming the scenario, the step, the blank and the rule; the menu schema has no new_step branch and its phrase enum is the menu plus the project library phrases, minus a library phrase that clashes with a menu example; a `not_checked` list is accepted (at most 5) and recorded as a `check_menu_gaps` event (AC161 (b), FR163 (2), (3)).
- [x] **M63zzq-AC3**: Through the job API with a scripted model and `checkMenu` on, a TypeScript job's proposal request lists the menu, its picks are reviewed and approved, features/steps/ken-menu.steps.ts is written in the job's working copy, no `step_definitions` and no `step_definition_review` model call is made (job.model_calls), the red gate passes, the checks are frozen and committed ("ken-code: checks frozen") with the menu file among them, and the job goes on to planning (AC161 (c), FR163 (3), (4)).
- [x] **M63zzq-AC4**: Through the job API: a "new" check that passes before the work is relabelled keeps_working (`checks_relabelled`) when another "new" check fails properly, and the gate runs again and passes; every "new" check passing sends the checks back through the mislabel send-back, and at the cap the job is stuck naming it; a Then failing with a non-assertion error (a planted menu defect) or a compile error makes the job stuck at once with no further model call; a menu job's task that fails the same scenario on attempts 2 and 3 skips the locked-check send-back and goes to the split; a Python job (until M63zzv) and a TypeScript job with `checkMenu` off behave as today (`check_menu_not_available` for Python until then) (AC161 (d), FR163 (5), (7)).
- [x] **M63zzq-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (the new menu tests, scenarios.test.ts, redGate.test.ts, and the jobs API tests touching proposals, the red gate and the ladder such as jobsRedGate.test.ts and jobsLadder.test.ts, in foreground groups of about 8 files) pass with counts recorded (AC161 (e), FR163 (7)).

### Baseline

86fdc5d09360d9eac665ed54f029e06f5e9b0ac5 on m63zzq-fixed-check-menu (tree had only others' uncommitted .harness/evidence/e2e/ changes and unrelated untracked reports; nothing committed as baseline)

### Evidence

Tasks (phase 1, 2026-11-08):
- T0 — archive M63zzo detail: orchestrator, Cheap, PASS (3822 -> 3777 lines, .harness/archive/M63zzo.md 56 lines).
- T1 — catalogue + fixed step file + tests (M63zzq-AC1): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS. Verifier: `cd server && bun test src/jobs/checkMenu.test.ts && bun run typecheck` exit 0, 11 pass 0 fail 248 expects (`.harness/evidence/M63zzq-T1-verifier.log`). Files: server/src/jobs/checkMenu.ts, server/src/jobs/checkMenu.test.ts, server/check-menu/typescript/ken-menu.steps.ts.

Tasks (phase 2, continuation 1, 2026-11-08):
- T0 — archiving: nothing archivable (every settled milestone before M63zzp already has a Detail pointer; M63zzp is the most recently settled, M64 BLOCKED, M63zzm DEFERRED). File stays ~3800 lines of stubs.
- T1b — directory path in the file contains/does-not-contain Thens fails by assertion (M63zzq-AC1): Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS (worker's own FAIL was only the parallel T2 file mid-edit at typecheck). Verifier: `cd server && bun test src/jobs/checkMenu.test.ts && bun run typecheck` exit 0, 12 pass 0 fail 249 expects (`.harness/evidence/M63zzq-T1b-verifier.log`). Commit fe4aa08f.
- T2 — menu proposal schema, offeredPhrases, checkBlank, checkMenuProposal, not_checked (M63zzq-AC2): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS. Verifier: `bun test src/jobs/checkMenuProposal.test.ts src/jobs/scenarios.test.ts && bun run typecheck` exit 0, 92 pass 0 fail 316 expects (`.harness/evidence/M63zzq-T2-verifier.log`). Verifier gap (schema enum composed from offeredPhrases not tested here) closed by T3's test. Commit 0ad872ea.
- T3 — `checkMenu` on JobsOptions -> JobService (`isMenuJob`), menu proposal request ("The check menu"), checkMenuProposal via the existing refusal/retry path, `check_menu_gaps`, `writeAndProveMenuChecks` (M63zzq-AC3, AC2 event part): Top (opus, CROSS_CUTTING), attempt 4, PASS. Verifier: `bun test src/http/jobsCheckMenu.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/http/jobsRedGate.test.ts src/jobs/scenarios.test.ts && bun run typecheck` exit 0, 132 pass 0 fail 848 expects (`.harness/evidence/M63zzq-T3-verifier.log`); six changed jobs.ts lines each equivalent with checkMenu off; main() not switched on. Commit 17c32169.

Tasks (phase 3, continuation 2, 2026-11-08):
- T4 — menu red-gate decisions by code (relabel round, mislabel send-back, stuck at once), locked-check rung skipped for a menu job (`task_locked_checks_skipped`), `check_menu_not_available` (M63zzq-AC4): Top (opus, CROSS_CUTTING), attempt 4, PASS. Verifier: packet's 8 files in two foreground groups, 41 pass 0 fail 387 expects and 51 pass 0 fail; jobsSettledByCommand/jobsSettledMissingFile 11 pass (relabel code extracted to `relabelApproved`); `bun run typecheck` exit 0 (`.harness/evidence/M63zzq-T4-verifier.log`). Files: server/src/jobs/jobs.ts, server/src/http/jobsCheckMenuGate.test.ts (new). checkMenu-off paths equivalent. Gap: the compile-error test is the project's typecheck failing before the work, not the gate's own compile_error kind. Commit e773dfae.
- AC5 — `git diff --diff-filter=MDR --name-only 86fdc5d0 e773dfae -- '*.test.ts' '*.test.tsx'` empty (four new test files only); group A 132 pass 0 fail 646 expects (`.harness/evidence/M63zzq-AC5-groupA.log`); groups B and C as T4 above.
- T1 worker note: a spawn error (missing program) fails both "the command succeeded" and "the command failed" by assertion ("failed" needs a real non-zero exit).
- matcher note: server has no @cucumber/cucumber-expressions; tests use scenarios.ts patternRegex.

### Validation

- `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/scenarios.test.ts src/jobs/redGate.test.ts src/http/jobsSettledByCommand.test.ts src/http/jobsSettledMissingFile.test.ts && bun run typecheck` -> exit 0, 132 pass 0 fail (`.harness/evidence/M63zzq-AC5-groupA.log`).
- `cd server && bun test src/http/jobsCheckMenuGate.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts` -> exit 0, 41 pass 0 fail (`.harness/evidence/M63zzq-T4-verifier.log`).
- `cd server && bun test src/http/jobsMislabelSendBack.test.ts src/http/jobsLadder.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsLockedCheckSendBack.test.ts && bun run typecheck` -> exit 0, 51 pass 0 fail, tsc exit 0 (`.harness/evidence/M63zzq-T4-verifier.log`).

### Review

- Cycle 1: PASS — tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T3, T4 Top), diff 86fdc5d0..2fee5b76; AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL; group A 132 pass 0 fail, group B 41 pass 0 fail, group C 51 pass 0 fail, typecheck clean; existing test files unchanged (four new only); no report written (PASS); log .harness/evidence/M63zzq-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from the owner's "Fixed menu of checks (Recommended)" / "Plan the fixed menu". 5 criteria; signals none; one outcome. Order: M63zzq, M63zzr, M63zzs, M63zzu, M63zzv, M63zzn, M63zzt, then M64.
- milestones.md is about 3600 lines: archive one settled milestone as T0 (never M63zzp, the most recently settled; M63zzm is DEFERRED, not settled), as earlier phases did.
- Python menu (behave): M63zzv (owner, 2026-11-08: "Now, alongside"). Until it is built a Python job keeps today's path; after it, check_menu_not_available is only for a language with no menu.
- T3 note: a feature job's saved feature checks put into a menu job's reply that hold `new_step` or an off-menu phrase would be refused by checkMenuProposal every attempt; feature-level menu picks are M63zzr (FR164) — check it there.
- T2 note: checkBlank refuses the scenarios command only when commands.scenarios is set (always set: projects.ts REQUIRED_COMMANDS).
- If a project's own lint or tsconfig is later changed so the menu file no longer passes (biome rules a job edits), the work stage's lint names the menu file; a fix is a follow-up only if a run shows it.
- T4 note: AC4's compile-error test drives the project's typecheck failing before the work; the gate's own compile_error kind is classified stuck-at-once in menuGateDecision but has no dedicated test.
- T4 note: when every new scenario passes and a keeps_working scenario also fails at a Then, the code takes the mislabel send-back (design rule d) rather than swapping both labels; swapping would save one model call (product decision).
- T4 note: keeps_working failures carry no step/error type from runRedGate, so "at a Then with an assertion" is inferred from step text matching the scenario's Then steps and the `failed:` wording; a relabel updates job.approved_scenarios only, not job.proposals[].
- Review OPTIONAL: a project library step that defines a menu phrase is dropped from the offered list but still defined in the project's step file, so picking that menu step makes the red gate report ambiguous and the job stuck; server-store library phrases not in the job's copy would be undefined. Not possible with today's projects; handle in M63zzr when the menu is switched on.
- Review OPTIONAL: the menu step file keeps state in module-level variables (reset per scenario) rather than on the Cucumber World as FR163 (1) words it; same behaviour, wording only.
