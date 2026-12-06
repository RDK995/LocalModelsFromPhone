TASK M63zzzzzd-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new async review-model call inside the green ladder's dispute path, plus an HTTP-level test with a stubbed reply queue; bounded to the dispute path, clear test oracle)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzd-rules.txt first and follow it exactly.
Another worker is concurrently editing server/scripts/e2e-runner.ts and a new server/scripts/e2e-runner-disputes.test.ts: do not touch them.

Background (FR223, second part; first part M63zzzzzc is done). Today `disputeRedTest` in server/src/jobs/jobs.ts (~line 3205) opens a dispute, calls `decideDispute(input)` (server/src/jobs/redRules.ts ~1207, four fixed rules), records event `red_test_dispute_decided` with `disputeDecidedDetail(...)` (redRules.ts ~111), and when no rule decides returns false (the test stays locked, the ladder goes on). Requirement: "if no rule decides, the job's review model (never the worker or the job model's own green attempt) judges, from the task, the scenario, the test and the failure, whether the test is wrong. If wrong, the test is unlocked and a new red test is written for the same scenario; it must fail first and passes through the same red-stage gate before it is locked. If right, the test stays locked and the task goes on as today." Recorded interpretation: a verdict that cannot be read leaves the test locked, recorded with decider "review model" and its outcome.

Goal:
1. When `decideDispute` returns null, make ONE fresh review-model call (a new messages array: a judge system prompt plus one user message; never the worker's/green attempt's conversation) using `this.reviewModelName`, through the same logged chat helper and model-loading path the scenario review uses (see reviewScenarios ~5384: `chatLogged(..., "scenario_review", ...)`, ensureReviewModel ~5876; follow how later job-model calls get the job model back). Use a new call label, "red_test_dispute_review". The user message must contain: the task's goal and files; the scenario(s) the task covers (task.scenarios names, plus each scenario's Given/When/Then steps if the job holds them); the locked test's path and full content; the failure output (trimmed, e.g. first ~40 lines). Ask for JSON only, with a `format` schema: {"verdict": "wrong" | "right", "reason": string}. Use REVIEW sampling/num_predict constants like the scenario review.
2. Parse the reply in redRules.ts (the one red-stage rules module; M63zzzzzb made it the home of every red-stage decision): add a row "dispute-review-model" to the rules table alongside the existing dispute-* rows, with plain reason and a feedback builder (the feedback the red stage gets when the test goes back, e.g. "The locked test P was found wrong (review model): <reason>. Write a new red test for the same scenario..." — keep the same wording shape as the existing dispute rows' feedback, which tests check with `The locked test ${path} was found wrong (${rule})`). Export a pure parser, e.g. `parseDisputeVerdict(text): { verdict: "wrong" | "right"; reason: string } | null` (null = unreadable: not JSON, verdict missing/other, reason missing/empty). A chat call that throws (other than a job cancel/abort, which must propagate as other calls do) counts as unreadable.
3. Event detail for `red_test_dispute_decided` when the review model decides — EXACT formats (another task's report parser depends on them; put them in redRules.ts beside disputeDecidedDetail, which must keep returning exactly what it returns today for null and for a rule):
   - wrong:      `task N: the dispute of the locked test P was decided by review model (wrong: the test is unlocked and a new red test is written for the same scenario): <reason>`  (reuse the DISPUTE_WRONG constant)
   - right:      `task N: the dispute of the locked test P was decided by review model (right: the test stays locked): <reason>`
   - unreadable: `task N: the dispute of the locked test P was decided by review model (unreadable verdict: the test stays locked)`
   One `red_test_dispute_decided` event per dispute, as today.
4. Wrong → `returnTestToRed(...)` exactly as a rule-decided wrong does (the new test must fail first and pass the red gate before it is locked) and return true. Right / unreadable → return false (the ladder goes on as today). At most one dispute per task stays as today.
5. Add a jobs option `disputeReview?: boolean` beside `scenarioReview?: boolean` (jobs.ts ~687; same plumbing through createServer's `jobs` options), default ON (undefined = on). When it is false, keep today's behaviour exactly: no review call, detail `disputeDecidedDetail(n, path, null)` ("decided by none").
6. Permitted change to an existing test file (the ONLY one): in server/src/http/jobsRedDispute.test.ts, inside makeServer's createServer jobs options, add `disputeReview: false` (that file's undecided tests use a shared reply queue that the new call would consume). No other line of that file may change.

Acceptance (new file server/src/http/jobsRedDisputeReview.test.ts, modelled on jobsRedDispute.test.ts — copy its fake Ollama, helpers and fixtures; configure a review model name distinct from the job model the way existing tests do (grep review_model / reviewModel in server/src/http/*.test.ts and server/src/jobs/jobModel.ts); disputeReview left on):
- AC1: with no fixed rule deciding (the CLEAN test fixture), a stub "wrong" verdict unlocks the test, the task goes back to red, a new red test for the same scenario is written, fails first, passes the red gate and is locked with a new sha256; decided detail contains "decided by review model" and the wrong text; red-stage feedback contains `The locked test <path> was found wrong (review model)`. The recorded requests show exactly one dispute-judge request whose `model` is the configured review model (not the job model), whose messages are a fresh 2-message array (judge system prompt + user), and whose user content contains the task goal, the scenario name, the locked test's content and a distinctive substring of the failure output.
- AC2: a "right" verdict keeps the same lock sha256 before and after, no red_test_send_back/return to red, the ladder goes on as today; detail is exactly the right format. An unreadable verdict (e.g. reply "not json") does the same with exactly the unreadable format.
- Unit tests (new test() blocks in server/src/jobs/redDispute.test.ts or a new src/jobs/redDisputeVerdict.test.ts): parseDisputeVerdict on wrong/right/garbage/missing reason; the three detail formats exactly; the new row exists with a plain reason and a feedback builder.
- disputeReview: false gives exactly today's "decided by none" behaviour (jobsRedDispute.test.ts passes unchanged apart from item 6).

Files Allowed To Change:
- server/src/jobs/jobs.ts (disputeRedTest, a request builder near the other review requests, the option plumbing)
- server/src/jobs/redRules.ts (new row, parser, detail helper)
- server/src/http/server.ts or wherever createServer passes `jobs` options through (only if needed for the new option)
- server/src/http/jobsRedDispute.test.ts (item 6 only)
- server/src/http/jobsRedDisputeReview.test.ts (new)
- server/src/jobs/redDispute.test.ts (new test() blocks only) or new server/src/jobs/redDisputeVerdict.test.ts
- server/src/jobs/redRules.test.ts (new test() blocks only, only if the rows-table test requires a new row listing — do not edit existing expects; if an existing expect counts rows and fails, STOP and report)

Constraints: follow existing patterns; no new dependencies; do not weaken tests; never commit. If any existing test outside jobsRedDispute.test.ts fails because a dispute now calls the review model, STOP and return BLOCKED naming it.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
- G10 from the rules file: bun test src/http/jobsRedDispute.test.ts src/jobs/redDispute.test.ts src/http/jobsRedDisputeReview.test.ts  (add src/jobs/redDisputeVerdict.test.ts if you create it)
- G9: bun test src/jobs/redRules.test.ts
- G1: bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redClimbingAlias.test.ts src/jobs/redClimbingAliasReplay.test.ts
- G6: bun test src/http/jobsRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedClimbingPaths.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedOutOfTaskWarning.test.ts src/http/jobsRedForcedSendBack.test.ts src/http/jobsRedBareName.test.ts src/http/jobsRedInstall.test.ts
- TC: bun run typecheck

Return: Summary; Files changed; Tests run (each command with pass/fail/expect counts verbatim); Test result; Unresolved issues; RESULT: PASS | FAIL | BLOCKED | CONTINUE.

---
Previous Attempt (cumulative)
Attempt 3 (Mid, sonnet): worker PASS, verifier FAIL (.harness/evidence/M63zzzzzd-T1-verifier.log). Its changes are still in the working tree (uncommitted) — KEEP them and correct only the points below. Everything else verified (G10 35/0/234, G9 14/0/460, G1 206/0/491, G6 33/0/251, TC 0; exact formats; no existing expect changed).
Why it failed:
1. AC1 "a new red test ... locked with a new sha256" is not shown: in jobsRedDisputeReview.test.ts the rewritten test is `edit(LOUD, "", CLEAN)`, byte-identical to the locked test, so the lock stays sha(CLEAN); `expectWrongAndRewritten` (with `not.toBe(oldLock)`) is defined but never called. Fix: the rewritten red test must be different content for the same scenario (it must still fail first and pass the red gate), and the test must assert the new lock is sha(newTest) and differs from the old lock (use the helper or equivalent).
2. The dispute-review call pushes no record to the job's `model_calls`, unlike the scenario/step reviews. AC1 says "the recorded model calls show the judgement went to the job's review model". Fix: record it in job.model_calls exactly the way the scenario review does, and assert in the AC1 test that the job record's model_calls has one entry for the dispute review naming the review model (and none naming it for the job model).
3. Remove the cast `"red_test_dispute_review" as JobCallLog["step"]`: add the label to the `JobCallLog["step"]` union in server/src/jobs/jobModel.ts (now allowed: server/src/jobs/jobModel.ts, that union only, plus any matching label list if one exists there).
4. Add a test in jobsRedDisputeReview.test.ts (a second server with `disputeReview: false`, or reuse) that an undecided dispute makes NO review-model request and records "decided by none".
Escalated: tier (Mid -> Top, attempt 4, after a falsified Mid attempt).
Files Allowed To Change for attempt 4: as above plus server/src/jobs/jobModel.ts (step union only).
