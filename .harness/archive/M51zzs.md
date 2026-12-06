## M51zzs — A library-step replacement request named by its step pattern is accepted, and a refused request gets a true reason and costs no step-definition attempt

Status: DONE

### Outcome

Fix within the agreed requirements (FR84: the worker may ask to replace a library step the approved scenarios use; 'Asking uses none of FR67's attempts'; .harness/requirements.md:834-844), found by M51zzi try 8's diagnosis (T32, .harness/evidence/M51zzi/try8/diagnosis.md, CLASS-05 GAP_WITHIN_REQUIREMENTS). In try 8 job 05-py-greet-shout ended stuck at the step-definition stage: its new When steps stored context.result while the library Then reads context.greeting; attempts 2 and 4 asked (FR84) to replace the library step `Then the greeting is "{expected}"`, which all three approved scenarios use, but server/src/jobs/libraryStepReplacement.ts:44-46 accepts only an exact scenario sentence (`s.text === stepText`) and answered that it 'is not a step the approved scenarios use', and each refusal was counted as an unusable reply that used up an FR67 attempt (step_definitions_rejected 07:46:15.725Z and 07:48:04.214Z, stuck 07:48:04.214Z). Now: a request naming a library step by its pattern form that matches a step an approved scenario uses is accepted as the sentence form is; a request naming a step no approved scenario uses is refused by code with a true reason that shows the sentence form to use, and the refusal uses none of FR67's attempts. Proved offline through the server API with a scripted fake Ollama, including a replay of try 8 job 05's exchange. End of batch: the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because the change touches shared job code just before a live try. No live action, no server restart. After M51zzs is DONE, M51zzi try 9 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 1-2 production files, ~3 worker tasks, one outcome, no live proof).

Owns: none. Traces to: FR84, FR67.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzs.md - RECORDED: 7/7 files attributed; C16; claim mismatch 1: C16 defined only in D-M36-1 (architecture.md:668), not under ## Components

### Acceptance Criteria

- [x] **M51zzs-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: a step-definition reply asking (FR84) to replace a library step named by its pattern form (such as `Then the greeting is "{expected}"`) that matches a step an approved scenario uses is accepted as a replacement request exactly as the scenario-sentence form is (the job pauses *waiting for you*); a replay of M51zzi try 8 job 05's step-definition exchange (.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json) shows the request accepted.
- [x] **M51zzs-AC2**: A replacement request naming a step that no approved scenario uses is refused by code with a reason that says so truthfully and shows the sentence form of the approved steps of the same kind; the refusal uses none of FR67's step-definition attempts (the worker continues within its current attempt) and counts toward FR84's at most 2 requests per job; the existing FR84 tests pass unchanged.
- [x] **M51zzs-AC3**: End of batch: the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if the milestone changed mobile files.

### Baseline

59fc5bb02572bb7e063d28e4de8415ab86eb10fb on m51zzs-library-step-pattern-request

### Evidence

Owner decision (2026-10-24, verbatim): "Yes, update it (Recommended)". Question asked: whether the one old test server/src/http/jobsLibraryStepRequest.test.ts:211-218 ("M51zk: a request for a step that is not a library step the scenarios use does not pause and is an invalid reply") may be updated to match M51zzs-AC2 (a refused unused-step request uses none of FR67's attempts and counts toward FR84's limit of 2). Effect: one permitted existing-test edit, recorded against AC2's 'the existing FR84 tests pass unchanged' (that one test excepted): refusal recorded as a refused-by-code request counting toward the 2, no step_definitions_rejected event, red gate 'attempt 1: passed', toContain text check kept. Any other existing-test change needs a fresh owner OK. BLOCKED lifted to IN_PROGRESS.

RESOLVED escalation (b6e9294) - blocked at planning on 2026-10-24 (stop-and-ask rule for existing tests), no task routed then:

Problem:
M51zzs-AC2 contradicts itself against an existing test. AC2 requires that a replacement request naming a step no approved scenario uses 'uses none of FR67's step-definition attempts' and 'counts toward FR84's at most 2 requests per job', and also that 'the existing FR84 tests pass unchanged'. The existing FR84 test server/src/http/jobsLibraryStepRequest.test.ts:211-218 ('M51zk: a request for a step that is not a library step the scenarios use does not pause and is an invalid reply', last touched f5cd960) asserts the opposite: job.library_step_requests toEqual [] (not counted/recorded), a step_definitions_rejected event 'attempt 1: The step "When I never greet anyone" is not a step the approved scenarios use' (the attempt IS used), and red_gate ['attempt 2: passed'] (the good reply lands in attempt 2). Implementing AC2's no-attempt rule makes the good reply pass in attempt 1, so that test's red_gate and step_definitions_rejected assertions must fail; recording the refusal toward the cap makes its library_step_requests assertion fail. No reading of the code resolves this: the assertions are on observable job events, not on an internal detail.

Requirement/milestone affected:
M51zzs-AC2 (FR84 'Asking uses none of FR67's attempts', requirements.md:843-844); M51zzs-AC1 is unaffected (the pattern-form request is a step the scenarios use; no existing test sends a pattern-form request).

Attempts made:
1. Read server/src/jobs/libraryStepReplacement.ts:34-65 and server/src/jobs/jobs.ts:1440-1512: a validation failure sets outcome 'invalid' and breaks out of the attempt (uses an FR67 attempt); refused_by_code entries are excluded from the per-job count at jobs.ts:1461.
2. Navigator located every FR84 test (6 files); only jobsLibraryStepRequest.test.ts:211-218 sends a request for a step no approved scenario uses; read it in full: its three assertions (library_step_requests [], step_definitions_rejected attempt 1, red_gate attempt 2) each contradict AC2's 'uses none of FR67's attempts' / 'counts toward ... at most 2'.
3. No task routed: any implementation of AC2 either edits that test (forbidden without owner OK) or leaves AC2 unmet.

Remaining issue:
AC2 cannot be met while that old test stays unchanged. Its text-only assertion (toContain 'is not a step the approved scenarios use') can survive if the new reason keeps that phrase; the other three cannot.

Recommended decision:
Owner OK to update that one old test (jobsLibraryStepRequest.test.ts:211-218) to the new agreed behaviour: the refusal is recorded as a refused-by-code request counting toward the 2, no step_definitions_rejected event, red gate 'attempt 1: passed'; keep its toContain text check. Alternative: keep the test and drop AC2's 'uses none of FR67's attempts' and 'counts toward' clauses (pattern fix + truthful reason only), which leaves the try 8 loop possible for a truly wrong step name.

Tasks (2026-10-24, after BLOCKED lifted):
- T1 — pattern form accepted; unused step refused truthfully, no FR67 attempt, counts toward 2 (one owner-approved old-test edit)   Mid, attempt 3, PASS (verifier .harness/evidence/M51zzs-T1-verifier.log: packet Tests exit 0, 78/0, tsc 0; 6 new tests red on HEAD; verifier flagged two untested preservation clauses -> T1b) — 7918ad5
- T1b — coverage: per-attempt reply cap on unused refusals; step with no library definition still uses the attempt   Cheap, attempt 1, PASS (.harness/evidence/M51zzs-T1b-verifier.log: 7/0, tsc 0, append-only) — 35afd50
- T2 — replay of M51zzi try 8 job 05: pattern-form request accepted, job waits for the library step   Mid, attempt 3, PASS (.harness/evidence/M51zzs-T2-verifier.log: 2/0, tsc 0; red on baseline 59fc5bb, job stuck with the old false reason) — f8d75cb
- T3 — M51zzs-AC3 end-of-batch full server suite + typecheck   Cheap, attempt 1, PASS (.harness/evidence/M51zzs/suite/full-suite-summary.md: 147 files in 20 foreground groups, 1541 pass / 0 fail, every group exit 0, file list reconciled; server typecheck 0; mobile not required, git diff --name-only 59fc5bb HEAD -- mobile empty; verifier PASS .harness/evidence/M51zzs-T3-verifier.log: re-discovered list matches, all .exit 0, pass sum 1541, re-ran typecheck 0 and group 00 RedGate 36/0)
- Phase complete 2026-10-24: all three criteria have task evidence; set REVIEW.

### Validation

- Focused: bun test (from server/) over the library-step replacement unit and API tests and the new replay test, plus bun run typecheck.
- End of batch: full server bun test as foreground groups, never in the background, one group per turn. Result at 94bf362: 1541 pass / 0 fail (147 files, 20 groups), typecheck 0 (.harness/evidence/M51zzs/suite/).

### Review

Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_IMPLEMENTATION_TIER_MID; diff 59fc5bb..f5e9207; AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran 4 focused test files 24/0 and typecheck 0, log .harness/evidence/M51zzs-review.log)

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-24 (M51zzi implementation phase, try-8 continuation 1). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzi try 8 and before M51zzi try 9 under M51zzi-AC3 (fix within the agreed requirements through a planned, checked and reviewed milestone) on the T32 diagnosis: M51zzs -> M51zzi try 9 -> M52.
- Optional (T32, not in scope): one step-definition guidance sentence telling the model to store its result in the attribute a library Then step reads would likely stop the repeated first mistake (first reply wrote context.result in 4 of 4 runs since run6 where the new scenario reuses the library Then); needs its own decision.
- Unchecked (T1 orchestrator note): an unused-step refusal is stored as a library-step request entry with empty pattern/where/old_code; the phone jobs screen (mobile/src/ui/jobsScreen.ts) lists these and may show blank fields. Out of scope.
