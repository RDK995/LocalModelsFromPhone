## M51zzj — A review reply that runs to its cap is cut off at 2 048 tokens and re-asked once, differently, never byte-identically

Status: DONE

### Outcome

FR78 amended, AC73 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). In M51zzi try 1 impossible job 03 spent 71 minutes before planning because six scenario-review calls to qwen3.8:27b each ran ~11.5 minutes to the 8 192-token cap and FR78's re-asks were byte-identical (temperature 0, seed 78) so could not change the reply (.harness/evidence/M51zzi/try1/diagnosis.md). Now both FR78 reviews (reviewScenarios server/src/jobs/jobs.ts:2495, reviewStepDefinitions :2556; request builders :2623/:2686; REVIEW_NUM_PREDICT = 8192 at :74, REVIEW_SAMPLING {temperature 0, seed 78} at :72, MAX_REVIEW_CALLS = 3 at :70, reviewCutOff :77-79 reading done_reason) send num_predict 2 048; the first call is otherwise unchanged; every re-ask adds a fixed reply-only reminder and uses a different fixed seed; a reply cut off at the cap (done_reason "length") is re-asked at most once and a second cut-off or invalid re-ask is a failed review (scenario review: back to the proposer; step-definition review: one FR67 attempt); other invalid or empty replies keep the up-to-twice rule. Proved offline with a scripted fake Ollama through the server API, including a replay of try 1 job 03's record. Focused tests only (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). FR78 ownership moves here from M51y. No live action. First of three milestones from that decision. Signals counted for this part: none named (one subsystem server/src/jobs, 1 production file, 3-4 worker tasks, no live proof); not split.

Owns: FR78. Traces to: FR78, AC73.

### Architecture

C16 (jobs and projects, D-M36-1), C4

### As-Built

.harness/as-built/M51zzj.md — RECORDED: 5 of 5 files attributed (C16, context edges into C4, C6, C7); 1 claim mismatch: C4 claimed but no production C4 file in the diff

### Acceptance Criteria

- [x] **M51zzj-AC1**: Through the server API with a scripted fake Ollama, both FR78 reviews (scenario review and step-definition review) send `num_predict` 2 048, and the first review call's request is otherwise unchanged (temperature 0, seed 78; the same inputs give the same first request).
- [x] **M51zzj-AC2**: Every re-ask in either review carries the fixed reply-only reminder and a different fixed seed, so no re-ask request equals any earlier request of that review; an invalid or empty reply that was not cut off is still re-asked up to twice, then counts as a failed review.
- [x] **M51zzj-AC3**: A reply cut off at the cap (Ollama `done_reason` "length") is re-asked exactly once; a second cut-off, or an invalid reply to that re-ask, counts as a failed review: for the scenario review the proposal goes back to the proposer as a failed review does, and for the step-definition review one of FR67's attempts is used.
- [x] **M51zzj-AC4**: An offline replay of M51zzi try 1's job 03 record (`.harness/evidence/M51zzi/try1/records/03-ts-greet-hi-impossible.json`) through the server API, with the fake model replying as recorded, shows at most two cut-off calls per review instead of three, and every review call logged with FR41's fields in the job record.

### Baseline

03d7a0a on m51zzj-review-cap-reask

### Evidence

- M51zzj-AC1: server/src/http/jobsReviewReask.test.ts:162 (scenario) and :266 (step-definition) 'M51zzj-AC1: num_predict is 2048...': first request {num_ctx, num_predict 2048, temperature 0, seed 78}, no reminder, same inputs give the same first request (step-definition compares with job id normalised, the feature path holds it); red at 03d7a0a 2/14 (.harness/evidence/M51zzj/T1-red.log); green 52/0 exit 0 (.harness/evidence/M51zzj-T1-verifier.log); commit c8ce4a4
- M51zzj-AC2: server/src/http/jobsReviewReask.test.ts scenario :174 (invalid, invalid, pass), :183 (three invalid -> 'after 3 tries', proposer told), step-definition :281, :291 (three invalid -> one FR67 attempt): re-asks end with REVIEW_REASK_REMINDER, seeds 79/80 distinct from 78 and each other, no two review request bodies equal; green 52/0 (.harness/evidence/M51zzj-T1-verifier.log); commit c8ce4a4
- M51zzj-AC3: server/src/http/jobsReviewReask.test.ts scenario :193 (cut-off, pass -> 2 calls), :208 (cut-off x2 -> 2 calls, proposer told 'cut off at the length limit'), :227 (cut-off, invalid -> 2 calls, failed), :241/:254 (invalid, cut-off, ... -> 3 calls); step-definition :301, :316, :331, :344 (failed review uses one FR67 attempt); jobsScenarioReview.test.ts 'M51v-AC3: two cut-off review replies count as a failed review' exact 2+1 calls; green 52/0 and 30/0 (.harness/evidence/M51zzj-T1-verifier.log, M51zzj-T2-verifier.log); commits c8ce4a4, c961897
- M51zzj-AC4: server/src/http/jobsReviewReplay03.test.ts:61-151 replays .harness/evidence/M51zzi/try1/records/03-ts-greet-hi-impossible.json model_calls 0-14 (6 and 11 never asked) through POST/GET /v1/jobs with a scripted fake Ollama: record has 3 cut-offs in each of two reviews (8 scenario_review calls), replay per-review calls [1,2,2,1], cut-offs [0,2,2,0], 6 calls; every review call has model, duration_ms, outcome, reply_chars, thinking_chars in model_calls and a job_model_call log line with wall_ms, load_duration, prompt_eval_count, prompt_eval_duration, eval_count, eval_duration, thinking_chars, think; num_predict 2048 on all, reminder only on the two re-asks; green 30/0 exit 0 (.harness/evidence/M51zzj-T2-verifier.log); commit c961897. Run stops at owner approval, so the step-definition review (1 recorded call, no cut-off) is not replayed.
- Tasks: T1 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, commit c8ce4a4; T2 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, commit c961897.

### Validation

- cd server && bun test src/http/jobsReviewReask.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsReviewModel.test.ts && bun run typecheck (foreground, ~113 s) - 52/0 exit 0, typecheck 0 (.harness/evidence/M51zzj-T1-verifier.log)
- cd server && bun test src/http/jobsReviewReplay03.test.ts src/http/jobsReviewReask.test.ts src/http/jobsScenarioReview.test.ts && bun run typecheck (foreground, ~31 s) - 30/0 exit 0, typecheck 0 (.harness/evidence/M51zzj-T2-verifier.log)
- Milestone validation for the reviewer: cd server && bun test src/http/jobsReviewReask.test.ts src/http/jobsReviewReplay03.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsReviewModel.test.ts && bun run typecheck (foreground, ~2.5 min). Full server suite NOT run here (owner instruction 2026-10-18; batch end in M51zzl).

### Review

- Cycle 1: PASS (tier Mid, reviewer sonnet, reason ORDINARY_IMPLEMENTATION), diff 03d7a0a..3177a54, whole milestone; AC1-AC4 all PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report written. Reviewer ran the focused command once (54 pass / 0 fail, typecheck clean, .harness/evidence/M51zzj-review.log); no full suite.

### Review Cycles

0

### Follow-ups

- Existing tests edited because FR78 as amended 2026-10-21 contradicts them (not weakened; verifier checked): jobsScenarioReview.test.ts M51p-AC3 invalid-invalid-pass (re-ask text/seed), M51v-AC3 cut-off re-ask (text/seed), M51v-AC3 'three' -> 'two cut-off review replies count as a failed review' (2 calls, now exact); jobsStepDefinitionReview.test.ts M51q-AC3 invalid-invalid-pass and M51v-AC3 cut-off re-ask (text/seed). AC73 does not say 'existing tests pass unchanged'.
- Observation for review: scenario_review entries in the job record's model_calls do not carry the FR41 eval fields (load_duration, prompt_eval_count, eval_count ...); step_definition_review entries do (jobs.ts:2638 spreads sink.fr41, the scenario-review push does not). Pre-existing since M51p; the FR41 fields of scenario-review calls are in the job_model_call log lines. Not changed here.
- server/scripts/ review-bench fixtures keep num_predict 8192 (recorded live requests); nothing in scripts/ imports REVIEW_NUM_PREDICT.
- Archiving: milestones.md ~2000 lines but no settled milestone is archivable (all archived except M51zzh, the most recently settled).
- Planning note: Planned 2026-10-21 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). Size/shape: 4 criteria (run it); shape OK.
- Ordering: inserted after M51zzi try 1 and before M51zzi try 2 by the owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b: M51zzj (AC73, FR78 amended: review replies capped at 2 048 tokens, every re-ask carries a fixed reply-only reminder and a different fixed seed, a cut-off reply re-asked once; offline replay of try 1 job 03) -> M51zzk (AC74, FR87: 30-minute setup time limit, owner-wait excluded, swap time counted) -> M51zzl (AC75: the M51zm driver ends the try at once when a job is still live at its per-job limit; end-of-batch full suite) -> M51zzi try 2 under the existing stage OK (M51zzi-AC1, no cap on tries; AC72 unchanged) -> M52. Split on MULTIPLE_OUTCOMES (the review fix, the setup limit and the driver fix are each independently demonstrable through their own entry point) and on file/subsystem seams (review calls in server/src/jobs/jobs.ts :2495-2720; setup chain writeAndProveChecks :1146-1451; driver server/scripts/m51-live-jobs.ts). FR78 ownership moves here from M51y (DONE before this amendment), as FR67 moved from M51zzb to M51zzd. No live action in any of the three; the full server suite runs once at the end of the batch (owner instruction 2026-10-18), in foreground groups, never in the background (~16 min > the 10-min shell cap). Same shape as M51zzd -> M51zze/f.
