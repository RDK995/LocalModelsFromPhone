## M51zzw — A failed check's output that fits 4 000 characters goes back to the model whole, and longer output keeps the lines nearest each failure

Status: DONE

### Outcome

FR69 amended, AC81 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit finding 9). FR69's trim (server/src/jobs/trimOutput.ts) kept only selected lines under a 2 000-character cap, so the model often missed the context around a failure. Now output that fits the 4 000-character cap is sent whole with only blank-line runs collapsed; longer output keeps the selected lines first (failing scenarios and steps, assertion blocks with actual and expected values, captured output, stack frames in the task's files) and fills the room left with the unselected lines nearest each failure, in their original order. Proved by trimOutput tests and through the server API with a scripted fake Ollama. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). (This includes the trimmed-output tests' fixed character cap.) Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. FR69 ownership moves here from M51zzr (DONE before this amendment). Signals: none named (one subsystem, 1-2 production files, about 2-3 worker tasks, one outcome).

Owns: FR69. Traces to: FR69, AC81.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzw.md — RECORDED: 10/16 files attributed; C16 (plus pre-existing context C4, C6, C7); 3 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zzw-AC1**: Automated tests show that check output whose raw text fits the 4 000-character cap is sent whole, with only runs of blank lines collapsed.
- [x] **M51zzw-AC2**: Automated tests show that longer output keeps the selected lines first (failing scenarios and steps, assertion blocks with actual and expected values, captured output, stack frames in the task's files) and fills the remaining room under 4 000 characters with the unselected lines nearest each failure, in their original order, never exceeding the cap; through the server API with a scripted fake Ollama, the next worker message after a failed check carries that output.
- [x] **M51zzw-AC3**: The M51zf, M51zzo and M51zzr trimmed-output tests still find the lines they check (only their fixed 2 000-character cap assertions may change, under the 2026-10-24 standing OK, listed by commit).

### Baseline

015524c6676326be9b877850ad1d837aa8c8d9d3 on m51zzw-fuller-failure-output

### Evidence

- T1 (Mid, attempt 3, PASS; routed Mid ORDINARY_IMPLEMENTATION) commits 4f09c5b + c124d2e: failureOutputForModel in server/src/jobs/trimOutput.ts (MAX_TRIMMED_CHARS 2000 -> 4000; trimFailureOutput kept as the selector, output unchanged); every production call site (jobs.ts, taskChecks.ts, taskFailFirst.ts, workerActions.ts, packageInstall.ts, stepFileChecks.ts) switched to it.
- M51zzw-AC1: server/src/jobs/trimOutputFit.test.ts 'M51zzw-AC1: behave output ... comes back whole, blank runs collapsed' and 'output of exactly the cap length is returned whole'; API server/src/http/jobsFullerFailureOutput.test.ts 'output that fits the cap reaches the worker whole'. Verifier: 31/0 unit, 3/0 API, exit 0 (.harness/evidence/M51zzw-T1-verifier.log, M51zzw-T1-verifier-api-fuller.log).
- M51zzw-AC2: trimOutputFit.test.ts 'every selected line is present, the lines around each failure are present, far noise is absent, original order, within the cap', 'a failure near the end of long output keeps its neighbours', 'frames outside the task's files stay out of the fill', 'when the selected lines alone exceed the cap, the result is the existing trim'; API jobsFullerFailureOutput.test.ts 'longer output reaches the worker as the failure lines plus their nearest neighbours, within 4 000 characters' (next worker message contains the record's check output, <= 4000).
- M51zzw-AC3: trimOutput.test.ts unchanged and passing (M51zf, M51zzo, M51zzr describes; no cap assertion needed editing); jobsFailureScenarioLines.test.ts 2/0, jobsTrimValues.test.ts 2/0 (unedited), jobsLintRuleShown.test.ts 3/0 (logs M51zzw-T1-verifier-scenario-lines.log, -trim-values.log, -lint-rule.log). One existing-test edit, c124d2e: the M51zf-AC1 API test's not.toContain("Given no name is given") removed (asserted the dropped-line behaviour FR69 as amended replaces; under the 2026-10-24 standing OK and listed in requirements Decisions). Note for review: AC3's parenthetical names only cap assertions; this line is not a cap assertion but is a negative assertion of replaced behaviour, not a line the test 'finds'; all lines the test finds still pass.

### Validation

- Focused: bun test (from server/) over trimOutput tests and the M51zf/M51zzo/M51zzr trimmed-output API tests, plus bun run typecheck.
- Focused (verifier, from server/, each exit 0): bun test src/jobs/trimOutput.test.ts src/jobs/trimOutputFit.test.ts (31/0); bun test src/http/jobsFullerFailureOutput.test.ts (3/0); bun test src/http/jobsFailureScenarioLines.test.ts (2/0); bun test src/http/jobsTrimValues.test.ts (2/0); bun test src/http/jobsLintRuleShown.test.ts (3/0); bun run typecheck (exit 0). Full server suite deferred to M51zzy (AC84).

### Review

- Cycle 1: PASS (Mid tier, sonnet reviewer; diff 015524c..cc95181; per-criterion AC1-AC3 PASS; findings 0/0/0; validation re-run: trimOutput+trimOutputFit 31/0, jobsFullerFailureOutput 3/0, jobsFailureScenarioLines 2/0, jobsTrimValues 2/0, jobsLintRuleShown 3/0, typecheck 0; log .harness/evidence/M51zzw-review.log). Reviewer noted the one existing-test edit (c124d2e, a negative assertion of replaced behaviour, not a cap assertion) sits slightly outside the AC3 parenthetical but within the 2026-10-24 standing OK and is listed in requirements Decisions.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-24 (M51zzi implementation phase, after requirements commit 8b92db0). Size/shape: 3 criteria (run it); shape OK (AC2 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzs and before M52 by the owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md: M51zzt (AC79 known traps, FR88) -> M51zzu (AC80 a+c) -> M51zzv (AC80 b+d) -> M51zzw (AC81 fuller failure output) -> M51zzx (AC82 driver sends back flagged proposals) -> M51zzy (AC83 record + AC84 end-of-batch full suite) -> M51zzz (AC85 six-job run, 4 of 5, its own owner OK) -> M52. M51zzi (AC72) is DEFERRED: AC85 replaces AC72 as the M52 gate; tries 1-8 stay recorded as run.
- Size: milestones.md is ~2290 lines with ~150 archived stubs; archiving cannot bring it under 400 (M51zzu archived this phase). Consider archiving stubs into an index.
- Untested edge (verifier observation): when only in-file stack frames are selected, failureOutputForModel returns trimFailureOutput's frames rather than the first-lines fallback (pre-existing selector behaviour).
