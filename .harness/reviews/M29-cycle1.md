# M29 Review - cycle 1

Verdict: CHANGES REQUIRED
Diff: git diff d3b741ae4b14283cacaa790851f0c3e053780c25 HEAD (branch m29-reply-token-counter)
Validation (reviewer re-run, log .harness/evidence/M29-review.log): server `bun test` 494 pass / 0 fail, `bun run typecheck` exit 0; mobile `bun test` 691 pass / 0 fail, `bun run typecheck` exit 0.

## Acceptance criteria

Acceptance Criterion:
M29-AC1 - Server done event carries eval_count: ordinary = the call's count; web = sum over every tool round's call; deep research = sum over every call; thinking included; existing done fields unchanged.

Implementation Evidence:
server/src/generations/manager.ts run(): `evalCountSum` / `evalDurationSum` accumulated from each round's final chunk, passed to `completeStats`; server/src/generations/research.ts already sums per call (unchanged).

Test Evidence:
server/src/http/replyTokenCount.test.ts - ordinary 13 with a thinking chunk; web 5+7+11 = 23 and tokens_per_second 23/3; fallback to content chunk count; deep research sum over every call including a retried one; done keys asserted unchanged; POST /v1/chat and GET /v1/generations/{id}/events replay agree.

Result:
PASS

Acceptance Criterion:
M29-AC2 - While streaming, the line shows an estimate (thinking included) and seconds, rising with content and thinking; replaced at done by the exact count; both modes; ordinary, web, deep research.

Implementation Evidence:
mobile/src/ui/replyTokenCounter.ts (estimate ceil(chars/4), line format), mobile/src/ui/streamReducer.ts done case (finishedAt, evalCount), mobile/src/ui/chatItems.ts tokenLineFor, mobile/src/app/chat.tsx (startedAt at send, ticker, render).

Test Evidence:
mobile/src/chat/replyTokenCounterSession.test.ts (ordinary chat, web, deep research, coding: 2/4/6 tokens at 1/2/3 s, then "↓ 99 tokens · 4s"); mobile/src/ui/replyTokenCounter.test.ts.

Result:
PASS

Acceptance Criterion:
M29-AC3 - Final count and time saved and shown after reload; a stopped reply keeps the count it had at the stop; resume continues counting; error saves no count; old replies show no line.

Implementation Evidence:
mobile/src/chat/conversationSession.ts persist (`finalReplyCount`, error excluded); mobile/src/store/conversationStore.ts `eval_count` / `reply_seconds` + validation; mobile/src/ui/chatItems.ts saved-message line.

Test Evidence:
mobile/src/chat/replyTokenCountSaved.test.ts - reload, resume (4 not 2, 3 s), error (no fields, no line) and old reply (no line) are proven. The stop case is not: "a stopped reply keeps the done event's count" asserts that the count at the stop (estimate 2) is *replaced* by the cancelled done event's 5, and neither stop test includes thinking. With real server behaviour the saved count for a stopped reply is lower than the count shown at the stop (Finding 1).

Result:
FAIL

## Findings

### Finding 1

Severity:
IMPORTANT

Problem:
A stopped reply does not keep the count it had at the stop. When an ordinary or web reply is stopped, the server's cancelled done event carries `eval_count: contentChunks` - the number of *content* chunks only. It excludes every thinking chunk and discards the exact Ollama counts already summed for finished web tool rounds (`evalCountSum`). The phone treats any `eval_count > 0` as the exact count and replaces its thinking-inclusive estimate with it, both on the live line (`replyTokenLineFor`) and in the saved value (`finalReplyCount`). A thinking model that is stopped after, say, about 1,000 thinking tokens and 10 answer tokens shows roughly "↓ 1000 tokens" up to the stop. It then drops to "↓ 10 tokens", and 10 is what gets saved. For a web reply stopped in round 3, the exact counts of rounds 1-2 are lost.

Evidence:
server/src/generations/manager.ts lines 386-390 (cancelled DoneEvent `eval_count: contentChunks`; `contentChunks++` only on `chunk.message.content`, line 288); mobile/src/ui/replyTokenCounter.ts `finalReplyCount` (uses `evalCount` when > 0) and `replyTokenLineFor` (`evalCount ?? estimate`); mobile/src/ui/streamReducer.ts done case (records evalCount regardless of status); mobile/src/chat/replyTokenCountSaved.test.ts "a stopped reply keeps the done event's count" (asserts replacement 2 -> 5, no thinking).

Why it matters:
FR60 says "A stopped reply keeps the count up to the stop" and the count includes thinking. M29-AC3 says "a stopped reply keeps the count it had at the stop". The cancelled count is neither Ollama's exact figure nor the count shown at the stop, and it leaves thinking out. So the number the owner sees can fall sharply at the moment they press Stop, and that wrong number is the one saved.

Suggested correction:
Either of these (the first is smaller and keeps the server untouched):
(a) Phone: on a done event with `status: "cancelled"`, keep the estimate rather than the done event's eval_count. In streamReducer, record `finishedAt` but not `evalCount` for cancelled; or in `finalReplyCount`/`replyTokenLineFor`, prefer the estimate for cancelled. Or
(b) Server: make the cancelled eval_count `(evalCountSum ?? 0)` plus the chunks of the interrupted round, counting thinking chunks too.
Whichever is chosen, add a test where a stopped reply includes thinking (and, for (b), an earlier finished web round), and assert that the saved and shown count equals the count shown just before the stop.

### Finding 2

Severity:
OPTIONAL

Problem:
The live line and the saved value disagree when a done event carries eval_count 0, as a cancelled or failed deep research run does. `replyTokenLineFor` uses `evalCount ?? estimate`, so the live pending line briefly shows "↓ 0 tokens". `finalReplyCount` treats 0 as missing and saves the estimate, so after the store reload the line changes again.

Evidence:
mobile/src/ui/replyTokenCounter.ts `replyTokenLineFor` vs `finalReplyCount`; server/src/generations/manager.ts lines 198 and 205-208 (research cancelled/failed eval_count 0).

Why it matters:
A brief flicker to 0 before the saved value appears. It is cosmetic, but the two helpers should share one rule.

Suggested correction:
Apply the same `> 0` rule (or the Finding 1 rule) in `replyTokenLineFor` that `finalReplyCount` uses.
