## M51zl — An allowed library-step replacement is kept, checked as new code, proven against the project's existing scenarios, frozen, and becomes the library definition on approve

Status: DONE

### Outcome

FR84 part 2 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC54). After M51zk. On allow the replacement is kept in the job's step files in place of the library definition, not stripped as a redefinition (stepDefinitions.ts removeLibraryRedefinitions); FR79 lint/typecheck and FR78(B) review check it as new code; at the red gate every existing scenario in the project that uses the step must still pass as well as FR67's own rules; once proven it is hashed and frozen with the other step files (FR69). Any change to a library step file other than an allowed replacement is still a frozen-file change. On approve at sign-off (FR72) the replacement becomes the project's library definition; the starter kits (FR64) do not change. Fourth of seven milestones from that decision. Signals counted for this part: one, seam-checked (one subsystem, server/src/jobs: step definitions, red gate, freeze, sign-off; about 4-6 files; about 3-4 worker tasks; no live proof); not split further, the branch-check script part moved to M51zm.

Owns: none owned. Traces to: FR84, AC54.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zl.md — RECORDED: 13/13 files attributed; components C16; 3 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zl-AC1**: Through the server API with a scripted fake Ollama, after the owner allows a replacement, the replacement is kept in the job's step files in place of the library definition (not stripped) and goes through FR79's lint and typecheck and FR78(B)'s step-definition review as new code.
- [x] **M51zl-AC2**: At the red gate every existing scenario in the project that uses the replaced step is also run: if one fails, the red gate fails with that scenario named; when they pass and FR67's own rules hold, the replacement is hashed and frozen with the other step files (FR69).
- [x] **M51zl-AC3**: A change to a library step file without an allowed request still fails as a frozen-file change, in the step-definition stage and in the per-task frozen-file guard.
- [x] **M51zl-AC4**: On approve at sign-off the project's library step file holds the replacement on the approved branch; the starter kit files are unchanged.
- [x] **M51zl-AC5**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

93fa98adec8d4601f6018acf2393a68b692ef7af on m51zl-allowed-replacement-kept

### Evidence

- T1 — keep and check the replacement; frozen-file check in the stage   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (verifier PASS) — 84cfa7b
- T2 — red gate runs existing scenarios using the replaced step          Mid (ORDINARY_IMPLEMENTATION), attempt 3 BLOCKED (packet allowed-list gap: M51zk fixture) -> continuation 1 at Mid, PASS (verifier PASS) — f5cd960
- T3 — guard and approve API tests                                       Cheap (BOUNDED_LOW_RISK), attempt 1, new tests PASS; only failure pre-existing M41-AC2 timeout (also at baseline) — accepted — 6bded81

- M51zl-AC1: server/src/http/jobsLibraryStepReplacement.test.ts 'M51zl-AC1 (kept)' (library file holds new_code, old gone, one definition, event library_step_replaced, review request has the 'under review as new code' part), 'M51zl-AC1 (FR79)' (type-error replacement fails typecheck naming the library file), 'M51zl-AC1 (Then lint)'; server/src/jobs/stepFileChecks.test.ts checkOnlyFiles tests. Red at 93e9dd7 (.harness/evidence/M51zl-T1-verifier.log).
- M51zl-AC2: server/src/http/jobsLibraryStepReplacement.test.ts 'M51zl-AC2: a replacement that breaks an existing scenario' (red_gate attempt 1 failed, existing_scenario_failed, names 'Greeting someone by name' (features/greet.feature), no checks_frozen) and 'M51zl-AC2: ... keeps the existing scenario passing freezes' (frozen_checks entry for the library file, sha256 equals on-disk replaced content); unit: server/src/jobs/redGate.test.ts and redGatePython.test.ts existing_scenario_failed / unrelated not judged / unchanged without existing (red 35/2 before implementation). (.harness/evidence/M51zl-T2-verifier.log)
- M51zl-AC3: Step-definition stage: jobsLibraryStepReplacement.test.ts 'M51zl-AC3 (step-definition stage)' (reply naming a library file rejected, 'frozen library step file'); stepDefinitions.test.ts frozenStepFileChanges unit tests (.harness/evidence/M51zl-T1-verifier.log). Per-task guard: server/src/http/jobsLibraryStepApprove.test.ts 'M51zl-AC3 guard' (with allowed replacement) and 'M51zl-AC3 guard, no request' ('Frozen check file <path> was changed; it was restored.', sha256 equals frozen entry) (.harness/evidence/M51zl-T3-verifier.log). Gap noted by verifier: the post-write frozen-change branch in jobs.ts has no end-to-end test (unreachable by a scripted reply).
- M51zl-AC4: server/src/http/jobsLibraryStepApprove.test.ts 'M51zl-AC4' (POST sign-off/approve 200; git show ken-code/<id>:features/steps/greet.steps.ts holds new_code not old_code; kits/typescript and kits/python hashed byte-identical before/after; kit copy keeps old code) (.harness/evidence/M51zl-T3-verifier.log)
- M51zl-AC5: Focused (verifiers): T1 60/0 + 38/0; T2 37/0 + 53/0; T3 new file 4/0, jobsGuards 7/0; bun run typecheck exit 0 each time. jobsSignOffApprove.test.ts M41-AC2 times out at 240 s on this branch AND at baseline 93fa98a (pre-existing; file not changed by this milestone). No test removed or weakened (verifiers). Full suite not run (owner instruction).

### Validation

- `cd server && bun test src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLibraryStepApprove.test.ts src/jobs/libraryStepReplacement.test.ts src/jobs/stepDefinitions.test.ts src/jobs/stepFileChecks.test.ts src/jobs/redGate.test.ts src/jobs/redGatePython.test.ts` — PASS per task (verifiers); run in the foreground, in groups if slow (.harness/evidence/M51zl-T2-verifier.log)
- `cd server && bun test src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsGuards.test.ts` — PASS (verifiers) (.harness/evidence/M51zl-T1-verifier.log)
- `cd server && bun run typecheck` — PASS exit 0 (.harness/evidence/M51zl-T3-verifier.log)
- `cd server && bun test src/http/jobsSignOffApprove.test.ts` — FAIL M41-AC2 timeout 240 s - pre-existing at baseline 93fa98a (verifier) (.harness/evidence/M51zl-T3-verifier.log)
- `full server bun test` — NOT RUN - owner instruction 2026-10-18 (M51zl-AC5); full suite runs once in M51zo-AC4

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (ORDINARY_IMPLEMENTATION), diff 93fa98a..edf71b2, whole milestone; per-criterion AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL (both already in follow-ups); reviewer re-ran 14 focused files 169 pass 0 fail and server typecheck clean; full suite not run (owner instruction 2026-10-18, runs in M51zo-AC4). No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 5 criteria (run it); shape OK (AC1-AC4 through the server API with the scripted fake Ollama); part 4 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.
- Pre-existing: server/src/http/jobsSignOffApprove.test.ts 'M41-AC2: approve removes the worktree...' times out at 240 s, on this branch and at baseline 93fa98a (.harness/evidence/M51zl-T3-verifier.log). Not caused by M51zl; needs its own look before the M51zo-AC4 full suite.
- Existing scenarios written as Scenario Outlines with <placeholder> step text are not detected as using a replaced step (line-scan design, T2).
- Python: the FR84 replacement path is unit-tested (red gate) but has no API test; the Python Then lint of a replacement is wired but untested.
- The per-task guard runs after the task's checks pass, so a task that breaks a library step file is reported as a failing check rather than a frozen-file change (existing ordering, unchanged).

