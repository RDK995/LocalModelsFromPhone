## M51zzt — New step definitions are checked for five known traps before the red gate, and a trap goes back to the model with a plain-words reason

Status: DONE

### Outcome

FR88 added, AC79 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md). The commonest six-job failure (about 9 times since run 9) was a locked check no correct code can pass, fixed one case at a time (M51zzd, M51zzq, M51zzr, M51zzs). Now, after FR79's lint and typecheck pass and before FR67's red gate, the server checks the new step-definition files, without a model call, for FR88's five traps: (1) more function parameters than the pattern supplies (TypeScript as M51zzd, now Python behave too); (2) a cucumber-js `{string}` where no matched approved scenario sentence has quoted text there; (3) a new step storing its result under an attribute (behave `context.<name>`, cucumber-js `this.<name>`) while a later library step in the same approved scenario reads a different attribute no step of that scenario sets (M51zzi try 8 job 05); (4) module-level state a step changes that is not reset per scenario; (5) a pattern that matches every sentence of its keyword. A trap goes back with a plain-words reason naming file, step and trap and uses one FR67 attempt, as FR79 errors do; the check is conservative (anything it cannot read for certain is left alone) and each trap found is kept in the job record (FR76). Proved offline through the server API with a scripted fake Ollama, including a replay of try 8 job 05's first step-definition reply. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. First of six milestones from that decision. Signals: none named (one subsystem server/src/jobs; about 2-3 production files: a new trap-check module, its call site before the red gate, possibly the M51zzd check folded in; about 4 worker tasks; one outcome, the trap check). Routing hint: the attribute and module-state traps need source reading of two languages without a parser; conservative-by-default is the main risk (no false refusal).

Owns: FR88. Traces to: FR88, FR67, FR76, AC79.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzt.md — RECORDED: 9/15 files attributed; C16; claim mismatches 2: FR88 not in C16's D-M36-1 Realises list (FR63-FR77) nor anywhere in architecture.md; known-trap check module (stepTraps.ts) not named in architecture.md

### Acceptance Criteria

- [x] **M51zzt-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: a step-definition reply with FR88 trap (1), a step function declaring more parameters than its pattern supplies, goes back to the model with a plain-words reason naming the file, step and trap and uses one FR67 attempt, in Python (behave: `{name}` placeholders counted against the parameters after `context`) and still in TypeScript (M51zzd); a correct step file of the same shape passes the check untouched.
- [x] **M51zzt-AC2**: The same holds, in each language where the trap applies, for FR88 trap (2), a cucumber-js `{string}` parameter where every approved scenario sentence the step matches by its fixed words has no quoted text in that place, and trap (5), a step pattern that matches every sentence of its keyword (such as a pattern that is only a placeholder or `.*`); a correct step file of the same shape passes untouched.
- [x] **M51zzt-AC3**: The same holds, in both behave and cucumber-js, for FR88 trap (3), a new step that stores its result under an attribute (`context.<name>` / `this.<name>`) while a library step used later in the same approved scenario reads a different attribute that no step of that scenario sets, and trap (4), state kept at module level that a step changes and that no `Before` hook or `before_scenario` resets for each scenario; a correct step file of the same shape (attributes agree; state reset per scenario) passes untouched.
- [x] **M51zzt-AC4**: A replay of M51zzi try 8 job 05's first step-definition reply (`.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json`) through the server API is caught as trap (3); each trap found is kept in the job record (FR76); a step file the check cannot read for certain (for example, a pattern or attribute built dynamically) is left alone and goes on to the red gate (no false refusal).

### Baseline

712a7a7bc0e8fe35e5d0f5c533d2998d45fd5ac2 on m51zzt-known-trap-check

### Evidence

- T1 — Python trap (1), traps (2) and (5), call site: Mid attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION) — commit cfcd8d2; verifier .harness/evidence/M51zzt-T1-verifier.log: packet Tests exit 0 29/0, tsc 0; no-false-refusal groups 31/0, 37/0; no existing test edited.
- T2 — trap (4) module-level state: Mid attempt 3 stopped (FAIL by packet rule: existing test jobsStepDefinitionReview.test.ts M51x-AC3 fixture has trap (4)); orchestrator judged the standing OK covers it (the test asserts that leaking file passes review, behaviour FR88 replaces), amended the packet for one fixture edit; Mid continuation, PASS — commit 7daac4d; verifier .harness/evidence/M51zzt-T2-verifier.log: packet Tests exit 0 31/0, tsc 0; no-false-refusal groups 31/0, 37/0; existing-test edit listed in requirements Decisions.
- T3 — trap (3) + try 8 job 05 replay: Mid attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION) — commit d4bf232; verifier .harness/evidence/M51zzt-T3-verifier.log: packet Tests exit 0 34/0, tsc 0; no-false-refusal groups 36/0, 41/0; no existing test edited.
- Criteria evidence (for the reviewer to confirm): AC1, AC2 — server/src/http/jobsStepTraps.test.ts (T1); AC3 — jobsStepTrapsState.test.ts (trap 4, T2) and jobsStepTrapsAttribute.test.ts (trap 3, T3); AC4 — jobsStepTrapReplay05.test.ts and the dynamic cases in jobsStepTrapsAttribute.test.ts (T3).

### Validation

- `cd server && bun test src/jobs/stepTraps.test.ts src/http/jobsStepTraps.test.ts src/http/jobsStepTrapsState.test.ts src/http/jobsStepTrapsAttribute.test.ts src/http/jobsStepTrapReplay05.test.ts src/http/jobsLibraryStepPatternReplay05.test.ts && bun run typecheck`
- `cd server && bun test src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsStepGuidance.test.ts src/http/jobsStepFileChecks.test.ts`
- `cd server && bun test src/http/jobsRedGatePython.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsLibraryStepPattern.test.ts src/http/jobsLibraryStepRequest.test.ts`
- Focused only (owner rule); each group in the foreground, under 10 minutes; the full server suite runs at batch end in M51zzy (AC84).

### Review

Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_IMPLEMENTATION_TIER_MID; diff 712a7a7..5d5d202; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran the 3 focused groups 49/0 + typecheck 0, 31/0, 53/0, log .harness/evidence/M51zzt-review.log)

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-24 (M51zzi implementation phase, after requirements commit 8b92db0). Size/shape: 4 criteria (run it); shape OK (AC1-AC4 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzs and before M52 by the owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md: M51zzt (AC79 known traps, FR88) -> M51zzu (AC80 a+c) -> M51zzv (AC80 b+d) -> M51zzw (AC81 fuller failure output) -> M51zzx (AC82 driver sends back flagged proposals) -> M51zzy (AC83 record + AC84 end-of-batch full suite) -> M51zzz (AC85 six-job run, 4 of 5, its own owner OK) -> M52. M51zzi (AC72) is DEFERRED: AC85 replaces AC72 as the M52 gate; tries 1-8 stay recorded as run.
- Implementation phase opened 2026-10-24: size 4 criteria (run it); shape OK; signals none. Baseline is the plan commit 712a7a7. No task routed yet; next phase starts with reconnaissance of server/src/jobs (M51zzd extra-parameter check, red-gate call site) and task packets.
- Handoff 2026-10-24 (continuation 1): M51zzs archived (milestones.md 2400 -> 2334 lines; file stays over 400 because of archived stubs). T1 accepted (cfcd8d2). Next: dispatch T2 then T3 (T3 includes the one standing-OK edit of jobsLibraryStepPatternReplay05.test.ts, to be listed by commit in the requirements Decisions entry). T1 notes: trap (2) mostly fires only beside another matching definition; trap (5) also flags a lone {string}/{int} in TypeScript - reviewer to judge.
- T2: the "server's own TypeScript example not flagged" unit test uses an embedded copy of the stepDefinitions.ts example, not the real file — reviewer to judge.
- T3: jobsLibraryStepPatternReplay05.test.ts (M51zzs-AC1) passes unedited but by a new route (trap (3) catches attempt 1; the recorded review reply is rejected as attempt 2's reply; attempt 3 gets the recorded replacement request). Its header comment describes the old order. No edit, so nothing listed in Decisions.
- T3: worker reported writing the implementation before the tests (no separate red run); the replay test shows "no review for attempt 1" by request index only.
- Phase ended 2026-10-24 (continuation 2): T1-T3 accepted; status REVIEW.
- As-built claim mismatch (not in scope): architecture.md does not name FR88 or the known-trap check (server/src/jobs/stepTraps.ts) under C16 / D-M36-1 (Realises FR63-FR77); record it under ## Deviations or amend D-M36-1 via the architect skill before the project ends.
