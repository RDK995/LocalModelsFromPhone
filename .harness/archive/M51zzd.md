## M51zzd — A TypeScript step definition that takes more inputs than its step supplies is sent back before the red gate, naming the step

Status: DONE

### Outcome

FR67 amended ("checks that cannot pass go back"), AC67 (owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84). M51zzc job 01 (01-ts-farewell) ended stuck with correct code: its frozen `Then` step definitions in features/steps/farewell.steps.ts took an `expected` parameter for step text with no placeholder, so Cucumber passed its callback as that parameter and the assertion could never pass; the red gate accepted them because the scenarios failed on a `Then` assertion. Now, before the red gate, the step-definition chain (server/src/jobs/jobs.ts step-definition loop :1192, MAX_STEP_DEFINITION_ATTEMPTS = 4 at :81, step file checks :1310-1360, last-failure names :1184-1425) also refuses a TypeScript step definition whose function declares more parameters than its Cucumber expression supplies; the refusal names the step and why, goes back to the model with that reason and uses one of the 4 attempts like any other failure in this chain, so a fourth such refusal leaves the job stuck (FR71). A replay of M51zzc job 01's recorded exchange (.harness/evidence/M51zzc/records/01-ts-farewell.json) through the server API with a scripted fake Ollama, in the style of M51zw-AC4 and M51zza-AC1. Also the end-of-batch full suite (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). TypeScript only (requirements Decisions: behave reports an extra parameter as a step error, not a silent comparison). FR67 ownership moves here from M51zzb (DONE before this amendment). No live action. First of three milestones from that decision; plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES (see Follow-ups ordering). Signals counted for this part: none named (one subsystem server/src/jobs, about 1-2 production files, 3-4 worker tasks, no live proof); not split.

Owns: FR67. Traces to: FR67, AC67.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzd.md — RECORDED: 4 of 4 files attributed; C16 observed (C4 context only); 1 claim mismatch: C16 has no ### heading under ## Components (defined in D-M36-1)

### Acceptance Criteria

- [x] **M51zzd-AC1**: A replay of M51zzc job 01's recorded model exchange (`.harness/evidence/M51zzc/records/01-ts-farewell.json`; `Then` step definitions taking an `expected` parameter for step text with no placeholder) through the server API with a scripted fake Ollama shows those step definitions refused before the red gate, with a job event and a reason that names the step and says its function declares more parameters than its Cucumber expression supplies; the reason goes back to the model and the refusal uses one of FR67's 4 step-definition attempts. This test fails on the code at dfc9e84.
- [x] **M51zzd-AC2**: Tests of the new check show TypeScript step definitions whose parameters match their expressions (none for step text with no placeholder; one per `{string}`, `{int}` or other placeholder, including M51zzc job 01's steps rewritten that way) are not refused by it, and that Python (behave) step files are not checked by it.
- [x] **M51zzd-AC3**: Through the server API with a scripted fake Ollama, step definitions refused by this check on all 4 attempts leave the job *stuck* (FR71) with a reason naming the failed check, as FR67's other failures in this chain do.
- [x] **M51zzd-AC4**: Existing tests in the step-definition, red gate and proposal areas still pass in focused subsets run from server/ in the foreground (at least jobsRedGate*.test.ts, jobsStepDefinitionReview*.test.ts, src/jobs/redGate*.test.ts, src/jobs/scenarios.test.ts, scripts/m51-live-jobs.test.ts and scripts/review-bench.test.ts); `bun run typecheck` exits 0.
- [x] **M51zzd-AC5**: End of batch (owner instruction 2026-10-18): the full server `bun test` runs once, in foreground groups each under the 10-minute shell limit (never backgrounded), with every test passing, and the full mobile test suite passes; the group commands, counts and exit statuses are saved under `.harness/evidence/M51zzd/`.

### Baseline

8372388 on m51zzd-unpassable-step-params

### Evidence

- M51zzd-AC1: server/src/http/jobsStepParameterReplay01.test.ts:79-94 (replay of .harness/evidence/M51zzc/records/01-ts-farewell.json calls[0..5]+[8]): step_parameter_check event 'attempt 1: failed', steps named, 'declares 1 parameter but its Cucumber expression supplies 0', no red_gate on attempt 1, reason in next model request, steps_tried[0] 'attempt 1: step parameter check failed'; red at dfc9e84 1 pass/2 fail exit 1 (.harness/evidence/M51zzd/T1-verifier.log, T1-red.log); green 66/0 exit 0; commit 5eca816
- M51zzd-AC2: server/src/jobs/stepParameters.test.ts (7 tests): no placeholder + 0 params :21, one per {string}/{int}/{float}/{word}/{}/custom :22-24, job 01 Then steps rewritten with no parameter :27, unmodelled forms left alone :29-38, data table/doc string/fence extra parameter allowed :46-53, Python not checked :56-57; 66/0 exit 0 (.harness/evidence/M51zzd/T1-verifier.log)
- M51zzd-AC3: server/src/http/jobsStepParameterReplay01.test.ts:96-106: 4 step_parameter_check events, no red_gate, stuck failing_check red_gate, reason 'The step definitions failed their checks 4 times; the last failure was the step parameter check.', frozen_checks null; 66/0 exit 0 (.harness/evidence/M51zzd/T1-verifier.log)
- M51zzd-AC4: focused subsets from server/ foreground: jobsRedGate*.test.ts, jobsStepDefinitionReview*.test.ts, src/jobs/redGate*.test.ts, src/jobs/scenarios.test.ts, scripts/m51-live-jobs.test.ts, scripts/review-bench.test.ts + new files: 229/0, 13 files, exit 0; server typecheck exit 0 (.harness/evidence/M51zzd/focused-subsets.log, T2-verifier.log re-run 229/0 exit 0)
- M51zzd-AC5: full server bun test in 17 foreground groups (perl alarm 570): 1428/0 across 129 files, every group exit 0 (= 1418 M51zzb run2 + 10 new); mobile bun test 1028/0 exit 0; .harness/evidence/M51zzd/full-suite-summary.md, server-group-01..17.log, server-suite-files.txt, mobile-suite.log; audited T2-verifier.log
- T1 (AC1, AC2, AC3) Mid, attempt 3 (routed Mid: ORDINARY_IMPLEMENTATION), PASS — verifier: focused 66/0 exit 0, typecheck 0, red at dfc9e84 1 pass/2 fail exit 1, files within allowed list, no test weakened; commit 5eca816 (.harness/evidence/M51zzd/T1-verifier.log).
- T2 (AC4, AC5) Cheap, attempt 1, PASS — verifier: focused 229/0 exit 0 re-run, typecheck 0, 17 group logs audited 1428/0 all exit 0, 129 files match find, mobile 1028/0; commit ce5c67d (.harness/evidence/M51zzd/T2-verifier.log).

### Validation

- cd server && bun test src/http/jobsStepParameterReplay01.test.ts src/jobs/stepParameters.test.ts src/jobs/stepDefinitions.test.ts src/http/jobsRedGate.test.ts src/http/jobsStepDefinitionReview.test.ts (foreground, ~106 s) - 66/0 exit 0
- cd server && perl -e 'alarm shift; exec @ARGV' 570 bun test $(ls src/http/jobsRedGate*.test.ts src/http/jobsStepDefinitionReview*.test.ts src/jobs/redGate*.test.ts) src/jobs/scenarios.test.ts scripts/m51-live-jobs.test.ts scripts/review-bench.test.ts src/http/jobsStepParameterReplay01.test.ts src/jobs/stepParameters.test.ts src/jobs/stepDefinitions.test.ts (foreground, ~358 s) - 229/0 exit 0
- cd server && bun run typecheck - exit 0; cd mobile && bun run typecheck - exit 0
- full server suite: 17 foreground groups of <=8 files from .harness/evidence/M51zzd/server-suite-files.txt with perl alarm 570 - 1428/0; mobile perl alarm 570 bun test - 1028/0 (.harness/evidence/M51zzd/full-suite-summary.md)

### Review

- Cycle 1: PASS (tier Mid, reviewer sonnet, reason ORDINARY_IMPLEMENTATION), diff 8372388..6f2ea5b, whole milestone; AC1-AC5 all PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report written. Reviewer re-ran focused subsets 200/0 (12 files) and typecheck 0; full suite credited from per-group logs.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-21 (owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84). Size/shape: 5 criteria (run it); shape OK (server API with a scripted fake Ollama, replay of a recorded job, as M51zw and M51zza). Operational complexity: no signal. Part 1 of the three-way plan split; carries the end-of-batch full suite.
- Ordering: inserted after M51zzc and before M52 by the owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84: M51zzd (AC67, FR67 amended: a TypeScript step definition whose function declares more parameters than its Cucumber expression supplies is refused before the red gate, naming the step, using one of the 4 attempts; replay of M51zzc job 01; end-of-batch full suite) -> M51zze (AC68: job 01 alone on the live Mac, watched, up to 3 tries under one owner OK, a fix needing a requirement change stops and goes to the owner) -> M51zzf (AC69: six-job re-run once, with a fresh owner OK, AC52's bar unchanged; job 01, send-backs and plan attempts recorded) -> M52, which starts only after AC69 passes (M51zzf DONE) or the owner decides otherwise; AC69 replaces AC66 (M51zzc, DONE) as M52's gate. Split on IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live runs) and MULTIPLE_OUTCOMES (the offline refusal, job 01 alone passing, and the six-job bar are each independently demonstrable). FR67 ownership moves from M51zzb (DONE before this amendment) to M51zzd, as it moved from M39 to M51zzb. Same shape as M51zw -> M51zx -> M51zy.
- Material risk for the implementation phase (not a requirement change): Cucumber also passes a data table or doc string as one extra parameter, so a step written with one legitimately declares more parameters than its expression's placeholders; the check must not refuse that case (count the step's table/doc string from the frozen feature, or otherwise leave it alone). If that cannot be done within FR67 as written, stop and take it to the owner.
- Focused subset includes scripts/m51-live-jobs.test.ts and scripts/review-bench.test.ts per the M51zzb process-gap follow-up (a step-check change broke them unseen once before).
- Archived M51zzb detail to `.harness/archive/M51zzb.md` at AC67-AC69 planning (milestones.md 1791 -> 1851 lines by wc: 76 section lines out, 12-line stub in, three new milestones and the M52 note added; archive 75 lines without the trailing blank). Nothing else archivable: the rest are stubs, M51zzc is the most recently settled, M52 is BLOCKED.
- Check scope (M51zzd T1): a TypeScript definition gets one extra parameter allowed only when a feature step line it matches under features/ is followed by a data table or doc string; an outline step whose <x> placeholder sits where the expression does not match is not found for that table lookup, so such a step with a table would be refused (rare). Not in AC67; owner may want it widened later.
- AC1 wording: the per-step reason asserted is 'its function declares N parameter(s) but its Cucumber expression supplies M'; the summary line 'declare more parameters than their Cucumber expression supplies' (server/src/jobs/stepParameters.ts:158) is not asserted by a test. Reviewer to judge.
- TS_STEP regex duplicated in server/src/jobs/stepParameters.ts because scenarios.ts does not export it (outside T1's allowed files); a later tidy could export and reuse it.
- State size: milestones.md 1871 lines; nothing archivable (M51zzc most recently settled, M52 BLOCKED, the rest stubs).
