TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: a bulk route looping the T1 JobService.delete over dead jobs with a project filter; ordinary implementation, stopped jobs pass through the throw-away queue-release path.

Goal:
Through the server, "delete all dead jobs": POST /v1/jobs/delete-dead deletes every not-yet-deleted job in a dead state (stuck, stopped, thrown_away, not_agreed) — only that project's when a project is given — using T1's JobService.delete for each, and returns how many it deleted. With no dead jobs under the filter it deletes nothing and returns 0.

Context from T1 (already committed on this branch; read the code, do not trust this summary over it):
- JobService.delete(id, confirmReply?) in server/src/jobs/jobs.ts; route POST /v1/jobs/{id}/delete in server/src/http/jobRoutes.ts; Job.deleted_at in server/src/jobs/jobStore.ts; GET /v1/jobs excludes deleted jobs and accepts ?project=<name>; tests in server/src/http/jobsDelete.test.ts.

Relevant Requirements:
- FR96 (.harness/requirements.md 968-979): "The Jobs screen has 'Delete all dead jobs': after one confirmation it deletes every dead job shown under the current filter, and reports how many." (server half: the route; the phone button is a later milestone.)
- AC94 (requirements.md 1695-1701): "'delete all dead jobs' deletes only dead jobs (optionally only one project's) and returns the count."

Acceptance Criteria:
- M51zzzi-AC4 (prefix test names with it): Through HTTP, "delete all dead jobs" deletes only dead jobs (stuck, stopped, thrown_away, not_agreed), only that project's when one is given, and returns the count; with no dead jobs under the filter it deletes nothing and returns 0.
  Tests (new, in server/src/http/jobsDelete.test.ts, appended in a new describe block or alongside T1's setup):
  1. With jobs in several states across two projects (at least one of each dead state, plus not-started and running/ready_for_sign_off/approved/interrupted ones), POST /v1/jobs/delete-dead with no body / `{}` → 200 `{ deleted: <n>, ids: [...] }` where n equals the number of dead jobs; each of those records now has deleted_at; every non-dead job's file is byte-for-byte unchanged and still listed in GET /v1/jobs. Jobs already deleted are not counted again.
  2. With `{ "project": "<A>" }` only project A's dead jobs are deleted; project B's dead jobs are untouched (bytes unchanged, still listed).
  3. With no dead jobs under the filter (e.g. a project with only a queued job, or after everything dead was deleted) → 200 `{ deleted: 0, ids: [] }` and no file changes.
  4. A stuck or stopped job with a worktree and branch included in the bulk delete has them removed (as T1's single delete does).

Design (decided; follow it):
- server/src/jobs/jobs.ts: new `async deleteDead(project: string | null, confirmReply?: unknown): Promise<{ deleted: number; ids: string[] }>` on JobService next to delete(), doc comment FR96. It takes this.store.list(), keeps jobs without deleted_at whose state is one of the four dead states and (when project is non-null) whose project equals it, and calls this.delete(id, confirmReply) for each, sequentially (await each). Process stopped jobs last (they release the queue). Count and collect the ids actually deleted (a job whose delete returned null or threw JobError because it changed state meanwhile is skipped, not counted). A ReplyInProgressError propagates (jobs already deleted stay deleted — document that in the doc comment).
- server/src/http/jobRoutes.ts: `POST /v1/jobs/delete-dead`, placed in the routes array BEFORE any `/v1/jobs/{id}`-shaped POST route so the literal path wins (check matchPath in server/src/http/server.ts ~192-216; `/v1/jobs/{id}/delete` has a different segment count, but put it first anyway). Body optional JSON `{ project?: string, confirm_reply?: boolean }`, read tolerantly as the throw-away route does; a `project` that is present but not a string → 400 invalid_request. An unknown project name is not an error: it simply matches nothing (returns 0). Errors mapped as the throw-away route (ReplyInProgressError → confirmationRequired). No needsJobModel wrapper.
- shared/api.ts: add `export interface DeleteDeadJobsResponse { deleted: number; ids: string[] }` with a doc comment ("FR96: 200 answer of POST /v1/jobs/delete-dead").

Relevant Files:
- server/src/jobs/jobs.ts (delete() from T1, cancel ~1147, throwAway ~858)
- server/src/http/jobRoutes.ts
- server/src/http/server.ts (matchPath ~192-216) — read only
- shared/api.ts
- server/src/http/jobsDelete.test.ts (T1's tests and helpers; T1 tests must keep passing and must not be weakened)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobRoutes.ts
- shared/api.ts
- server/src/http/jobsDelete.test.ts (add tests; you may refactor T1's helpers in it but must not weaken or remove T1's assertions)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any other existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test, the assertion and why.
- No mobile change, no live action, no server restart, nothing under ~/.phone-models touched.
- The full server `bun test` suite takes ~16 minutes and must NOT be run. Run only the command below, in the foreground.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsDelete.test.ts src/http/jobsQueue.test.ts src/http/jobsThrowAway.test.ts && bun run typecheck && cd ../mobile && bun run typecheck

Return:
- Summary (route path, body, response shape)
- Files changed
- Tests run
- Test result
- Unresolved issues
