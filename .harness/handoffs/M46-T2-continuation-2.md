# M46-T2 continuation 2 (written by worker, continuation 1, at turn limit)

## State of the tree (uncommitted, nothing stashed)
Production draft from attempt 4 is reviewed and looks complete against the packet design; NOT changed in continuation 1:
- server/src/models/manager.ts: `loadAndWait(name, {confirm, numCtx})`, `startLoad` split, `runLoad(name, numCtx?)` (numCtx generalises research special case), `backgroundRun` + `waitUntilIdle()`.
- server/src/jobs/jobs.ts: `JobModelPort`, `JobModelOptions`, `ReplyInProgressError`, `confirmPastReply(confirm)` on resume/approve(when wouldStartAdded)/runQueue(when wouldStartOnRun)/allowPackage/refusePackage/answerTaskQuestion; `ensureJobModel()` before each running-stage model call (step defs ~726, plan ~920, ~1093, ~1151, worker turn ~1273).
- jobQueue.ts: `holdsQueue`, `wouldStartAdded()`, `wouldStartOnRun()`.
- jobRoutes.ts: `readConfirm`, 409 confirmation_required mapping, `loadJobModel` option, 4th param `models`.
- server.ts: wires jobModel port over `modelManager.loadAndWait(..., {confirm:true, numCtx})` and `replyInProgress`.
- index.ts: `loadJobModel: true`.
- manager.test.ts: added tests (pass).

Continuation 1 edited ONLY server/src/http/jobsJobModel.test.ts:
- `replyInProgress()` now opens the chat stream over a raw `Bun.connect` socket (Connection: close) instead of fetch.
- `post`/`get` helpers got `keepalive: false`.
Neither fixed the problem below (they can be reverted or kept).

## Test status
`bun test src/http/jobsJobModel.test.ts`: setup, (a), (d) PASS. (b) approve-while-reply HANGS (120 s timeout); (c), (e), (b-resume) then fail as cascades of the hung (b) (its job/approve lands late, reply still open, etc.). Not yet run: full `bun test`, `bun run typecheck`.

## Diagnosis so far of the (b) hang
- Hang is inside the test helper `replyInProgress`, in the poll loop `await get("/v1/state")` AFTER the chat stream has started (the POST /v1/chat returned 200, fake chat was called).
- The server DOES run the /v1/state handler (fake ps() is called) and a `curl` spawned from inside the test during the hang gets a full /v1/state response with `generation` set. Event loop is not starved (setInterval heartbeats fire).
- So the in-process Bun fetch client (bun 1.4.0) never receives the /v1/state response while the SSE stream is open — even with keepalive:false and the stream on a raw socket. Cause unknown. Note server.test.ts does fetch-during-stream successfully (with FakeOllamaClient, a fresh server per test) — compare: our test has one shared server for all tests and earlier responses whose bodies were never consumed (`(await post(...)).status`). Next suspects: (1) unconsumed response bodies from earlier post() calls exhausting/locking Bun's client; consume them (`await res.text()`) in helpers; (2) sseResponse/keepAliveMs interaction — pass a small `keepAliveMs` to createServer; (3) check whether the very first fetch after the stream starts hangs even for a trivial route.
- Production code may well be correct; the hang has not been shown to be a product bug (curl answers).

## Exact next step
1. Try (1): make post/get consume bodies (return a Response clone after reading, or change call sites to read `.json()/.text()`); rerun `bun test src/http/jobsJobModel.test.ts`.
2. Once (b) passes, fix any genuine failures in (c)/(e)/(b-resume), then run the packet Tests: `cd server && bun test src/http/jobsJobModel.test.ts src/models/manager.test.ts && bun test && bun run typecheck`.
3. Packet AC(c) also mentions task question; only package path is tested (acceptable per "package request or task question").
