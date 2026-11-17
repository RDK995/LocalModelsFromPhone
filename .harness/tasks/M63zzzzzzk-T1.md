TASK (M63zzzzzzk T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: add a length cap and a wall-clock limit to the shared feature-model call plus a distinct limit error and call-log outcome)

Goal:
Every feature-model call (question, plan, checks, checks fix-up, rewrite) sends a length cap and ends within a time limit that starts once the call holds the model slot. A call that hits the time limit or the length cap throws a distinct, exported error and its model_calls line records outcome "timeout" or "length". No caller loop changes in this task (that is T2).

Relevant Requirements:
.harness/requirements.md FR248 (starts line 5270; read to the next "- [FR" entry), AC247 (line 7254 and the lines after it). Milestone: .harness/milestones.md section "## M63zzzzzzk" (### Outcome, "Fix (FR248 (1))" and "(2)"). Diagnosis: .harness/evidence/e2e/2026-11-17T09-09-11-670Z-y3qqdt/diagnosis.md.

Design (agreed at planning):
- server/src/jobs/jobs.ts: new export `FEATURE_NUM_PREDICT = 16384` beside REVIEW_NUM_PREDICT (line ~110); new export `FEATURE_CALL_WALL_MS = 30 * 60 * 1000`; TaskLimits (line ~688) gains optional `featureCallWallMs?: number`.
- featureModelChat (jobs.ts, ~7051; grep for it): options become `{ num_ctx: <as today>, num_predict: FEATURE_NUM_PREDICT }` (keep think and everything else as today). Pass `AbortSignal.timeout(this.limits.featureCallWallMs ?? FEATURE_CALL_WALL_MS)` (combined with any existing wait/cancel signal, e.g. AbortSignal.any) to chatLogged, created only AFTER the call holds the slot (after the job / feature slot waits), so slot waiting is not counted.
- A new exported error class, e.g. `FeatureCallLimitError extends Error` with `kind: "timeout" | "length"` and a plain message: timeout -> "The feature model's reply did not finish within 30 minutes." (derive the minutes from the configured wall ms so a shrunken limit still reads sensibly is acceptable, but at the default it must read exactly that); length -> "The feature model's reply was cut off at the length limit (16384 tokens)." (use FEATURE_NUM_PREDICT in the text). Put it where both jobs.ts and featurePlan.ts / featureQuestions.ts can import it without an import cycle problem (a small new module such as server/src/jobs/featureCallLimit.ts is fine).
- Timeout detection: the abort came from the time-limit signal (not from a cancel / wait signal) -> throw FeatureCallLimitError("timeout"). Length detection: the finished reply's done_reason is "length", or eval_count === FEATURE_NUM_PREDICT -> throw FeatureCallLimitError("length") (look at how the reviewer's length check at jobs.ts ~138-145 reads doneReason / evalCount from the sink and mirror it).
- JobCallLog's outcome type gains "timeout" and "length"; chatLogged (or the feature path through it) writes the model_calls line with that outcome via the logger it was given (featureCallLogger, server/src/jobs/featureStore.ts:307). Other outcomes unchanged.
- Any other error keeps exactly today's path.

Acceptance Criteria (M63zzzzzzk-AC1):
- New unit test file server/src/jobs/featureCallLimit.test.ts (use the existing fake chat / fake Ollama patterns from the feature tests, e.g. featureSlot.test.ts or featureLiveWords.test.ts):
  (a) a feature request's body carries options.num_predict === FEATURE_NUM_PREDICT (and num_ctx as today);
  (b) a fake stream that never sends done, with featureCallWallMs shrunk (e.g. 50 ms): the call rejects with FeatureCallLimitError kind "timeout" in well under a second, and a model_calls line with outcome "timeout" is written for the feature;
  (c) a reply ending with done_reason "length" rejects with kind "length" and writes outcome "length";
  (d) slot waiting is not counted: while the slot is held by another call for longer than the shrunken limit, then released, the waiting call still gets its full limit and succeeds with a normal reply;
  (e) a normal reply is unchanged (no error, outcome as today).
- Red first: run the new test before implementing and save the failing output to .harness/evidence/M63zzzzzzk-T1-red.log.
- Every existing test in the Tests line passes with no existing expect line changed.

Relevant Files:
- server/src/jobs/jobs.ts (REVIEW_NUM_PREDICT ~110, reviewer length check ~138-145, TaskLimits ~688, featureModelChat ~7051, chatLogged, JobCallLog)
- server/src/jobs/featureStore.ts (featureCallLogger ~307)
- server/src/jobs/featureSlot.test.ts, featureLiveWords.test.ts, server/src/http/featureQuestions.test.ts, featureStream.test.ts (patterns; they check options.num_ctx and toMatchObject({ model, think }) and must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featureStore.ts
- server/src/jobs/featureCallLimit.ts (new, optional)
- server/src/jobs/featureCallLimit.test.ts (new)
- .harness/evidence/M63zzzzzzk-T1-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzk-rules.txt and follow every line.
- Do not touch any prompt, reply schema, server/check-menu/ phrase, known-good reply or fixture.
- Do not change featurePlan.ts / featureQuestions.ts / featureRewrite.ts caller loops (T2 does that).

Tests:
cd server && bun test src/jobs/featureCallLimit.test.ts src/jobs/featureSlot.test.ts src/jobs/featureLiveWords.test.ts src/jobs/featureChecksCall.test.ts src/http/featureQuestions.test.ts src/http/featureStream.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
