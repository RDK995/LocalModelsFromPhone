# Diagnosis: run 2026-11-17T09-09-11-670Z-y3qqdt (e2e-list-screen)

## Where it went wrong

The run never left planning. The questions went normally: round 1 was answered at 09:10:45 and the runner said "enough" at 09:12:03. The plan call then came back at 09:13:53 with a good list of four jobs, and the server saved it on the feature (`job_list`, `updated_at` 09:13:53.589Z). After that the feature record did not change again. No new `model_calls` line, no `checks_proposals`, no `waiting_for_mac` flag, no pause. The runner checked the feature 1480 times until 09:58:56 and then failed the run under the 45-minute no-change rule. The report says the owner's real server stayed idle the whole time, so this is not a busy-server stall.

In the code, saving the job list is followed directly by the checks call (`runFeaturePlan` → `store.update(... job_list ...)` → `runChecksCall(reply.plan)` in `server/src/jobs/featurePlan.ts`). That is the call that writes the feature's checks scenarios. That call (`deps.chat(..., "feature_checks", ...)`) never returned. If it had returned, or thrown an error, it would have left a trace: `featureCallLogger` writes a `model_calls` line in its `finally`, and an error pauses the feature.

## Why

Calls to the feature model have no limit on how long they run or how much they write. `featureModelChat` in `server/src/jobs/jobs.ts` sends `{ model, messages, format, options: { num_ctx }, think: true }`. Unlike the job and review calls, it sets no `num_predict`. It also passes no abort signal to `chatLogged`, so `replyChunks` takes the path with no signal and waits on the stream for as long as it stays open. Job tasks have an 8-minute wall-clock limit and a `JOB_NUM_PREDICT` cap. Review calls have `REVIEW_NUM_PREDICT`. Feature calls (questions, plan, checks, rewrite) have neither.

We can't see the stream's words: they are kept only in memory and are not on the record. But the slot was free, because no `waiting_for_mac` was ever set. The same model had just answered the plan call, so it was already loaded. The likely cause is the model's answer: with thinking on and no cap, it kept thinking or writing without ever finishing the reply. The other possibility is a stream that hung open. Either way, the code is what turned that into a silent 45-minute hang. A single model answer that never ends cannot be retried, turned down or paused, because nothing ever times it out. And while the call runs, nothing on the record changes, so the runner cannot tell "still thinking" from "stuck".

## Proposed fix

A code fix, no prompt change:

1. Put a limit on every feature-model call in `featureModelChat`:
   - Pass `options.num_predict`, a cap on thinking plus answer length (in the same way as `JOB_NUM_PREDICT` / `REVIEW_NUM_PREDICT`).
   - Pass an `AbortSignal.timeout(FEATURE_CALL_WALL_MS)` (for example 10 minutes, set through `this.limits`) to `chatLogged` / `replyChunks`, so a stream that never ends is cut off.
2. Count a call that hits either limit as one failed attempt, not as a fatal error:
   - Give it a distinct outcome (for example `timeout` or `length`), and have `featureCallLogger` write it as a `model_calls` line. The record then changes and the stall is visible.
   - Have the attempt loops in `runChecksCall`, the plan call and the question call record it as turned down (`recordTurnedDown` with a plain reason) and retry, up to `MAX_FEATURE_PLAN_ATTEMPTS`.
   - After the last attempt, pause the feature with a clear reason. Today the feature hangs silently.
3. Add a test with a fake chat stream that never sends `done`. The feature checks call should give up after the limit, write a `model_calls` line, retry, and finally pause instead of hanging.

This removes the failure class "one model reply that never ends stalls the whole run" in code, whatever the model does.
