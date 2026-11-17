TASK (M63zzzzzzk T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: catch the T1 limit error in four existing attempt loops as a turned-down attempt, pause after the last one; route tests)

Goal:
A feature question, plan, checks or checks fix-up call that hits the time limit or the length cap (FeatureCallLimitError from T1) is recorded as one turned-down attempt with a plain reason and retried; a valid reply on a later attempt is used; when the last attempt also hits a limit the feature pauses with that plain reason instead of hanging. Any other error keeps exactly today's path. The rewrite call keeps its existing error path (no change there).

Already built (T1, commit 58bdb2d5): server/src/jobs/featureCallLimit.ts exports FEATURE_NUM_PREDICT (16384), FEATURE_CALL_WALL_MS (30 min) and FeatureCallLimitError (kind "timeout" | "length", message is the plain reason: "The feature model's reply did not finish within 30 minutes." / "The feature model's reply was cut off at the length limit (16384 tokens)."). jobs.ts featureModelChat throws it and writes the model_calls line with outcome "timeout"/"length"; TaskLimits.featureCallWallMs shrinks the limit in tests. See server/src/jobs/featureCallLimit.test.ts for how a never-ending fake stream is built.

Relevant Requirements:
.harness/requirements.md FR248 (starts line 5270; read to the next "- [FR" entry), AC247 (line 7254 onward). Milestone: .harness/milestones.md section "## M63zzzzzzk" (### Outcome, "Fix (FR248 (2))" and "(3)").

Design (agreed at planning):
- server/src/jobs/featureQuestions.ts question attempt loop (~250-307): today a thrown error goes to the outer catch and pauses ("The feature questions could not be asked: ..."). Catch FeatureCallLimitError only, inside the loop: recordTurnedDown(store, id, { step: "questions", attempt, answer: "" (or whatever partial content is available), thinking: thought.text(), reason: error.message }) and continue to the next attempt. If the last attempt (MAX_FEATURE_QUESTION_ATTEMPTS) ended in a limit hit, pause with error.message as the pause reason (same pause choices as today's pause). Other errors: unchanged.
- server/src/jobs/featurePlan.ts: plan call loop (~1069), checks call loop in runChecksCall (~881-908), checks fix-up loop (~715-728): the same pattern with each loop's existing step name for recordTurnedDown and its existing pause helper / pause step / pause choices, MAX_FEATURE_PLAN_ATTEMPTS attempts. After the last attempt the pause reason is the plain limit reason (as an ill-formed reply pauses today, but with this reason).
- server/src/jobs/featureRewrite.ts: no behaviour change.
- Tidy from T1 (in scope): widen JobCallLog.outcome in server/src/jobs/jobModel.ts (line 83) to "ok" | "error" | "timeout" | "length" and remove the `as unknown as JobCallLog` cast T1 added in jobs.ts featureModelChat/chatLogged. Also in featureModelChat, where T1 wrote `if (featureLimit) signal = featureLimit.signal;`, combine with any caller-supplied signal (AbortSignal.any([callerSignal, featureLimit.signal]) when one exists) so a caller's signal is never discarded; a caller-signal abort must not be reported as "timeout".

Acceptance Criteria (M63zzzzzzk-AC2):
- New route test file server/src/http/featureCallLimit.test.ts, modelled on server/src/http/featureTurnedDown.test.ts and featurePause.test.ts (copy their helpers; do not edit those files), using a fake chat stream that never sends done and featureCallWallMs shrunk (e.g. 50-100 ms):
  (a) checks call: first attempt times out, second gives a valid reply -> a turned-down attempt with reason "The feature model's reply did not finish within ..." is recorded for the checks step, a model_calls line with outcome "timeout" exists, and the valid reply is used (feature moves on exactly as with a normal valid reply);
  (b) checks call: every attempt up to MAX_FEATURE_PLAN_ATTEMPTS times out -> MAX_FEATURE_PLAN_ATTEMPTS turned-down attempts, then the feature is paused with that plain reason (state "paused", pause_reason contains "did not finish within"), no hang;
  (c) checks call: a reply ending with done_reason "length" is turned down with the length reason and retried;
  (d) question call that times out once is retried and the next valid reply used;
  (e) plan call that times out once is retried and the next valid reply used;
  (f) checks fix-up call that times out is retried the same way (look at featureChecksFixUpPause.test.ts for how the fix-up step is reached);
  (g) a non-limit error (e.g. the fake chat throws a plain Error) keeps today's path (same pause reason as today) for at least the checks call.
- Red first: run the new tests before implementing and save the failing output to .harness/evidence/M63zzzzzzk-T2-red.log.
- Every existing test in the Tests line passes with no existing expect line changed.

Relevant Files:
- server/src/jobs/featureQuestions.ts, server/src/jobs/featurePlan.ts, server/src/jobs/featureStore.ts (recordTurnedDown), server/src/jobs/jobModel.ts, server/src/jobs/jobs.ts, server/src/jobs/featureCallLimit.ts
- server/src/http/featureTurnedDown.test.ts, featurePause.test.ts, featureChecksFixUpPause.test.ts, featurePlanChecks.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/featureQuestions.ts
- server/src/jobs/featurePlan.ts
- server/src/jobs/featureStore.ts
- server/src/jobs/jobModel.ts
- server/src/jobs/jobs.ts
- server/src/jobs/featureCallLimit.ts
- server/src/http/featureCallLimit.test.ts (new)
- .harness/evidence/M63zzzzzzk-T2-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzk-rules.txt and follow every line.
- Do not touch any prompt, reply schema, server/check-menu/ phrase, known-good reply or fixture.

Tests:
cd server && bun test src/http/featureCallLimit.test.ts src/jobs/featureCallLimit.test.ts src/http/featureTurnedDown.test.ts src/http/featurePause.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featurePlanChecks.test.ts src/http/featureQuestions.test.ts src/http/featurePlan.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
