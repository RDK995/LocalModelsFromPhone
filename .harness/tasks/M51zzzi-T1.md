TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: a new server route and JobService method that reuses the existing cancel() and throwAway() paths; ordinary implementation with a lifecycle edge (in-flight clarify call, FR6 queue release) covered by stated tests.

Goal:
Through the server, one job can be deleted: POST /v1/jobs/{id}/delete. Allowed for the not-started states (clarifying, waiting_for_you, queued) and the dead states (stuck, stopped, thrown_away, not_agreed); refused with 409 wrong_state and a plain reason for running, ready_for_sign_off, approved and interrupted (record left byte-for-byte unchanged). The record stays at ~/.phone-models/jobs/<id>.json and gains only a deletion mark `deleted_at` (ISO time). Deleted jobs leave GET /v1/jobs (with and without a new optional `?project=<name>` filter), and GET /v1/jobs/{id} says the job was deleted. Nothing is erased.

Relevant Requirements:
- FR96 (.harness/requirements.md 968-979) — server half only. Read it.
- FR65 (requirements.md from line 586): a cancelled not-started job never runs.
- FR72: throw-away removes the worktree and branch.
- FR73's chat-waits rule does not apply (delete calls no model). FR6's reply confirmation still applies where throwAway already applies it (releasing a stopped job that lets a queued job start during a chat reply).
- AC94 (requirements.md 1695-1701), server part.

Acceptance Criteria (these are milestone criteria M51zzzi-AC1..AC3; prefix test names with the id):
- M51zzzi-AC1: Through HTTP requests to a test server, delete succeeds (200, the job record as JSON, with `deleted_at` set) for a job in each of the seven allowed states (clarifying, waiting_for_you, queued, stuck, stopped, thrown_away, not_agreed) and is refused with 409 and a reason for each of running, ready_for_sign_off, approved and interrupted, leaving those records unchanged (compare the file bytes before/after).
- M51zzzi-AC2: Server tests show deleting a not-started job cancels it first so it never runs (a queued job is not picked up afterwards — e.g. queue mode start_at_once / run-queue, no job model call for it, state stays thrown_away), and deleting a stuck or stopped job that has a worktree or branch removes them first as throw-away does (worktree dir gone, branch gone in the project repo). Also: a clarifying job deleted while its questions model call is in flight stays deleted afterwards (deleted_at still present and state thrown_away after the call finishes) — mirror "M42-AC2: a clarifying job cancelled while its model call is in flight stays thrown away" in server/src/http/jobsQueue.test.ts ~line 286.
- M51zzzi-AC3: Server tests show the deleted job's record stays on disk with only a deletion mark (with its time) added and every other field unchanged — test this on a dead job with no worktree (e.g. thrown_away or not_agreed): parse the file before and after, the after object equals the before object plus `deleted_at` (a valid ISO time) and nothing else (not even updated_at or events). The job is absent from GET /v1/jobs and from GET /v1/jobs?project=<its project> (while a non-deleted job of the same project is still present in both); GET /v1/jobs/{id} returns 410 with `{ error: "job_deleted", ... }` and a message saying the job was deleted (use the existing `fail(code, message, status)` helper; include `deleted_at` as an extra field if `fail` supports extras, as it does for project_refused).

Design (decided; follow it):
- server/src/jobs/jobStore.ts: add optional `deleted_at?: string` to the Job interface with a doc comment ("FR96: when the job was deleted; absent unless deleted. The record is kept."). Do NOT change JobStore.list() or load() filtering — internals (scheduler, recovery at jobs.ts ~618) keep seeing every record.
- server/src/jobs/jobs.ts: new `async delete(id: string, confirmReply?: unknown): Promise<Job | null>` on JobService (place it near cancel(), ~line 1147), with a doc comment:
  - null when there is no such job. Already deleted → throw JobError("wrong_state", "The job was already deleted.") (or a dedicated code if JobError supports it; 409 either way).
  - running / ready_for_sign_off / approved / interrupted → JobError("wrong_state", `The job is ${state}; only a job that has not started or has ended can be deleted.`) without touching the record.
  - clarifying / waiting_for_you / queued → call this.cancel(id) first (FR65; it becomes thrown_away and never runs). If cancel refuses (a not-started job that somehow has a worktree), route it through throwAway(id, true, confirmReply) instead.
  - stopped → always via `await this.throwAway(id, true, confirmReply)` (it handles the FR73 idle wait, FR6 reply confirmation and queue release/kick). stuck with a worktree → via throwAway(id, true, confirmReply). stuck without a worktree and thrown_away / not_agreed → no other change.
  - Then reload the record from the store, set `deleted_at = now()` (the module's existing now()), and save it via the service's existing save path (this.save(job) if that is how other methods persist; if this.save also bumps updated_at or adds anything, write via this.store.save instead so only deleted_at is added). Nothing else is changed by the mark itself.
  - Make sure an in-flight clarify/questions model call finishing after the delete does not overwrite the record without deleted_at (read how M42's in-flight cancel stays thrown_away — the clarify path presumably reloads and checks state; confirm deleted_at survives; fix only if the test shows it does not).
  - ReplyInProgressError from throwAway propagates (route maps it as throw-away does).
- server/src/http/jobRoutes.ts:
  - New route `POST /v1/jobs/{id}/delete` beside cancel (~line 216) with a comment (FR96). Body optional JSON `{ confirm_reply?: boolean }` (read it tolerantly as the throw-away route does, ~314-337). Map errors exactly as the throw-away route: ReplyInProgressError → confirmationRequired(error); JobError → fail(code, reason, wrong_state ? 409 : 400); null → notFound(). No needsJobModel / configRefusal wrapper (no model call).
  - GET /v1/jobs (line 136): exclude jobs with `deleted_at`; accept optional `?project=<name>` (read from `new URL(req.url).searchParams`) that keeps only jobs whose `project` equals it. Without the parameter the answer is as today minus deleted jobs. Keep `queue_mode`.
  - GET /v1/jobs/{id} (~155-162): if the job has `deleted_at`, return 410 `job_deleted` "This job was deleted." (plus deleted_at). Leave GET /v1/jobs/{id}/live and all other routes as they are.
- shared/api.ts: add `deleted_at?: string` to JobView (doc comment FR96) and a doc line on JobsListResponse / near the routes noting `?project=` filter and that deleted jobs are excluded. Purely additive.

Relevant Files:
- server/src/jobs/jobs.ts (JobService ~484; get 710, list 722, throwAway 858-926, cancel 1143-1162)
- server/src/jobs/jobStore.ts (JobState 20-31, Job 224-282, JobStore 284+)
- server/src/jobs/jobQueue.ts (JobScheduler, queued() 65-68, kick 108-121) — read only
- server/src/http/jobRoutes.ts (routes 102+, list 136, get 155-162, cancel 216-220, throw-away 314-337, decide helper)
- shared/api.ts (JobView 299, JobsListResponse 335)
- server/src/http/jobsQueue.test.ts (cancel tests 249-300, test-server setup ~91-110) and server/src/http/jobsThrowAway.test.ts (setup ~54, worktree/branch removal test 138) — read only, copy their setup patterns for building jobs in each state (writing records directly into jobsDir with a JobStore is acceptable for states that are hard to reach, e.g. stuck/not_agreed/interrupted/approved/running — but then make sure no scheduler picks a hand-written "queued"/"running" record unexpectedly).

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/jobRoutes.ts
- shared/api.ts
- server/src/http/jobsDelete.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test, the assertion and why — editing existing tests needs the owner's OK.
- No mobile change, no live action, no server restart, nothing under ~/.phone-models touched (tests use temp dirs).
- The full server `bun test` suite takes ~16 minutes and must NOT be run. Run only the command below, in the foreground (never in the background, never with `&`).
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsDelete.test.ts src/http/jobsQueue.test.ts src/http/jobsThrowAway.test.ts && bun run typecheck && cd ../mobile && bun run typecheck

Return:
- Summary (include the exact route paths, status codes and response shapes you implemented)
- Files changed
- Tests run
- Test result
- Unresolved issues
