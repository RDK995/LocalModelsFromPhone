TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: two new API client methods plus a new pure-logic module (delete eligibility, confirm-then-request flows with FR6 re-ask, deleted-job load outcome) with behavioural tests; ordinary mobile logic behind settled server routes.

Goal:
Give the phone the logic for deleting jobs (FR96), with no screen change yet. Add two client methods for M51zzzi's server routes, and a new module `mobile/src/ui/jobDelete.ts` holding every decision the Job and Jobs screens will need, tested behaviourally with fake clients and a fake "ask" function standing in for the confirmation dialog. Also add a tiny `mobile/src/ui/confirmAlert.ts` that turns `Alert.alert` into the "ask" function (used by later tasks; not unit-tested because bun cannot load react-native).

Relevant Requirements:
- FR96 (.harness/requirements.md 968-979): not-started (clarifying, waiting_for_you, queued) and dead (stuck, stopped, thrown_away, not_agreed) jobs can be deleted; running, ready_for_sign_off, approved, interrupted cannot (refused with a reason). Job screen Delete with a confirmation, replacing Cancel for a not-started job. Deleted job no longer appears in any phone list or filter (FR90) and cannot be opened from the phone. Jobs screen "Delete all dead jobs": after one confirmation deletes every dead job shown under the current filter and reports how many.
- Edge cases (.harness/requirements.md ~1984-1992): a job deleted while its progress pop-up is open: the pop-up closes and the phone says the job is gone. "Delete all dead jobs" with none under the filter: says so, deletes nothing. A deleted job's id opened from an old link: the phone says it was deleted.
- M51zzzj-AC1: Mobile tests show the Job screen offers Delete with a confirmation for each of the seven deletable states and not for the other four, that it replaces Cancel on a not-started job, and that confirming sends one delete request while declining sends none.
- M51zzzj-AC2: Mobile tests show "Delete all dead jobs" on the Jobs screen asks one confirmation, sends one request carrying the current project filter (none on "All"), reports the returned count, and says there are none when the count is 0.
- M51zzzj-AC3: Mobile tests show deleted jobs disappear from the Jobs list and its project filter after a delete, that opening a deleted job's id shows that it was deleted, and that an open progress pop-up closes and says the job is gone when its job is deleted.

Server contract (already built in M51zzzi; read-only, do not change):
- `POST /v1/jobs/{id}/delete`, JSON body `{}` or `{ "confirm_reply": true }` -> 200 with the job (JobView, now carrying `deleted_at`); 409 `{error:"wrong_state", message:<reason>}` when refused (e.g. "This job has already started work, so it cannot be deleted now. ..."); 409 `{error:"confirmation_required", ...}` for the FR6 reply-being-written warning (retry with confirm_reply); 404 unknown job. (server/src/http/jobRoutes.ts 252-275)
- `POST /v1/jobs/delete-dead`, JSON body `{}` / `{ "project": "<name>" }`, optionally with `"confirm_reply": true` -> 200 `DeleteDeadJobsResponse {deleted:number, ids:string[]}` (shared/api.ts 349-352); FR6 `confirmation_required` as above. (jobRoutes.ts 228-250)
- `GET /v1/jobs/{id}` on a deleted job -> 410 `{error:"job_deleted", message:"This job was deleted.", deleted_at}` (jobRoutes.ts 165). The client's `assertJsonOk` (mobile/src/api/client.ts 434-448) already turns an error body into `ServerError(code, message)`.

Acceptance Criteria:
1. `mobile/src/api/client.ts` (next to `cancelJob`, ~line 542, same `jobCall` style, doc comments citing FR96):
   - `deleteJob(id: string, confirmReply?: boolean): Promise<JobView>` -> POST `/v1/jobs/${encodeURIComponent(id)}/delete`, action "delete job", body `{}` or `{ confirm_reply: true }`.
   - `deleteDeadJobs(project: string | null, confirmReply?: boolean): Promise<DeleteDeadJobsResponse>` -> POST `/v1/jobs/delete-dead`, action "delete dead jobs", body has `project` only when non-null and `confirm_reply: true` only when confirmReply; otherwise `{}`. Import `DeleteDeadJobsResponse` from `@shared/api`.
2. New `mobile/src/ui/jobDelete.ts` (pure, no react-native import), exporting at least:
   - `DELETABLE_STATES: readonly JobState[]` = the seven, and `canDelete(job: Pick<JobView, "state">): boolean`.
   - `DELETE_JOB_PROMPT` (plain words, e.g. "Delete this job? It will disappear from the phone. The Mac keeps its record.").
   - `JOB_DELETED_MESSAGE = "This job was deleted."` and `JOB_GONE_MESSAGE` (e.g. "This job was deleted, so it is gone.").
   - `type Ask = (prompt: string) => Promise<boolean>`.
   - `confirmDeleteJob(ask: Ask, client: Pick<APIClient, "deleteJob">, jobId: string): Promise<DeleteJobOutcome>` where `DeleteJobOutcome` is `{kind:"declined"} | {kind:"deleted"; job: JobView} | {kind:"failed"; message: string}`. Flow: `ask(DELETE_JOB_PROMPT)`; false -> declined, no request. True -> exactly one `deleteJob(jobId)`. If that throws a `ServerError` with code `confirmation_required`, call `ask(<describeError message>)` once more: false -> declined (no further request), true -> one `deleteJob(jobId, true)`. Any other error -> failed with `describeError(e)` (from `@/api/errorMessages`), e.g. the server's wrong_state reason.
   - `deleteDeadPrompt(filter: ProjectFilter): string` — "Delete all dead jobs?" style for All, naming the project when filtered (e.g. "Delete all dead jobs in <project>?"), plus that the Mac keeps the records. `ProjectFilter`/`ALL_PROJECTS` from `@/ui/jobsProjectFilter`.
   - `deleteDeadMessage(count: number): string` — 0 -> "There are no dead jobs to delete." (or equivalent plain sentence saying there are none), 1 -> "Deleted 1 dead job.", n -> "Deleted n dead jobs.".
   - `confirmDeleteDead(ask: Ask, client: Pick<APIClient, "deleteDeadJobs">, filter: ProjectFilter): Promise<DeleteDeadOutcome>` where `DeleteDeadOutcome` is `{kind:"declined"} | {kind:"done"; count: number; ids: string[]; message: string} | {kind:"failed"; message: string}`. Flow: `ask(deleteDeadPrompt(filter))` once; false -> declined, no request; true -> exactly one `deleteDeadJobs(filter)` (null on All, the project name otherwise); FR6 `confirmation_required` re-ask exactly as in confirmDeleteJob (retry `deleteDeadJobs(filter, true)`); done carries the returned `deleted` as count, `ids`, and `deleteDeadMessage(count)`.
   - `withoutJobs(jobs: JobView[], ids: string[]): JobView[]` — the list with those ids removed, order kept; also drops any job carrying `deleted_at`.
   - `type JobLoad = {kind:"job"; job: JobView} | {kind:"deleted"}` and `loadJob(client: Pick<APIClient, "getJob">, id: string): Promise<JobLoad>` — `getJob(id)`; a returned job with `deleted_at` -> deleted; a thrown `ServerError` with code `job_deleted` -> deleted; any other error is re-thrown unchanged (the screen's poller reports it as today).
   - `jobDeletedView(progressWasOpen: boolean): { progressOpen: false; message: string }` — always closes the pop-up; message is `JOB_GONE_MESSAGE` when the pop-up was open, else `JOB_DELETED_MESSAGE`.
3. New `mobile/src/ui/confirmAlert.ts`: `export function askWithAlert(confirmText: string): Ask`-style helper (or `askWithAlert(prompt, confirmText)` returning Promise<boolean>) built on `Alert.alert(prompt, undefined, [{text:"Cancel", style:"cancel", onPress: () => resolve(false)}, {text: confirmText, style:"destructive", onPress: () => resolve(true)}], { cancelable: true, onDismiss: () => resolve(false) })`. Keep it tiny; it must typecheck and lint.
4. New test `mobile/src/ui/jobDelete.test.ts` (bun test, style of mobile/src/ui/jobsScreen.test.ts: fake clients recording calls), each test name prefixed with its criterion id:
   - `M51zzzj-AC1:` canDelete is true for each of the seven states and false for running, ready_for_sign_off, approved, interrupted (all eleven listed explicitly).
   - `M51zzzj-AC1:` canDelete is true for every state canCancel (mobile/src/ui/jobsScreen.ts 326) is true for (queued, clarifying, waiting_for_you) — Delete covers what Cancel did.
   - `M51zzzj-AC1:` confirmDeleteJob with ask -> true sends exactly one deleteJob("j1") (no confirm) and returns deleted; ask -> false sends none and returns declined; ask was called with DELETE_JOB_PROMPT.
   - `M51zzzj-AC1:` a wrong_state ServerError comes back as failed with the server's reason text; a confirmation_required ServerError re-asks once and, on yes, sends exactly one more deleteJob("j1", true) (two requests total); on no, sends no second request.
   - `M51zzzj-AC2:` confirmDeleteDead asks exactly once; declined sends no request; on All sends one deleteDeadJobs(null); with filter "demo" sends one deleteDeadJobs("demo"); done reports count, ids and message "Deleted 2 dead jobs." for {deleted:2}; for {deleted:0, ids:[]} the message says there are none; deleteDeadPrompt names the project when filtered; FR6 re-ask as above.
   - `M51zzzj-AC3:` withoutJobs removes the returned ids (and any job with deleted_at) and then `filterJobsByProject(withoutJobs(...), "demo", projects)` (from @/ui/jobsProjectFilter) no longer contains them while other jobs stay in order.
   - `M51zzzj-AC3:` loadJob returns deleted for a 410-style `new ServerError("job_deleted", "This job was deleted.")` and for a returned job with deleted_at, returns the job otherwise, and re-throws any other error.
   - `M51zzzj-AC3:` jobDeletedView(true) -> progressOpen false + JOB_GONE_MESSAGE; jobDeletedView(false) -> progressOpen false + JOB_DELETED_MESSAGE.
5. New test `mobile/src/api/clientJobDelete.test.ts` (copy the fetch-stub `run(...)` helper style used in mobile/src/api/client.test.ts around 2950-2965 into the new file; do NOT edit client.test.ts), names prefixed `M51zzzj-AC1:` / `M51zzzj-AC2:` / `M51zzzj-AC3:`:
   - deleteJob POSTs to `/v1/jobs/j1/delete` with body `{}` and Bearer auth, returns the job; with confirmReply body `{confirm_reply:true}`.
   - deleteDeadJobs(null) POSTs `/v1/jobs/delete-dead` with body `{}`; deleteDeadJobs("demo") with `{project:"demo"}`; with confirmReply adds `confirm_reply:true`; returns `{deleted, ids}`.
   - a 409 `{error:"wrong_state", message:"..."}` rejects with ServerError code wrong_state; getJob on a 410 `{error:"job_deleted", message:"This job was deleted."}` rejects with ServerError code job_deleted.

Relevant Files:
- mobile/src/api/client.ts (jobCall 491-506, job methods 508-560, ServerError 243-252, assertJsonOk 434-448)
- mobile/src/api/client.test.ts (style only, read-only; run helper near 2950)
- mobile/src/ui/jobsScreen.ts (attempt/act/describeError patterns 40-60 and 345-360, canCancel 326) — read-only
- mobile/src/ui/jobsProjectFilter.ts — read-only
- mobile/src/api/errorMessages.ts — read-only
- shared/api.ts (JobState 166-177, JobView 299+, DeleteDeadJobsResponse 349-352) — read-only

Files Allowed To Change:
- mobile/src/api/client.ts
- mobile/src/ui/jobDelete.ts (new)
- mobile/src/ui/confirmAlert.ts (new)
- mobile/src/ui/jobDelete.test.ts (new)
- mobile/src/api/clientJobDelete.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test, the assertion and why.
- No server, shared, or screen (.tsx) change in this task.
- The repo-wide `bun run lint` has ~50 pre-existing errors in old test files; do not fix them. Lint only the files you touch (command below).
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobDelete.test.ts src/api/clientJobDelete.test.ts && bun run typecheck && bunx eslint --max-warnings 0 src/api/client.ts src/ui/jobDelete.ts src/ui/confirmAlert.ts src/ui/jobDelete.test.ts src/api/clientJobDelete.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
