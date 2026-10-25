TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: thread an in-memory per-job live-words holder through the job engine's two model-call helpers and their call sites, plus characterisation tests comparing streamed (chunked) and one-chunk replies; no change to requests, joining, caps, timeouts or failures.

Goal:
While any job model call or review model call is in flight, the words that have arrived so far are held in the server's memory for that job (growing as chunks arrive), and after the call ends that call's words stay available with a flag saying no call is in flight — readable through a public JobsService method. Every call keeps returning exactly what it returns today. Prove that with new server tests that feed the same replies once as a single chunk (as every existing fake does) and once split into many chunks, and compare.

Relevant Requirements:
- FR94 (.harness/requirements.md ~956-963): every job model call (and FR82 review calls) is received as a stream so the words can be shown live; what each call returns to the job is exactly what it returns today (same request, same content once complete, same FR81 caps, timeouts and failure handling; thinking off). Between calls the last call's words are kept. The live words are not written to the job record or anywhere on disk; only the existing log lines (FR76: events, model_calls; FR41 log line) are kept.
- AC92 (.harness/requirements.md ~1686-1692).

Acceptance Criteria (this task covers M51zzzf-AC1, AC2, AC4 and the engine side; the HTTP route is task T2):
- M51zzzf-AC1: Server tests feed recorded job model and review model replies through a fake Ollama as a stream of chunks, including chunk splits inside JSON and inside code, and show each call returns content identical to today's result for the same reply, with the same request sent (model, messages, think off, num_ctx, num_predict 4096 for job calls and 2048 for review calls, review sampling unchanged).
- M51zzzf-AC2: Server tests show a cut-off stream, an error mid-stream and an Ollama refusal each end the call with the same outcome as today (same error, same retry or re-ask under FR78/FR81 rules, same model_calls/FR41 log line), and nothing partial is recorded as the reply.
- M51zzzf-AC4: Server tests show the live words are not written to the job record or to disk: after a job whose calls streamed, the saved record's model_calls and events are the same as today's for the same replies, and no new file appears under the jobs or worktrees directories.
- Engine: a new public method on JobsService (server/src/jobs/jobs.ts), `liveWords(id: string): { in_flight: boolean; step: string | null; words: string } | null` — null when `this.get(id)` is null (unknown job); `{ in_flight: false, step: null, words: "" }` for a known job with no call yet; during a call `{ in_flight: true, step: <the call's step>, words: <content joined so far> }`; after the call `{ in_flight: false, step: <that call's step>, words: <that call's whole content> }` until the next call for the same job starts (which resets words to ""). T2 will serve this over HTTP, so keep this exact shape.

Design (decided; follow it):
- New file server/src/jobs/liveWords.ts: a small class `LiveWords` holding a `Map<string, { inFlight: boolean; step: string | null; words: string }>` with `start(jobId, step)`, `update(jobId, words)` (sets the whole accumulated text), `finish(jobId)` (in_flight false, step and words kept) and `get(jobId)` returning the snake_case shape above (default for an absent id: in_flight false, step null, words ""). It must not import fs, path or anything that writes; memory only. Export the shape as `LiveWordsView` (T2 mirrors it in shared/api.ts).
- JobsService owns one `LiveWords` instance. `chatLogged` (jobs.ts ~3541) and `chat` (jobs.ts ~3597) gain one optional trailing parameter carrying the job id (chatLogged already has its `step`; `chat` needs `{ jobId, step }` — use the same step string the call site records on its model_calls entry, e.g. "questions" for callModel ~3419, "task_question" for the call ~2390). Inside: `start` before the first chunk is awaited, `update` right where `content` is extended (only content, never thinking), `finish` in the existing `finally` (chatLogged) / a new try/finally (chat) so it runs on success, error, abort and cut-off alike. Every call site in jobs.ts of chatLogged/chat passes its job id (~1462 step_definitions, ~1995 and ~2332 plan, ~2390 task_question, ~2524 worker, ~2890 proposal, ~3057 scenario_review, ~3133 step_definition_review, ~3439 questions via callModel — check with grep, there may be more). server/src/jobs/jsonValidity.ts is a model probe, not a job call: leave it alone.
- Do NOT change: the request objects built (reviewCallRequest, num_ctx, num_predict JOB_NUM_PREDICT 4096 / REVIEW_NUM_PREDICT 2048, REVIEW_SAMPLING, think false, format), replyChunks, how `content` is accumulated or returned, ReplySink handling, the FR41 log line, model_calls entries, error/abort/cut-off handling, timeouts, retry/re-ask logic. The live words are never put on the Job record, ReplySink, model_calls, events, or any file.

Tests to write (Red → Green):
1. server/src/jobs/liveWords.test.ts (new): unit tests of LiveWords — default view, start/update/finish sequence, a second start resets words, two job ids independent, and the source file contains no "fs" / "writeFile" import (read the source text). Red first (file missing), then green.
2. server/src/http/jobsStreamedReplies.test.ts (new): HTTP-level characterisation tests in the style of server/src/http/jobsModelCallRequest.test.ts, jobsCutOff.test.ts and jobsReviewReask.test.ts (createServer with a fake `ollama`, temp jobsDir/worktreesDir, createProject from ../jobs/createProject). Build a test-only fake factory that, for the same scripted replies, either yields each reply as one `done: true` chunk (today's fakes) or splits the content into many chunks (e.g. every 3-7 characters, plus deliberate splits inside a JSON string/key and inside a code block) with the `done: true` metadata (done_reason, eval_count, etc.) only on the last chunk. Use recorded replies: reuse the reply text/fixtures an existing replay test feeds (e.g. one of server/src/http/jobs*Replay*.test.ts — read only, import or copy its data, do not edit it) or replies of the same shape the existing job tests use. Run the same job flow through a one-chunk server and a chunked server and assert:
   - AC1: the requests the fake received are deep-equal between the two runs (JSON copy at send time), and include at least: a questions call, a scenario proposal call, a scenario_review call (review enabled; num_predict 2048 with REVIEW_SAMPLING) and a worker call (num_predict 4096) — each asserted for think false and the expected num_ctx/num_predict; the job's resulting record content (questions, proposals, model_calls reply fields, events kinds/details, state) is identical between the two runs, ignoring only timestamps, durations, ids and wall_ms.
   - AC2: three failure shapes, each compared one-chunk vs chunked (or, where one-chunk cannot express it, asserted against the behaviour the baseline code gives — write the test so it passes on the unchanged engine first): (a) cut-off — the reply ends with done_reason "length" / eval_count at the cap (as jobsCutOff.test.ts does) → same re-ask/retry and same model_calls entries; (b) error mid-stream — the fake generator yields some chunks then throws → same job outcome, same model_calls entry (outcome "error", same detail) and same FR41 log line outcome (capture console.log job_model_call lines as jobsCutOff.test.ts does); (c) Ollama refusal — the generator throws before any chunk (as an Ollama HTTP error would) → same outcome. "Nothing partial is recorded as the reply" means: the job never acts on partial text (no questions/proposal/verdict taken from it; state/events are those of a failed call). Note: today a failed call's model_calls entry already carries whatever text arrived (ReplySink, M51g) — that is existing behaviour, keep it; the assertion is that both runs record the same entry.
   - AC4: after the chunked run, the saved record file (<jobsDir>/<id>.json read from disk) has the same model_calls and events (ignoring timestamps/durations/ids) as the one-chunk run, contains no key named like "live"/"in_flight"/"words", and the set of files under jobsDir and worktreesDir (relative paths, job ids normalised) is the same for both runs.
   - Also assert, during a chunked call (make one fake call pause on a promise mid-stream), that `liveWords(id)` (reach the JobsService the same way other tests do, or via whatever createServer exposes — if nothing exposes it, assert through the record only here and leave HTTP to T2; do not add a production export solely for tests unless an existing test seam pattern does so) shows in_flight true with the partial words, and after completion in_flight false with the whole words.
   Write test 2 first and run it against the unchanged engine: the AC1/AC2/AC4 comparisons must already pass (they are characterisation tests — save that run's output to .harness/evidence/M51zzzf/T1-characterisation-before.log). Then make the engine change and rerun everything.

Relevant Files:
- server/src/jobs/jobs.ts (replyChunks ~3511, chatLogged ~3541, chat ~3597, callModel ~3419, call sites listed above, get ~701, reviewCallRequest ~84, REVIEW_SAMPLING / REVIEW_NUM_PREDICT ~76)
- server/src/jobs/jobModel.ts (ReplySink ~91, replyRecord ~116, JOB_NUM_PREDICT ~52)
- server/src/ollama/client.ts (OllamaClient.chat ~281, stream fixed ~300 — read only)
- server/src/http/server.ts (createServer options — read only unless a test seam already exists)
- Existing tests to imitate (read only): server/src/http/jobsModelCallRequest.test.ts, jobsCutOff.test.ts, jobsReviewReask.test.ts, jobsModelReplies.test.ts, jobs*Replay*.test.ts

Files Allowed To Change:
- server/src/jobs/liveWords.ts (new)
- server/src/jobs/liveWords.test.ts (new)
- server/src/jobs/jobs.ts
- server/src/http/jobsStreamedReplies.test.ts (new)
- .harness/evidence/M51zzzf/ (logs)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file (any *.test.ts that exists at baseline e4fecb5). If an existing test fails because of your change, your change is wrong — fix the change; if you believe the existing test must change, stop and return BLOCKED naming the test and why (owner OK required).
- No change to shared/, mobile/, the HTTP routes (T2 does the route), or any request/caps/timeouts/failure handling.
- Never git stash, never commit, never run the whole server suite (it takes ~16 minutes); run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/liveWords.test.ts src/http/jobsStreamedReplies.test.ts src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsReviewReplay03.test.ts src/http/jobsLibraryStepPatternReplay05.test.ts src/http/jobsProposalReplayM51zzp.test.ts src/http/jobsSettledLabelsReplay02.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsStepParameterReplay01.test.ts src/http/jobsStepTrapReplay05.test.ts src/http/jobsModelCallRequest.test.ts src/http/jobsModelReplies.test.ts src/http/jobsCutOff.test.ts src/http/jobsReviewReask.test.ts src/http/jobsReviewModel.test.ts src/http/jobsJobModel.test.ts src/http/jobsRecord.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
