## M51zz — A job whose plan leaves an approved scenario uncovered gets a third plan attempt, and the planning request names every approved scenario

Status: DONE

### Outcome

FR68 amended, AC65 (a) (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa). M51zy job 01 (01-ts-farewell) ended stuck at planning: its two plans each left the approved `keeps_working` scenario uncovered, and FR68 allowed only one re-plan. Now MAX_PLAN_ATTEMPTS is 3 (server/src/jobs/jobs.ts:87-88; loop :1508, stuck reason :1577-1578), and the planning request (jobs.ts:1509-1530) names every approved scenario with its label and states that each one, *keeps working* scenarios included, must be listed under a task. A replay of M51zy job 01's recorded exchange (.harness/evidence/M51zy/records/01-ts-farewell.json) through the server API with a scripted fake Ollama, in the style of M51zw-AC4 (server/src/http/jobsProposalPlainWords.test.ts), shows the third attempt. FR68 ownership moves here from M43 (DONE before the amendment). No live action. First of four milestones from that decision; plan split on MULTIPLE_OUTCOMES, CONCURRENCY_LIFECYCLE and IMPLEMENTATION_PLUS_LIVE_PROOF (see Follow-ups ordering). Signals counted for this part: none named (one subsystem, server/src/jobs jobs.ts planning, about 1 production file, 2-3 worker tasks, no live proof); not split.

Owns: FR68. Traces to: FR68, AC65.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zz.md - RECORDED: 5 of 5 files attributed, components C16, 3 edges, no claim mismatches

### Acceptance Criteria

- [x] **M51zz-AC1**: Through the server API with a scripted fake Ollama, a job whose first two plans each leave an approved scenario uncovered gets a third plan attempt, and a third plan that covers every approved scenario carries the job on to its tasks; a job whose three plans all leave a scenario uncovered ends *stuck* with a reason saying the plan was rejected 3 times. These tests fail on the code at c1a14fa.
- [x] **M51zz-AC2**: The planning request names every approved scenario (by name, with its label) and states that each one, *keeps working* scenarios included, must be listed under a task; a re-plan request still carries the earlier rejection reasons.
- [x] **M51zz-AC3**: A replay of M51zy job 01's recorded model exchange (`.harness/evidence/M51zy/records/01-ts-farewell.json`) through the server API, serving its recorded replies in recorded order, shows a third plan attempt made after the two recorded plans that leave `keeps_working` uncovered, and that third planning request names `keeps_working` with the coverage rule.
- [x] **M51zz-AC4**: Existing tests that use MAX_PLAN_ATTEMPTS or the planning request still pass in focused subsets run from server/ in the foreground (at least jobsPlan*.test.ts, jobsAllowList.test.ts, taskPlan.test.ts, jobsProposalPlainWords.test.ts), with an expectation of 2 plan attempts changed only to the amended 3; `bun run typecheck` exits 0. The full suite runs once at the end of the batch (M51zzb), not here.

### Baseline

c11ccc891ac31522e7681493b1b61a2852782476 on m51zz-three-plan-attempts

### Evidence

- M51zz-AC1: server/src/http/jobsPlanThirdAttempt.test.ts "M51zz-AC1: two plans that leave a scenario uncovered get a third attempt; a covering third plan carries the job on" (state ready_for_sign_off) and "M51zz-AC1: three plans that all leave a scenario uncovered make the job stuck, saying the plan was rejected 3 times" - pass (b32ef4f; .harness/evidence/M51zz-T1-verifier.log). Red: both fail on c1a14fa jobs.ts (stuck vs ready_for_sign_off; 2 vs 3 plan requests) in a scratch worktree (verifier red check).
- M51zz-AC2: jobsPlanThirdAttempt.test.ts "M51zz-AC2: every planning request names each scenario with its label and states the coverage rule; a re-plan keeps the rejection reasons" - pass; fails on c1a14fa (2 vs 3). Wording in jobs.ts planTasks(): 'Every approved scenario, with its label:' + '- "<name>" (new|keeps working)' + 'Each one, the "keeps working" scenarios included, must be listed under at least one task, using its exact name.'
- M51zz-AC3: server/src/http/jobsPlanReplay01.test.ts (434c3b6) replays .harness/evidence/M51zy/records/01-ts-farewell.json through the server API: 3 plan model_calls and 3 plan requests; the third request contains '"keeps_working" (keeps working)' and the coverage sentence; both recorded plan replies served unchanged and rejected (attempt 1 detail and attempt 2 detail each include 'The approved scenario "keeps_working" is not covered by any task' in the record; the test asserts that text on attempt 2 only). Pass; on c1a14fa fails at planCalls length 3 (received 2) (.harness/evidence/M51zz-T2-verifier.log). Note for review: the replay runs with scenario review and step-definition review off, so it serves 6 of the record's 12 replies [questions, proposal, proposal, step_definitions, plan, plan], an ordered subsequence; the record's scenario_review, step_definition_review and two repeat step_definitions replies are not served because reviews off makes no such calls.
- M51zz-AC4: cd server && bun test src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsStuckReason.test.ts src/http/jobsAllowList.test.ts src/http/jobsProposalPlainWords.test.ts src/jobs/taskPlan.test.ts - exit 0, 87 pass 0 fail; bun run typecheck exit 0 (.harness/evidence/M51zz-T1-verifier.log). Existing-test edits only 2->3: jobsPlan.test.ts ~180-184 (plans.length, plan_rejected count, invalid plan count), jobsStuckReason.test.ts:130 ('rejected 2 times'->'3 times'); jobsAllowList.test.ts uses MAX_PLAN_ATTEMPTS symbolically, unchanged. Tests Weakened NO.
- Tasks: T0 archive - Cheap (haiku) attempt 1 PASS (no-op, nothing left to archive); T1 three plan attempts + scenario list - Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, b32ef4f; T2 job 01 replay - Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, 434c3b6.

### Validation

- cd server && bun test src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsStuckReason.test.ts src/http/jobsAllowList.test.ts src/http/jobsProposalPlainWords.test.ts src/jobs/taskPlan.test.ts (foreground, ~2.5 min) - T1 set 87/0 exit 0; T2 set 14/0 exit 0
- cd server && bun run typecheck - exit 0
- full server bun test - NOT RUN (owner instruction 2026-10-18: no full suite per milestone; runs once at batch end in M51zzb).

### Review

- Cycle 1: PASS - tier Mid, reviewer sonnet (highest routed tier Mid: T1, T2 sonnet; T0 haiku), diff c11ccc8..64ce566, whole milestone, every criterion graded; per-criterion AC1-AC4 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran the focused set from server/ (10 files, 89 pass, 0 fail) and bun run typecheck (exit 0). Full suite not run (owner instruction 2026-10-18; batch end is M51zzb). No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-20 (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa). Size/shape: 4 criteria (run it); shape OK (server API with a scripted fake Ollama, replay of a recorded job). Part 1 of a four-way plan split on MULTIPLE_OUTCOMES, CONCURRENCY_LIFECYCLE and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted after M51zy and before M52 by the owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa: M51zz (AC65 (a), FR68 amended: 3 plan attempts and a planning request that names every approved scenario with the coverage rule; replay of M51zy job 01) -> M51zza (AC65 (b)-(d), FR67 amended, server: a scenario shown mislabelled on two red-gate runs in a row sends the job back to the proposer, the rewrite goes to the owner again with a sent-back note, at most 2 send-backs; replays of M51zy jobs 02 and 05) -> M51zzb (FR67 amended, phone: the sent-back note is shown with the re-offered proposal; end-of-batch full suite) -> M51zzc (AC66: six-job re-run once, with a fresh owner OK, AC52's bar unchanged; job 01, send-backs and plan attempts recorded) -> M52, which starts only after AC66 passes (M51zzc DONE) or the owner decides otherwise; AC66 replaces AC64 (M51zy, DEFERRED) as M52's gate. Split on MULTIPLE_OUTCOMES (the planner fix and the mislabel send-back are independently demonstrable, and so are the phone note and the live run), CONCURRENCY_LIFECYCLE (the send-back adds a job lifecycle transition, red gate back to the proposer and the owner) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live run). FR68 ownership moves from M43 to M51zz and FR67 ownership from M39 to M51zzb (both DONE before the amendment), as FR78 moved to M51t. Same shape as M51zw -> M51zx -> M51zy.
- milestones.md is 1844 lines although every settled milestone is already archived (T0 found 0 candidates); the ~131 stubs are the bulk. Shrinking further needs a change to the stub format or an index - harness/owner decision.
- jobsPlan.test.ts bad-plan loop titles still say 'a second bad plan makes the job stuck' and script two bad replies; the third attempt gets the fake default '{}' (also rejected). Expectations changed only 2->3 per AC4; titles left as they were.
- planTasks() labels any scenario label other than keeps_working as 'new' (jobs.ts ~1508), including an undefined label; scenarios.ts ~437 adds no tag when label is undefined. Not checked whether label can be undefined on an approved scenario.
- jobsPlanReplay01.test.ts reads the record from .harness/evidence at test time (as jobsProposalPlainWords.test.ts does), so it depends on that file staying in the repo.
