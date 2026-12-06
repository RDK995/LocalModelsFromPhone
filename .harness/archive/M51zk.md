## M51zk — A worker's request to replace a library step pauses the job for the owner, and allow or refuse carries the job on

Status: DONE

### Outcome

FR84 part 1 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC54). While writing step definitions (FR67) the worker may ask to replace the definition of a library step the approved scenarios use, with a plain-words reason. The job pauses waiting for you (as FR70's package request: jobs.ts waitForPackageAnswer, jobStore.ts waiting_for, jobRoutes.ts allow/refuse routes) with the step's sentence, the reason and the old and new code; allow and refuse are answered through the server API; asking uses none of FR67's attempts; at most 2 requests per job, a third refused by code with the reason given to the worker; the request, the answer and both versions are kept in the job record (FR76). What happens to an allowed replacement afterwards (kept, checked, red gate, frozen, approve) is M51zl. Third of seven milestones from that decision. Signals counted for this part: SUBSYSTEMS_GT_3 not reached (server jobs, store, HTTP routes, shared API types); about 4-6 files; about 2-3 worker tasks; no live proof; not split.

Owns: none owned. Traces to: FR84, AC54.

### Architecture

C4 (server HTTP layer), C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zk.md — RECORDED: 9/9 files attributed; components C4, C16, NEW-shared-api-types; 4 edges; claim mismatches 1 (shared/api.ts attributed to shared API types, not claimed by the Architecture field)

### Acceptance Criteria

- [x] **M51zk-AC1**: Through the server API with a scripted fake Ollama, a worker reply during step-definition writing that asks to replace a library step used by the approved scenarios pauses the job as waiting for you, and GET of the job shows the step's sentence, the plain-words reason, and the old and new code.
- [x] **M51zk-AC2**: Allow and refuse are answered through new server API routes; on refuse the worker is told and continues within its current attempt, and in both cases the number of FR67 step-definition attempts used is unchanged by the request.
Superseded: M51zk-AC2 (a request for an unused step was an invalid reply that used an attempt) superseded by FR84 as amended 2026-10-24, audit finding 8, and AC80(d) (M51zzs 7918ad5, then M51zzv; requirements commit 8b92db0): a request the server refuses by itself is refused with a true reason at no cost, uses no FR67 attempt and does not count toward the 2.
- [x] **M51zk-AC3**: A third replacement request in one job is refused by code without pausing the job, and the worker is given the reason.
- [x] **M51zk-AC4**: The job record (FR76) holds each request, the owner's answer, and the old and new code.
- [x] **M51zk-AC5**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

9c22a957af4c82042b904c50b45d65401f9c03ec on m51zk-library-step-replacement-request

### Evidence

Tasks (routing: entered tier, then each rung):
- M51zk-T1 — library-step replacement request: reply shape, validation, pause (waiting_for library_step), allow/refuse routes, same-attempt re-ask, cap 2 + refused_by_code, job record, restart recovery, shared types; unit + API tests   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS (.harness/evidence/M51zk-T1-verifier.log); commit 34e9408
- M51zk-T3 — new API tests fail fast instead of hanging when the job ends stuck (baseline red run hung 7+ min, stopped by orchestrator)   Mid (ORDINARY_IMPLEMENTATION: unexplained hang to diagnose), attempt 3, PASS; verifier PASS, baseline 1 pass 7 fail in 21 s (.harness/evidence/M51zk-T3-verifier.log); commit cf09e36
- M51zk-T2 — waiting library-step request holds the job queue (jobQueue.ts holdsQueue) + red-then-green test   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS (.harness/evidence/M51zk-T2-verifier.log); commit ebea98e

- M51zk-AC1: server/src/http/jobsLibraryStepRequest.test.ts 'M51zk-AC1' (API, scripted model, TypeScript kit): a replace_library_step reply during step-definition writing pauses the job state waiting_for_you / waiting_for library_step; GET shows step, reason, old_code (library definition text) and new_code. Unit: server/src/jobs/libraryStepReplacement.test.ts (TS keyword optional and old_code boundary; Python keyword-aware, decorator start; rejects unused/non-library/empty). Queue: server/src/http/jobsLibraryStepRequest.test.ts 'M51zk-FR84 ... second approved job stays queued' (holds the queue as FR70; red without jobQueue.ts change, .harness/evidence/M51zk-T2-red.log). Red at baseline 9c22a95: 7 of 8 API tests fail (.harness/evidence/M51zk-T3-verifier.log). (.harness/evidence/M51zk-T1-verifier.log, .harness/evidence/M51zk-T2-verifier.log)
- M51zk-AC2: server/src/http/jobsLibraryStepRequest.test.ts 'M51zk-AC2' refuse and allow tests: POST /v1/jobs/{id}/library-step/refuse and /allow (server/src/http/jobRoutes.ts); the next step-definitions model request carries the refusal / allow text; every step_definitions model call and the red gate are attempt 1 ('attempt 1: passed'), so no FR67 attempt is used. 409 when not waiting / 404 unknown job test. (.harness/evidence/M51zk-T1-verifier.log)
- M51zk-AC3: server/src/http/jobsLibraryStepRequest.test.ts third-request test: two requests reach the owner (library_step_requested x2); the third is decision refused_by_code, event library_step_refused_by_code, job never waits for it, next model request carries the cap reason; a 4th request reply within one attempt is an invalid reply. (.harness/evidence/M51zk-T1-verifier.log)
- M51zk-AC4: server/src/http/jobsLibraryStepRequest.test.ts third-request test: job record library_step_requests holds all three with decisions [refuse, allow, refused_by_code], step, reason, old_code and new_code, attempt 1; stored record equals GET view. Restart recovery marks a pending request unanswered (jobs.ts recover). (.harness/evidence/M51zk-T1-verifier.log)
- M51zk-AC5: Focused: T1 run 85 pass 0 fail over 9 files; T2 run 27 pass 0 fail over 4 files (jobsLibraryStepRequest, jobsPackages, jobsQueue, jobsQueueMode); T3 8/8; `bun run typecheck` exit 0; mobile `npx tsc --noEmit` exit 0. Existing test files unchanged (only new files added; T2 removed a dead `failed` half from the new file's own helper). Full `bun test` NOT run per owner instruction 2026-10-18 (runs once in M51zo-AC4). (.harness/evidence/M51zk-T1-verifier.log, M51zk-T2-verifier.log, M51zk-T3-verifier.log)

### Validation

- `cd server && bun test src/http/jobsLibraryStepRequest.test.ts src/jobs/libraryStepReplacement.test.ts src/jobs/stepDefinitions.test.ts src/http/jobsPackages.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsRedGate.test.ts src/http/jobsStepFileChecks.test.ts src/jobs/stepLibrary.test.ts src/http/jobsQueue.test.ts src/http/jobsQueueMode.test.ts && bun run typecheck; cd ../mobile && npx tsc --noEmit` -> verifiers: T1 85 pass 0 fail, T2 27 pass 0 fail, typecheck exit 0, mobile tsc exit 0 (.harness/evidence/M51zk-T1-verifier.log, M51zk-T2-verifier.log, M51zk-T3-verifier.log)
- Full server `bun test`: deliberately NOT run for this milestone per owner instruction 2026-10-18 (M51zk-AC5); it runs once in M51zo-AC4.

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (ORDINARY_IMPLEMENTATION), diff 9c22a95..c162fba, whole milestone; per-criterion AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran 11 focused files 96 pass 0 fail, server typecheck and mobile tsc clean; full suite not run (owner instruction 2026-10-18, runs in M51zo-AC4). No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 5 criteria (run it); shape OK (AC1-AC3 through the server API with the scripted fake Ollama); part 3 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.
- Allow/refuse answer text reaches the model inside the existing `previous` wrapper ("Your previous attempt was rejected. What went wrong: ..."), which reads oddly for an allow; M51zl reworks what happens on allow and may reword it.
- Python path of the library-step request is covered by unit tests only (libraryStepReplacement.test.ts); no scripted Python API test.
- Test-quality: other waits in jobsLibraryStepRequest.test.ts can still run to the 240000 ms per-test limit when the job does not reach the wanted state without ending stuck (the T2 verifier's red run of the queue test alone, without the setup test, timed out at 240 s rather than failing on the assertion; the worker's red run with setup failed on 'Expected: queued, Received: running').
- macOS shell has no `timeout`; bound test runs with `perl -e 'alarm N; exec @ARGV' ...`.
- State-file size: milestones.md ~2120 lines after archiving M51zi; nothing more archivable now (M51zj most recently settled; M51 IN_PROGRESS/BLOCKED holds ~467 lines; the rest TODO).

