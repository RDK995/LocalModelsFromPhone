TASK M51zzj-T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: change the re-ask loop of both FR78 reviews in one production file plus API tests with a scripted fake Ollama; the call-budget rule (cut-off re-asked once vs invalid re-asked twice) and amending existing tests of the superseded rule need care, so not Cheap.

Goal:
Both FR78 reviews (scenario review and step-definition review) in server/src/jobs/jobs.ts follow FR78 as amended 2026-10-21:
1. Every review call sends `num_predict` 2 048 (was 8 192).
2. The FIRST call of a review is otherwise byte-for-byte what it is today (same messages, `temperature` 0, `seed` 78, same format, same num_ctx, think false).
3. Every re-ask (call 2 or 3 of the same review) adds a fixed reminder to reply with only the JSON verdict, and uses a different fixed seed, so no re-ask request equals any earlier request of that review (re-ask 2 and re-ask 3 must also differ from each other).
4. A reply cut off at the cap (`reviewCutOff` true: Ollama `done_reason` "length", or eval_count equal to the cap) is re-asked at most once: once any call of a review has been cut off, at most ONE more call is made; if that call is also cut off, or is invalid/empty, the review counts as a failed review. A valid verdict on that one re-ask is used as normal.
5. Other invalid or empty replies (not cut off) keep the up-to-twice rule (3 calls at most), then a failed review — unchanged.
6. A failed review behaves exactly as a failed review does today: scenario review -> the proposal goes back to the proposer with the reasons (MAX_REVIEW_REWRITES unchanged); step-definition review -> it uses one of FR67's 4 step-definition attempts (MAX_STEP_DEFINITION_ATTEMPTS unchanged).

Relevant Requirements:
- .harness/requirements.md FR78 (lines 715-748; read the whole item, especially the "Amended 2026-10-21" sentence at the end) and AC73 (lines 1360-1369). Read them.

Acceptance Criteria (milestone M51zzj, verbatim; this task covers AC1-AC3, AC4 is task T2):
- M51zzj-AC1: Through the server API with a scripted fake Ollama, both FR78 reviews (scenario review and step-definition review) send `num_predict` 2 048, and the first review call's request is otherwise unchanged (temperature 0, seed 78; the same inputs give the same first request).
- M51zzj-AC2: Every re-ask in either review carries the fixed reply-only reminder and a different fixed seed, so no re-ask request equals any earlier request of that review; an invalid or empty reply that was not cut off is still re-asked up to twice, then counts as a failed review.
- M51zzj-AC3: A reply cut off at the cap (Ollama `done_reason` "length") is re-asked exactly once; a second cut-off, or an invalid reply to that re-ask, counts as a failed review: for the scenario review the proposal goes back to the proposer as a failed review does, and for the step-definition review one of FR67's attempts is used.

Background (decisions already taken, follow them):
- Code today: constants server/src/jobs/jobs.ts:66-80 (MAX_REVIEW_CALLS = 3, REVIEW_SAMPLING = { temperature: 0, seed: 78 }, REVIEW_NUM_PREDICT = 8192, reviewCutOff); reviewScenarios ~:2495; reviewStepDefinitions ~:2556; stepDefinitionReviewRequest ~:2623; scenarioReviewRequest ~:2686. Both request builders spread `num_predict: REVIEW_NUM_PREDICT, ...REVIEW_SAMPLING`.
- Set REVIEW_NUM_PREDICT = 2048 (keep the exported name; update its doc comment to cite FR78 amended 2026-10-21). reviewCutOff's message already interpolates the constant.
- Add and export two constants next to them: `REVIEW_REASK_REMINDER` (one fixed English sentence, e.g. "Your earlier reply was not a valid verdict. Reply with only the JSON verdict described above: no other text, and keep each reason short.") and the re-ask seeds (e.g. `REVIEW_REASK_SEEDS = [79, 80] as const`, seed for call n>=2 is REVIEW_REASK_SEEDS[n-2]; any fixed distinct values different from 78 are fine).
- How the reminder is added: for a re-ask, take the request the builder returns for the first call and append the reminder as one extra final `{ role: "user", content: REVIEW_REASK_REMINDER }` message, and replace `options.seed` with the re-ask seed. Do not change the system or first user message. A small shared helper used by both reviews is preferred (e.g. `reaskRequest(request, call)`). The first call must not carry the reminder.
- Call budget: keep MAX_REVIEW_CALLS = 3 as the ceiling. Track whether any call so far was cut off; after a cut-off call at call k, the last allowed call is k+1 (never beyond 3). The loop ends early on a valid verdict as today.
- Failed-review reason text: today it is `The reviewer did not return a valid verdict after ${MAX_REVIEW_CALLS} tries.` Make the number the actual count of calls made (so the invalid-only path still says "after 3 tries" and existing tests checking that string still pass). When the review failed because of the cut-off rule, the reason must say the reply was cut off at the length limit (e.g. `The reviewer's reply was cut off at the length limit (2048 tokens) and the re-ask did not return a valid verdict (2 tries).`), so the proposer/writer is told why. The job event detail stays `review N: no valid verdict` / `attempt N: review: no valid verdict` as today.
- Logging is unchanged: every call goes through chatLogged with its call number as `attempt`, is pushed to `model_calls` with `cut_off: true` when cut off, and keeps FR41's fields (see existing test at jobsScenarioReview.test.ts ~:303-309 for the fields).
- The step-definition review's FR82 model swap (ensureReviewModel / restoreJobModel in the finally) must stay exactly as is.
- Existing tests that encode the SUPERSEDED rule and therefore must change (this is the owner's agreed requirement change, FR78 amended 2026-10-21, not a weakening). Change ONLY assertions that the amended FR78 contradicts, and list every edited test by name in your return with the FR78 sentence that forces it:
  * server/src/http/jobsScenarioReview.test.ts "M51v-AC3: a review reply that stops at the length limit is recorded as cut off and re-asked..." (~:344-365): asserts the re-ask text equals the first (`textOf(reviews[1])).toBe(textOf(reviews[0]))`) and seed 78 on every call. Update so the first call has seed 78 and no reminder, and the re-ask carries the reminder and a different seed.
  * server/src/http/jobsScenarioReview.test.ts "M51v-AC3: three cut-off review replies count as a failed review" (~:367-378): under the new rule only 2 calls are made; the scripted reply list must change accordingly (the third cutPass would otherwise be consumed by the proposer).
  * server/src/http/jobsScenarioReview.test.ts M51p-AC3 test ending ~:290 asserting `r.options.seed` is 78 for every review call: re-asks now use different seeds; keep seed 78 for the first call.
  * server/src/http/jobsStepDefinitionReview.test.ts "M51v-AC3: a review reply that stops at the length limit..." (~:302-325): same as the scenario one.
  * Any other existing assertion that fails ONLY because of seed/reminder/2048/cut-off-once (check jobsStepDefinitionReviewPython.test.ts, jobsReviewModel.test.ts). Assertions via the REVIEW_NUM_PREDICT / REVIEW_SAMPLING constants that keep passing need no edit. Do not delete any test; do not loosen anything else in them.

Relevant Files:
- server/src/jobs/jobs.ts (:66-80, reviewScenarios, reviewStepDefinitions, the two request builders)
- server/src/http/jobsScenarioReview.test.ts (fake Ollama setup, `cutOffReplies` mechanism for done_reason "length", `isReview`, `textOf`, `steps` helpers — copy its style)
- server/src/http/jobsStepDefinitionReview.test.ts (same, for the step-definition review)
- server/src/http/jobsStepDefinitionReviewPython.test.ts, server/src/http/jobsReviewModel.test.ts (check they still pass)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsReviewReask.test.ts (new: the AC1-AC3 tests, for both reviews)
- server/src/http/jobsScenarioReview.test.ts (only the superseded assertions listed above)
- server/src/http/jobsStepDefinitionReview.test.ts (only the superseded assertions listed above)
- server/src/http/jobsStepDefinitionReviewPython.test.ts, server/src/http/jobsReviewModel.test.ts (only if an assertion there fails solely because of the amended rule; say so)
- .harness/evidence/M51zzj/T1-red.log (new)

New tests required (in server/src/http/jobsReviewReask.test.ts, through the server API with a scripted fake Ollama, for BOTH reviews unless noted):
- AC1: num_predict is 2048; the first review request has temperature 0, seed 78, no reminder message; two jobs with the same inputs send identical first review requests (compare the request bodies).
- AC2: invalid, invalid, pass -> 3 calls; calls 2 and 3 end with the reminder message and use seeds different from 78 and from each other; no two review requests of that review are equal (JSON-compare bodies). Invalid x3 -> failed review (scenario: proposer gets the reason and a rewrite happens; step-definition: one FR67 attempt is used, e.g. the writer is called again with the reason / step-definition attempt count advances).
- AC3: cut-off, pass -> 2 calls, verdict used. cut-off, cut-off -> exactly 2 calls then failed review (scenario: back to the proposer, the next proposal request carries the cut-off reason; step-definition: one FR67 attempt used). cut-off, invalid -> exactly 2 calls then failed review. invalid, cut-off, pass -> 3 calls allowed (the cut-off at call 2 permits one more). Each failed case: no third review call for that review.

Constraints:
- Follow existing repository patterns. No new dependencies. Do not change unrelated behaviour (proposal, red gate, FR82 swap, FR83 inputs).
- Red first: write jobsReviewReask.test.ts, run it against the unchanged production code, save the command and its failing output to .harness/evidence/M51zzj/T1-red.log. Then implement until green.
- Scripted fake Ollama only; no live model, no server restart, no network.
- Run tests from server/ in the foreground only (never backgrounded); keep each bun test invocation to the files named below (under 10 minutes).
- Do not use git stash, do not commit (the orchestrator commits). Do not touch server/scripts/ (review-bench fixtures keep 8192: they are recorded live requests).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsReviewReask.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsReviewModel.test.ts && bun run typecheck

Return:
- Summary (the reminder text, the seeds, how the call budget is enforced, the failed-review reason texts)
- Files changed
- Every edited existing test, by name, with the FR78 sentence that forces the edit and the before/after of the assertion
- Tests run (exact commands, pass/fail counts)
- Test result
- Red evidence path
- Unresolved issues
