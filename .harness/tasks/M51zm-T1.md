TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one new field threaded through every model-call record site in server/src/jobs/jobs.ts (about 10 `job.model_calls.push` sites); ordinary implementation, not mechanical enough for Cheap because every site must be covered and some may not pass through chatLogged.

Concurrency note: two other workers are changing server/scripts/m51-live-jobs.ts(+test), .harness/evidence/M51/jobs/02-ts-greet-title.json and server/scripts/m51-branch-checks.sh(+test) at the same time. Do not touch those files; ignore them in git status.

Goal:
Every model call in a job's record (`job.model_calls`, type JobModelCall in server/src/jobs/jobStore.ts:40-62) holds the full request it sent to Ollama — the messages and the options (and the model, and think/format if the request has them) — as well as its reply (the existing `reply`/`reply_chars`/`reply_clipped` fields, unchanged). The request is NOT clipped.

Relevant Requirements:
- .harness/requirements.md AC56 (lines 1084-1099): "The run records the full request as well as the reply of every model call." FR84 (759-774) and AC54 (1071-1078) for context only.

Acceptance Criteria:
- M51zm-AC1: Through the server API with a scripted fake Ollama, every model call in a job's record holds the full request it sent (messages and options) as well as its reply.
- M51zm-AC4 (this task's part): focused server tests and `cd server && bun run typecheck` pass, with no test removed or weakened.

Design guidance (follow unless the code shows it is wrong; say so if you deviate):
- Add an optional field to JobModelCall, e.g. `request?: { model: string; messages: Array<...>; options?: Record<string, unknown>; think?: boolean; format?: unknown }` (absent on old records), documented with a "M51zm:" comment like the M51g fields.
- The request is built as an OllamaChatRequest and sent via `chatLogged` / `replyChunks` (jobs.ts ~2752-2800) with a `ReplySink` (jobModel.ts:88). Natural seam: chatLogged records the request on the sink (e.g. `sink.request = request`), and the record sites that spread `...replyRecord(sink.content, sink.thinkingChars)` also carry the request. Check every `job.model_calls.push` site in jobs.ts (grep it; lines ~1187, 1242, 1538, 1721, 1781, 1978, 2269, 2368, 2434, 2634 at baseline) — including error/invalid outcomes and calls that do not go through chatLogged — and make each record carry the request that call sent. If a site records a call where no request was sent at all (e.g. a load failure before sending), say which in your return and leave it without a request.
- Store a copy of what was sent (messages and options as sent), not a later-mutated array: if the code reuses/mutates the messages array between calls (multi-turn task loops), snapshot it at send time.

Tests to write (Red first, then Green):
- New file server/src/http/jobsModelCallRequest.test.ts. Use the scripted fake Ollama pattern of an existing API test that runs a job through several steps (e.g. server/src/http/jobs.test.ts, which reads `shown.model_calls`, or server/src/http/jobsLibraryStepReplacement.test.ts). Make the fake Ollama capture every request object it receives. Run a job through the API far enough to cover several step kinds (questions, scenarios, step definitions, a task; reaching ready_for_sign_off is best if an existing test already scripts that path). Then GET /v1/jobs/{id} and assert: model_calls is non-empty; every entry has `request` with a non-empty `messages` array and an `options` object; entry i's request.messages and request.options deep-equal the i-th request the fake Ollama captured (same count of calls and records — if the count legitimately differs, e.g. model load calls, explain and match by order on the chat calls); the request messages are not clipped (assert one long message, > 4000 chars, e.g. from a long job request text, is stored whole); and `reply` is still present.
- Also cover one invalid/error-outcome call if a simple scripted path exists (e.g. a reply that is not valid JSON) — its record also holds the request.

Relevant Files:
- server/src/jobs/jobStore.ts (JobModelCall 40-62, model_calls ~204)
- server/src/jobs/jobModel.ts (ReplySink 88, replyRecord 111-122)
- server/src/jobs/jobs.ts (push sites; chatLogged ~2786; callModel 2666)
- server/src/http/jobs.test.ts, server/src/http/jobsAllowList.test.ts (existing model_calls assertions)

Files Allowed To Change:
- server/src/jobs/jobStore.ts
- server/src/jobs/jobModel.ts
- server/src/jobs/jobs.ts
- server/src/http/jobsModelCallRequest.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour (reply clipping, outcomes, FR41 log lines stay as they are).
- Do not introduce dependencies. Do not weaken, skip or remove any test; do not edit existing test files. If an existing test breaks because it deep-equals a model_calls entry, stop and report it rather than editing it.
- NEVER run the full `bun test` suite (it exceeds the 10-minute shell cap); never run tests in the background; never git stash; do not commit.

Tests (focused; run in the foreground from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsModelCallRequest.test.ts src/http/jobs.test.ts src/http/jobsAllowList.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsRedGate.test.ts src/http/jobsCoderModel.test.ts
bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
