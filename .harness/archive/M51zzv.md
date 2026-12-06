## M51zzv — TypeScript jobs get the same-scenario stop, and a library-step request the server refuses by itself costs no attempt and does not count

Status: DONE

### Outcome

FR71 and FR84 amended, AC80 (b) and (d) (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit findings 4 and 8). The failing-scenario reader (server/src/jobs/taskChecks.ts failingScenarios) did not read cucumber-js output, so FR71's same-scenario stop never fired for TypeScript jobs (M51zzq follow-up); and M51zzs-AC2 counted code-refused library-step requests toward FR84's 2 and stored them as owner requests with empty fields. Now one shared parser reads behave and cucumber-js failures for every rule that uses it (FR71's same-scenario stop, FR67's locked-check send-back, the task failure record); a request refused by code (unused step, no library definition) uses no FR67 attempt, does not count toward the 2 and is recorded with its own kind, an owner-answered request still counts, and the per-attempt reply cap's refusal names the per-attempt cap. Proved offline through the server API with a scripted fake Ollama and parser unit tests over recorded outputs. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). (This includes the M51zzs tests in jobsLibraryStepPattern.test.ts that pin the old counting and the old cap message.) Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. FR71 ownership moves here from M51zzq and FR84 from M51zo (both DONE before this amendment). Second part of AC80 (see M51zzu for the split). Signals counted for this part: MULTIPLE_OUTCOMES (the parser and the request counting are each demonstrable alone); seam check: each is one criterion in one or two files, and splitting again would give two one-criterion milestones with their own reviews for no gain in reviewability, so kept together as the remaining AC80 clashes.

Owns: FR71, FR84. Traces to: FR71, FR67, FR84, AC80.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzv.md — RECORDED: 10/17 files attributed; C16; claim mismatches 2 (C16 claimed as jobs and projects but only job files changed; C16 has no Components entry, defined only by D-M36-1)

### Acceptance Criteria

- [x] **M51zzv-AC1**: AC80 (b): automated tests show the one shared failing-scenario parser returns the failing scenario names from recorded cucumber-js output (including multi-scenario TypeScript failures) and from behave output, and every rule that uses it (FR71's same-scenario-across-tasks stop, FR67's locked-check send-back, the task failure record) uses that parser.
- [x] **M51zzv-AC2**: Through the server API with a scripted fake Ollama, run without the live Mac: FR71's same-scenario-across-tasks stop fires for a TypeScript job whose tasks fail on the same approved scenario, as it already does for a Python job.
- [x] **M51zzv-AC3**: AC80 (d), through the server API with a scripted fake Ollama: library-step requests refused by code (a step no approved scenario uses; a step with no library definition) get a true plain-words reason, use no FR67 attempt, do not count toward FR84's 2 requests per job and are recorded with their own kind (not as an owner request with empty fields); a request that reaches the owner (the job pauses *waiting for you*) does count; and the per-attempt reply cap's refusal names the per-attempt cap, not the per-job one.

### Baseline

27e8b99442ef2945adeb86fc03db67c23f45fe6c on m51zzv-shared-parser-refused-requests

### Evidence

- T1 — AC1+AC2 one shared failing-scenario parser (server/src/jobs/failingScenarios.ts) used by the task failure record, FR71's same-scenario stop and FR67's locked-check send-back (jobs.ts failedScenarioNames deleted); TypeScript API test: Mid attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION) — commit 36d0e7a; verifier .harness/evidence/M51zzv-T1-verifier.log: `bun test src/jobs/failingScenarios.test.ts src/jobs/taskChecks.test.ts src/http/jobsSameScenarioTs.test.ts src/http/jobsLadder.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck` exit 0, 51 pass / 0 fail, typecheck 0; grep: no scenario-name regex left outside failingScenarios.ts; jobsSameScenarioTs.test.ts tasks have two scenarios each, real cucumber-js run; worker red: new API test ended waiting_for_you instead of stuck at baseline (worker log .harness/evidence/M51zzv-T1-worker.log, not re-observed by verifier).
- T1b — AC1 parser tests over verbatim recorded output (cucumber-js 3 and 2 failed scenarios from .harness/evidence/M51zzc/records/01-ts-farewell.json and M51zzf/records/03-ts-greet-hi-impossible.json; behave from M51zzi/try7/records/05-py-greet-shout.json; behave empty block from M51-T6-verifier.log): Cheap attempt 1, PASS (routed Cheap: BOUNDED_LOW_RISK) — commit 4d6331a; verifier .harness/evidence/M51zzv-T1b-verifier.log: `bun test src/jobs/failingScenarios.test.ts` exit 0, 10 pass / 0 fail; each constant confirmed a contiguous verbatim substring of the decoded record.
- T2 — AC3 code-refused library-step requests (unused step, no library definition) continue in the attempt, are not counted, recorded in new `library_step_refusals` with kind unused_step/no_library_definition; per-attempt cap message names the per-attempt cap: Mid attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION) — commit ecd42d9; verifier .harness/evidence/M51zzv-T2-verifier.log: `bun test src/http/jobsLibraryStepRefusedByCode.test.ts src/http/jobsLibraryStepPattern.test.ts src/http/jobsLibraryStepPatternReplay05.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepApprove.test.ts src/jobs/libraryStepReplacement.test.ts src/http/jobsLockedCheckLibraryStep.test.ts && bun run typecheck` exit 0, 45 pass / 0 fail, typecheck 0; red at baseline (verifier worktree, .harness/evidence/M51zzv-T2-red-baseline.log): 3 of the new tests fail for the right reason, the two owner-pause tests not run at baseline. Standing-OK edits to six existing tests listed in requirements Decisions (ecd42d9).

### Validation

- Focused (reviewer to run once, from server/, foreground, each group under 10 min): `bun test src/jobs/failingScenarios.test.ts src/jobs/taskChecks.test.ts src/http/jobsSameScenarioTs.test.ts src/http/jobsLadder.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck`, then `bun test src/http/jobsLibraryStepRefusedByCode.test.ts src/http/jobsLibraryStepPattern.test.ts src/http/jobsLibraryStepPatternReplay05.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepApprove.test.ts src/jobs/libraryStepReplacement.test.ts src/http/jobsLockedCheckLibraryStep.test.ts`. Never the full server suite (batch suite is M51zzy). Last task-level runs: 51/0 + typecheck 0 (T1), 10/0 (T1b), 45/0 + typecheck 0 (T2).

### Review

- Cycle 1: PASS (Mid tier, sonnet reviewer; diff 27e8b99..8a4876c; per-criterion AC1-AC3 PASS; findings 0/0/0; validation re-run: group 1 55/0 + typecheck 0, group 2 45/0; log .harness/evidence/M51zzv-review.log). Note: .harness/evidence/M51zzv-T2-red-baseline.log gained 8 lines after 8a4876c from the late finish of the T2 verifier's baseline run (6 tests, 1 pass / 5 fail at baseline); committed with this record.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-24 (M51zzi implementation phase, after requirements commit 8b92db0). Size/shape: 3 criteria (run it); shape OK (AC2-AC3 through the server API with a scripted fake Ollama). Operational signals: MULTIPLE_OUTCOMES (one; seam check done, see Outcome).
- Ordering: inserted after M51zzs and before M52 by the owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md: M51zzt (AC79 known traps, FR88) -> M51zzu (AC80 a+c) -> M51zzv (AC80 b+d) -> M51zzw (AC81 fuller failure output) -> M51zzx (AC82 driver sends back flagged proposals) -> M51zzy (AC83 record + AC84 end-of-batch full suite) -> M51zzz (AC85 six-job run, 4 of 5, its own owner OK) -> M52. M51zzi (AC72) is DEFERRED: AC85 replaces AC72 as the M52 gate; tries 1-8 stay recorded as run.
- Decisions: standing-OK existing-test edits in ecd42d9 (six tests in jobsLibraryStepPattern.test.ts and jobsLibraryStepRequest.test.ts), listed in requirements Decisions "Owner-approved edits to existing tests". The unused-step record test no longer asserts the model's code (new_code) because a code refusal record has no code field by design.
- T2 design note (reviewer to judge): the per-job count excludes a per-job-cap refusal by string equality of decision.reason with LIBRARY_STEP_CAP_MESSAGE (jobs.ts ~1523); an allowed-then-not-found request counts. Old stored records from M51zzs with a where "" refused_by_code entry in library_step_requests would now count (in-flight old jobs only).
- The phone (mobile/src/ui/jobsScreen.ts) does not show library_step_refusals; showing them is outside AC3. The no-library-definition refusal text is unchanged (true, plain, but no 'what to do next' sentence).
- Archived M51zzt to .harness/archive/M51zzt.md this phase (2367 -> 2316 lines). milestones.md remains far over 400 lines because it is mostly archived stubs (151 milestones); DEFERRED M51zzi (189 lines) left in place as possibly not settled.
