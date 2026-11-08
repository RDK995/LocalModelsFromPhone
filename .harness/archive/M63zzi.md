## M63zzi — A rewrite cannot bring back a starting step that already failed before the work, the same starting-step failure twice in a row ends the step-definition attempts early, and a step file reading a world value nothing sets is corrected or caught before the red gate

Status: DONE

### Outcome

FR155 (AC153). Fix loop round 2's fix (FR137 step 4). Run 2026-11-08T00-54-34-640Z-2n0rkt, diagnosis `.harness/evidence/e2e/2026-11-08T00-54-34-640Z-2n0rkt/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job f7c84f44 ("Add Vite + React toolchain") went stuck at the red gate: its scenario's Given `the file vite.config.ts exists at the project root` asserts a file the job creates, so it fails before the work every time (given_when_error "vite.config.ts does not exist"); the FR131 untestable send-back fired, but the rewrite returned the same Given word for word and nothing compared it with the failed step; round 2's attempts 1-2 were lost to `this.projectRoot`, a world value nothing sets (ERR_INVALID_ARG_TYPE in path.join), and attempts 3-4 repeated the same given_when_error. Signals: none (one subsystem, the server jobs module C16: server/src/jobs/jobs.ts proposal check beside the M51zq / M51zzp same / earlier repeat detection (~line 3520-3600) and the step-definition attempt loop beside the mislabel repeat (~line 2040-2120) and sendBackUntestable (~line 2201); the red-gate failure read from server/src/jobs/redGate.ts results; a new trap beside trap (3) in server/src/jobs/stepTraps.ts (~line 262-428); the world-value correction beside correctStepFileImports in server/src/jobs/importCorrections.ts; tests beside the existing ones in server/src/jobs/stepTraps.test.ts, server/src/jobs/importCorrections.test.ts, server/src/http/jobsUntestableSendBack.test.ts and server/src/http/jobsRedGate.test.ts (or a new jobs API test file); 3-4 production files; 2-3 worker tasks; one outcome: an impossible starting step no longer burns a whole round). Part 1: each red-gate given_when_error whose error is not a code crash (not TypeError, ReferenceError, SyntaxError or a Node argument-type error such as ERR_INVALID_ARG_TYPE) is recorded on the job (step sentence, error first line); a proposal in the untestable send-back or any later round holding such a sentence (arguments filled in) as a Given or When is invalid and goes back through the existing rejected-attempt path with the reason `The step "<sentence>" failed before the work in the red gate (<error>). What the job creates cannot be a Given; check it in a Then step instead.` Part 2: two red-gate runs in a row of the same proposal ending in given_when_error on the same sentence with the same error first line stop the attempts: sendBackUntestable when unused, else stuck (failing_check red_gate, reason naming the step and that it failed the same way twice before the work); attempts that did not reach the red gate in between do not break the run. Part 3: for TypeScript, `this.projectRoot`, `this.parameters?.paths?.[0]` and `this.parameters.paths[0]` that nothing sets become `process.cwd()` before the checks (one job event per correction, unaffected file byte for byte, stored reply unchanged), and a new trap flags any other `this.<name>` read that no step, hook or world constructor in the project's step files or the new files sets, reason `this.<name> is read but never set; use process.cwd() for the project folder`. Unchanged: every other check, the attempt count, the hints, the reply formats, the runner, the FR131 single send-back limit. Recon (planning): the existing untestable send-back tests (jobsUntestableSendBack.test.ts) fail with unusable replies that never reach the red gate, and the existing red-gate tests (jobsRedGate.test.ts, jobsRedGatePython.test.ts) have no two given_when_error runs in a row on the same step, so parts 1 and 2 change no existing expect line; if building finds one, that is a FR137 stop. If part 3's trap would change an existing expect line, the trap is left out and recorded and the correction alone is kept. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR155. Traces to: FR155, AC153, FR154, FR131, FR88, FR67, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzi.md — RECORDED; 10 of 16 files attributed, C16 and C9, 1 edge; 3 claim mismatches noted (C16 defined by deviation D-M36-1 not in Components; C9 observed not claimed; uncommitted server/scripts/e2e-runner-package.test.ts outside the range)

### Acceptance Criteria

- [x] **M63zzi-AC1**: A test shows a red-gate given_when_error with a non-crash error ("vite.config.ts does not exist", an assertion failure) is recorded on the job with its step sentence and error first line, and a crash error (ERR_INVALID_ARG_TYPE, TypeError, ReferenceError) is not (AC153 (a), FR155 (1)).
- [x] **M63zzi-AC2**: Through the job API with a scripted model (as the existing jobsUntestableSendBack / jobsRedGate tests), a job whose Given failed the red gate with a non-crash error and is sent back as untestable gets a rewrite repeating that Given rejected through the existing rejected-attempt path with the stated reason in the next proposer request, and a following rewrite that checks it in a Then is accepted and offered (AC153 (b), FR155 (1)).
- [x] **M63zzi-AC3**: Through the job API, two red-gate runs in a row failing on the same Given with the same error send the checks back as untestable after the second run (fewer than 4 step_definitions calls), and when the send-back was already used the job is stuck with failing_check red_gate and a reason naming the step; a different error or step on the second run keeps today's attempts (AC153 (c), FR155 (2)).
- [x] **M63zzi-AC4**: A test shows a TypeScript step file reading `this.projectRoot` or `this.parameters?.paths?.[0]` that nothing sets is rewritten to `process.cwd()` with one correction record each, a file setting `this.projectRoot` in a step, hook or world constructor is left byte for byte, and a Python file is left (AC153 (d), FR155 (3)).
- [x] **M63zzi-AC5**: A test shows a TypeScript step reading another `this.<name>` that no step, hook or world constructor in the project's step files or the new files sets is a step trap with the reason `this.<name> is read but never set; use process.cwd() for the project folder`, and a value set anywhere among them is not; or, if this would change an existing expect line, the trap is left out and Evidence names the assertion (AC153 (d), FR155 (3), (4)).
- [x] **M63zzi-AC6**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (stepTraps.test.ts, importCorrections.test.ts, jobsUntestableSendBack.test.ts, jobsRedGate.test.ts, jobsRedGatePython.test.ts and any new test file, in foreground groups) pass with counts recorded (AC153 (e), FR155 (4)).

### Baseline

c698c118642304a02d0bf5750112aedab2825d83 on m63zzi-impossible-given-early-stop

### Evidence

Tasks:
- T0 — Archive M63zzg detail (milestones.md over 400 lines): Cheap (haiku), BOUNDED_LOW_RISK; attempt 1 PASS; e78b4837; verifier: cmp exit 0, diff only M63zzg detail + Detail pointer; .harness/evidence/M63zzi-T0-verifier.log
- T1 — correctStepFileWorldValues (this.projectRoot / this.parameters paths -> process.cwd()) wired at the correctStepFileImports call site with step_definitions_world_value_corrections events; unsetReadTraps step trap: Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS; 63637507; worker wrote no red run; verifier mutation substitute: correction disabled -> AC4 rewrite test fails, trap disabled -> AC5 flag test fails; stepTraps+importCorrections 42/0, jobsRedGate+jobsUntestableSendBack+jobsRedGatePython 50/0, tsc 0; .harness/evidence/M63zzi-T1-verifier.log
- T2 — Record non-crash red-gate given_when_error on the job (red_gate_given_errors), reject proposals repeating it as Given/When, stop after two identical red-gate given_when_error runs in a row (send-back or stuck red_gate): Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS; b619fad4; red: unit SyntaxError missing export, API file 4 pass/5 fail; verifier: 12/0 new, 50/0 http group, tsc 0; mutants: impossibleGiven off -> AC2 fails, repeat stop off -> 3 AC3 tests fail; .harness/evidence/M63zzi-T2-verifier.log

Per criterion:
- M63zzi-AC1: server/src/jobs/redGateGivenWhen.test.ts 'M63zzi-AC1 a missing file and an assertion failure are recorded ...' and 'M63zzi-AC1 a TypeError, ReferenceError, SyntaxError or Node argument-type error is not recorded'; server/src/http/jobsImpossibleGiven.test.ts 'M63zzi-AC1 a non-crash given_when_error is recorded on the job ...'; T2 b619fad4; .harness/evidence/M63zzi-T2-verifier.log
- M63zzi-AC2: server/src/http/jobsImpossibleGiven.test.ts 'M63zzi-AC2 a rewrite repeating the recorded Given is rejected with the stated reason; a rewrite checking it in a Then is offered' (killed by disabling impossibleGiven); T2 b619fad4; .harness/evidence/M63zzi-T2-verifier.log
- M63zzi-AC3: server/src/http/jobsImpossibleGiven.test.ts five 'M63zzi-AC3 ...' tests (send-back after second run with 2 step_definitions calls; non-gate attempt between does not break the run; stuck red_gate naming the step when send-back used; different error / different step keep 4 attempts); T2 b619fad4; .harness/evidence/M63zzi-T2-verifier.log
- M63zzi-AC4: server/src/jobs/importCorrections.test.ts four 'M63zzi-AC4 ...' tests (rewrite one record each, setter file same object, existing step files count as setters, Python left); T1 63637507; .harness/evidence/M63zzi-T1-verifier.log
- M63zzi-AC5: server/src/jobs/stepTraps.test.ts three 'M63zzi-AC5 ...' tests (exact reason for this.workDir, set anywhere not trapped, this.parameters left to the correction); trap kept, no existing expect line affected; T1 63637507; .harness/evidence/M63zzi-T1-verifier.log
- M63zzi-AC6: git diff c698c118 -- '*.test.ts' removes no expect line (only one widened import line in importCorrections.test.ts); typecheck 0; stepTraps+importCorrections 42/0, redGateGivenWhen+jobsImpossibleGiven 12/0, jobsRedGate+jobsUntestableSendBack+jobsRedGatePython 50/0 (T1/T2 verifiers)

### Validation

- Milestone validation for the reviewer (run once): cd server && bun test src/jobs/stepTraps.test.ts src/jobs/importCorrections.test.ts src/jobs/redGateGivenWhen.test.ts && bun test src/http/jobsImpossibleGiven.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGatePython.test.ts && bun run typecheck; and git diff c698c118 -- '*.test.ts' (no changed or removed expect line). Focused tests only (owner 2026-10-18); no full suite.
- Task verifiers: T0 cmp 0; T1 42/0, 50/0, tsc 0; T2 12/0, 50/0, tsc 0.

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF, diff c698c118..6b24fb01; AC1-AC6 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; focused tests 45/0, 9/0, 50/0, typecheck clean; .harness/evidence/M63zzi-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 2 (FR137 step 4), run 2026-11-08T00-54-34-640Z-2n0rkt, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 6 criteria; signals none; one outcome.
- milestones.md is over 400 lines: archive older settled detail as T0 at the start of this milestone, as M63zzh T0 did.
- Next after DONE: the same test feature e2e-front-end-screen runs again per routine (5); not by this milestone.
- 6 criteria (size band 6-7): run as one milestone, noted here.
- unsetReadTraps also exempts this.attach/log/link (Cucumber World built-ins), this.<name>( method calls, _-prefixed names, class members, and skips when `this` is passed whole; the read scan strips comments but not strings (T1 verifier/worker notes). Reviewer to judge against FR155 (3).
- The crash classifier (givenWhenErrorOf) matches message patterns because the TypeScript red gate passes only the message; redGateTypescript.ts already collects errorType - passing it through would be more exact (not this milestone's scope).
- Existing test 'M39-AC2/AC3 a throwing Given' (jobsRedGate.test.ts ~line 432) now reaches stuck via the new repeat rule at attempt 4 (send-back already used); its assertions are unchanged and pass; it asserts no reason.
- milestones.md is still ~3430 lines after T0 archived M63zzg; a larger archiving pass is due (not this milestone's scope).

