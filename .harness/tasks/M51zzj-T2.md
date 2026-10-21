TASK M51zzj-T2

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: a replay test through the server API driving a scripted fake Ollama from a recorded job; aligning the recorded replies to the new call sequence needs judgement, so not Cheap.

Goal:
A new test replays M51zzi try 1's job 03 record through the server API with a scripted fake Ollama replying as recorded, and shows that under FR78 as amended (task T1, already in the working tree and committed) each scenario review makes at most two cut-off calls instead of three, and that every review call is logged with FR41's fields in the job record. Test-only task: no production code change.

Relevant Requirements:
- .harness/requirements.md FR78 (lines 715-748, the "Amended 2026-10-21" sentence) and AC73 (lines 1360-1369, its last sentence).

Acceptance Criteria (milestone M51zzj, verbatim; this task covers AC4):
- M51zzj-AC4: An offline replay of M51zzi try 1's job 03 record (`.harness/evidence/M51zzi/try1/records/03-ts-greet-hi-impossible.json`) through the server API, with the fake model replying as recorded, shows at most two cut-off calls per review instead of three, and every review call logged with FR41's fields in the job record.

Background (not obvious from the code):
- The record (large JSON; read only the needed paths with a small script, never cat it) has `request`, `questions`, `answers`, `proposals`, `approved_scenarios`, `model_calls` (28 entries) and `events`. model_calls by index: 0 questions; 1 proposal; 2 scenario_review ok; 3 proposal; 4,5,6 scenario_review invalid cut_off true (reply 32 350 chars each, identical); 7 proposal invalid; 8 proposal ok; 9,10,11 scenario_review invalid cut_off true (35 281 chars each); 12 proposal invalid; 13 proposal ok; 14 scenario_review ok; 15,16 step_definitions; 17 step_definition_review ok; 18 plan; 19-27 worker. Each call has `reply`.
- Under the amended rule the second cut-off of a review ends it as a failed review, so the recorded third cut-off calls (6 and 11) are never asked for. Script the fake Ollama with the recorded replies in order, skipping 6 and 11, answering every review call whose record entry has `cut_off: true` with `done_reason: "length"` (normal `done_reason: "stop"` otherwise). Verify against the code that the proposer is asked again after each failed review (MAX_REVIEW_REWRITES = 3) so the sequence lines up; if the call order the server actually makes differs from this list, follow what the server asks for and explain it in your return rather than forcing it.
- Run the job until it waits for the owner's approval of the proposal (state `waiting_for_you` after call 14's review), or further if that is simpler with the existing replay helpers; the scenario reviews are what AC4 is about. If the run reaches the step-definition review, also assert its calls.
- Assertions: in the job record (GET the job through the API), group `model_calls` with step `scenario_review` by review (the job events `scenario_review` with detail `review N: ...` mark each review); no review has more than two calls with `cut_off: true`; the two cut-off reviews each have exactly 2 calls (not 3); total scenario_review calls is 2 fewer than the record's 7 (i.e. 5); every review call (scenario_review and step_definition_review) carries FR41's fields as the existing tests check them (model, duration_ms, outcome, reply_chars, thinking_chars in model_calls; and the `job_model_call` log lines with wall_ms, load_duration, prompt_eval_count, prompt_eval_duration, eval_count, eval_duration, thinking_chars, think — see server/src/http/jobsScenarioReview.test.ts ~:295-309 for how lines are captured); every re-ask request carries the reminder `REVIEW_REASK_REMINDER` exported from server/src/jobs/jobs.ts and num_predict is 2048 on every review request. Also assert, for contrast, that the record itself has 3 cut-off calls in each of those two reviews (reading the fixture), so the test states "instead of three".
- Replay style to copy: server/src/http/jobsMislabelReplay02.test.ts and server/src/http/jobsStepParameterReplay01.test.ts (read a record, set up a project, drive the job through the API, scripted fake Ollama).

Relevant Files:
- server/src/http/jobsMislabelReplay02.test.ts, server/src/http/jobsStepParameterReplay01.test.ts (style)
- server/src/http/jobsReviewReask.test.ts (T1's tests; fake Ollama with done_reason "length")
- server/src/jobs/jobs.ts (reviewScenarios, REVIEW_REASK_REMINDER, REVIEW_NUM_PREDICT) — read only
- .harness/evidence/M51zzi/try1/records/03-ts-greet-hi-impossible.json — read only

Files Allowed To Change:
- server/src/http/jobsReviewReplay03.test.ts (new)
- server/src/http/jobsScenarioReview.test.ts (ONE edit only, see "Tighten one assertion" below)

Tighten one assertion (from T1's verification): in server/src/http/jobsScenarioReview.test.ts, test "M51v-AC3: two cut-off review replies count as a failed review", the line `expect(requests.filter(isReview).slice(0, 2)).toHaveLength(2)` is vacuous. Replace it with an exact check that the first review made exactly 2 calls and no third: e.g. assert the scenario_review entries of `shown.model_calls` up to the "review 1: no valid verdict" point are exactly 2, or that the review requests sent before the second proposal request number exactly 2. Change nothing else in that file.

Constraints:
- No production code change. If the replay cannot line up without one, stop and say why.
- Do not edit existing tests other than the one assertion named above. Do not modify the record file.
- Scripted fake Ollama only; no live model, no server restart, no network.
- Run tests from server/ in the foreground only (never backgrounded), each bun test invocation under 10 minutes.
- Do not use git stash, do not commit (the orchestrator commits).
- Red check: run the new test once with REVIEW behaviour reverted is NOT required (T1 already changed it); instead state in your return which assertion would fail on the baseline code (03d7a0a) and why.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsReviewReplay03.test.ts src/http/jobsReviewReask.test.ts src/http/jobsScenarioReview.test.ts && bun run typecheck

Return:
- Summary (the scripted reply order actually used, where the run stops, what is asserted)
- Files changed
- Tests run (exact commands, pass/fail counts)
- Test result
- Unresolved issues
