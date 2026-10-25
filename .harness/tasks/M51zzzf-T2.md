TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: one read-only GET route over the settled JobService.liveWords interface from T1, one shared type, and an HTTP test written from assertions this packet states.

Goal:
Serve a job's live AI words over HTTP: a new read-only route `GET /v1/jobs/{id}/live` beside `GET /v1/jobs/{id}` in server/src/http/jobRoutes.ts, returning the view T1's `JobService.liveWords(id)` gives, or 404 for an unknown job. Add the response type to shared/api.ts. Prove it with an HTTP test against a test server whose fake model call pauses part-way through its chunks.

Relevant Requirements:
- FR94 (.harness/requirements.md ~956-963): the words the model is writing can be shown live as they arrive; between model calls the last call's words are kept and the phone says what the job is doing instead.
- M51zzzf-AC3: Through an HTTP request to the new live route on a test server, while a job's fake model call is part-way through its chunks the response holds exactly the words arrived so far and says a call is in flight (with which step it serves); after the call ends it still holds that call's words and says no call is in flight; an unknown job id is 404.

Settled interface (from T1, already in the code): `JobService.liveWords(id: string): { in_flight: boolean; step: string | null; words: string } | null` in server/src/jobs/jobs.ts (null = unknown job), backed by server/src/jobs/liveWords.ts (`LiveWordsView`). Do not change it.

Acceptance Criteria:
- shared/api.ts gains, next to the other job types (near `JobState`, ~line 166), with a one-line doc comment naming FR94:
  `export interface JobLiveWords { job_id: string; in_flight: boolean; step: string | null; words: string; }`
- server/src/http/jobRoutes.ts gains a route `{ method: "GET", path: "/v1/jobs/{id}/live", handler }` placed right after the `GET /v1/jobs/{id}` route; handler: `const view = service.liveWords(params.id); return view ? json({ job_id: params.id, ...view } satisfies JobLiveWords) : notFound();` (import the type the way that file imports other shared types, or omit `satisfies` if the file does not import shared types). It is behind the same bearer token as the other job routes (no special auth handling). Not wrapped in needsJobModel.
- New test server/src/http/jobsLiveRoute.test.ts in the style of server/src/http/jobsModelCallRequest.test.ts (createServer with a fake `ollama`, port 0, temp projects/jobs/worktrees dirs, setValidToken, createProject). Its fake `chat` yields, for the first call of a new job (the "questions" call), a reply split into chunks — e.g. chunk A `{"questions":[` , chunk B ` ]}` style JSON giving no questions (or a valid questions reply copied from jobsModelCallRequest.test.ts) — and between chunk 2 and the rest awaits a promise the test resolves. Assertions:
  1. While paused (poll `GET /v1/jobs/{id}/live` until `words` is non-empty, max ~2 s): status 200, body `{ job_id: <id>, in_flight: true, step: "questions", words: <chunk1 + chunk2 exactly> }`.
  2. Release the gate; poll until `in_flight` is false (max ~5 s): `words` equals the whole reply content exactly and `step` is "questions".
  3. `GET /v1/jobs/<unknown id>/live` → 404.
  4. Without the bearer token → 401 (same as other job routes).
  5. `GET /v1/jobs/{id}` (the record) still returns 200 and its JSON has no key `live`, `in_flight` or `words` at top level.
  If T1's step string for the first call differs from "questions", use the step that the job's model_calls entry for that call records, and say so in your return.

- Tighten two assertions in server/src/http/jobsStreamedReplies.test.ts (a new file from task T1 of this milestone, not a pre-existing test; only ADD assertions, change nothing else):
  (a) where the test asserts `typeof review.options.num_ctx` is a number (~line 247), also assert every recorded request's `options.num_ctx` equals the value the test server was configured with (or the server default `JOB_NUM_CTX` exported from server/src/jobs/jobModel.ts if the test does not configure one) — use whichever the run actually sends, determined by reading the code, not by copying the observed value;
  (b) in the test "M51zzzf-AC2: an error mid-stream and a refusal on the proposal and review calls end them the same way" (~line 327), add guards that the failure really happened in both runs: at least one `model_calls` entry with step "proposal" and outcome "error" in `one.job` and `many.job`, and at least one with step "scenario_review" and outcome "error" in `oneR.job` and `manyR.job` (read the code for the exact step names/outcome strings recorded; if they differ, use the recorded ones and say so).

Relevant Files:
- server/src/http/jobRoutes.ts (GET /v1/jobs/{id} ~155, GET /v1/jobs/{id}/sign-off ~162)
- shared/api.ts (~166 JobState and nearby Job types)
- server/src/jobs/jobs.ts liveWords method, server/src/jobs/liveWords.ts (read only)
- server/src/http/jobsModelCallRequest.test.ts (test pattern, read only)

Files Allowed To Change:
- server/src/http/jobRoutes.ts
- shared/api.ts
- server/src/http/jobsLiveRoute.test.ts (new)
- server/src/http/jobsStreamedReplies.test.ts (added assertions only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do not edit any existing test file, server/src/jobs/*, or mobile/. Never git stash, never commit, never run the whole server suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLiveRoute.test.ts src/http/jobsStreamedReplies.test.ts src/http/jobs.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
