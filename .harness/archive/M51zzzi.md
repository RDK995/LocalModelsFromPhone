## M51zzzi — Through the server, a not-started or dead job can be deleted: it leaves every list, keeps its record with a deletion mark, and "delete all dead jobs" returns how many

Status: DONE

### Outcome

FR96, server half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "I need an option to delete pending jobs". New job routes beside cancel and throw-away in server/src/http/jobRoutes.ts (paths and shapes the task's, added to shared/api.ts): delete one job, and delete all dead jobs optionally for one project. Delete is allowed for clarifying, waiting_for_you, queued (not started) and stuck, stopped, thrown_away, not_agreed (dead), and refused with a reason (409) for running, ready_for_sign_off, approved and interrupted. Deleting a not-started job cancels it first (FR65: it never runs); deleting a stuck or stopped job that still has a worktree or branch first removes them as throw-away does (FR72). The record stays where it is (~/.phone-models/jobs/<id>.json) unchanged apart from a deletion mark with its time; deleted jobs no longer appear in GET /v1/jobs under any filter, and GET /v1/jobs/{id} says the job was deleted. Nothing is erased. FR73's chat-waits rule does not apply. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Server (C4, C16): no mobile change, no live action, no restart. Signals: CONCURRENCY_LIFECYCLE (cancelling a queued job and removing a worktree before marking; reuses the existing cancel and throw-away paths) - one signal; seam check: the phone buttons are split out to M51zzzj.

Owns: FR96. Traces to: FR96, FR65, FR72, FR73, AC94.

### Architecture

C4, C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzzi.md — RECORDED: 5 of 8 files attributed (3 unattributed are the owner's untracked reports/research_notes), C4, C16, NEW-shared-api-types, 2 edges; claim mismatches 1 (shared/api.ts observed but not in claimed C4, C16)

### Acceptance Criteria

- [x] **M51zzzi-AC1**: Through HTTP requests to a test server, delete succeeds for a job in each of the seven allowed states (clarifying, waiting_for_you, queued, stuck, stopped, thrown_away, not_agreed) and is refused with 409 and a reason for each of running, ready_for_sign_off, approved and interrupted, leaving those records unchanged.
- [x] **M51zzzi-AC2**: Server tests show deleting a not-started job cancels it first so it never runs (a queued job is not picked up afterwards), and deleting a stuck or stopped job that has a worktree or branch removes them first as throw-away does.
- [x] **M51zzzi-AC3**: Server tests show the deleted job's record stays on disk with only a deletion mark (with its time) added and every other field unchanged; the job is absent from GET /v1/jobs with and without a project filter; GET /v1/jobs/{id} says it was deleted.
- [x] **M51zzzi-AC4**: Through HTTP, "delete all dead jobs" deletes only dead jobs (stuck, stopped, thrown_away, not_agreed), only that project's when one is given, and returns the count; with no dead jobs under the filter it deletes nothing and returns 0.

### Baseline

b3d49a9f6d7122a2a09bf873808cebb5c19ed375 on m51zzzi-delete-jobs-server

### Evidence

- T1 (POST /v1/jobs/{id}/delete via JobService.delete: not-started -> cancel() first, stopped / stuck-with-worktree -> throwAway(id, true, confirm_reply) first, then only `deleted_at` added; GET /v1/jobs excludes deleted, new optional ?project=; GET /v1/jobs/{id} on a deleted job -> 410 job_deleted; shared/api.ts JobView.deleted_at; new server/src/http/jobsDelete.test.ts) - Mid (ORDINARY_IMPLEMENTATION) attempt 3 PASS, verifier PASS (16/0, tsc clean), commit ff0269a4.
- T2 (POST /v1/jobs/delete-dead {project?, confirm_reply?} -> {deleted, ids}, stopped jobs last; shared DeleteDeadJobsResponse) - Mid (ORDINARY_IMPLEMENTATION) attempt 3 PASS, verifier PASS (20/0, tsc clean), commit edc20557.
- T3 (delete refuses a waiting_for_you/queued job that has a worktree - already started - with 409 and a plain reason, before any change) - Cheap (BOUNDED_LOW_RISK) attempt 1 PASS, verifier PASS (12/0, tsc clean), commit 018c2f95.
- M51zzzi-AC1: jobsDelete.test.ts 'M51zzzi-AC1: delete succeeds in each of the seven allowed states and is refused, record unchanged, in the four others', 'M51zzzi-AC1: a job paused waiting for a package with a worktree is refused with 409, record bytes unchanged, still listed', 'M51zzzi-AC1: a queued job with a worktree is refused with 409, record bytes unchanged, still listed'.
- M51zzzi-AC2: jobsDelete.test.ts 'M51zzzi-AC2: a deleted queued job never runs', 'M51zzzi-AC2: deleting a stopped or stuck job with a worktree removes the worktree and branch first', 'M51zzzi-AC2: a clarifying job deleted while its model call is in flight stays deleted'.
- M51zzzi-AC3: jobsDelete.test.ts 'M51zzzi-AC3: the record stays on disk with only deleted_at added; the job leaves the lists and its GET says 410'.
- M51zzzi-AC4: jobsDelete.test.ts 'M51zzzi-AC4: with no project, every dead job (and only those) is deleted and counted; the rest are byte-for-byte unchanged and still listed', 'M51zzzi-AC4: with a project, only that project's dead jobs are deleted; another project's are untouched', 'M51zzzi-AC4: with no dead job under the filter nothing is deleted and 0 comes back', 'M51zzzi-AC4: a stuck or stopped job with a worktree and branch in the bulk delete has them removed'.

### Validation

- Focused server: `cd server && bun test src/http/jobsDelete.test.ts src/http/jobsQueue.test.ts src/http/jobsThrowAway.test.ts && bun run typecheck && cd ../mobile && bun run typecheck`
- No existing test edited: `git diff --name-only --diff-filter=M b3d49a9f6d7122a2a09bf873808cebb5c19ed375 HEAD -- '*.test.ts'` (expect empty); server only: `git diff --name-only b3d49a9f6d7122a2a09bf873808cebb5c19ed375 HEAD -- mobile` (expect empty)
- Full server and mobile suites: not per milestone (owner rule 2026-10-18); once at batch end, M51zzzl (AC96).

### Review

- Cycle 1: PASS (Mid tier, sonnet reviewer — highest task tier Mid: T1, T2 sonnet, T3 haiku; diff b3d49a9f..e8b87c38; per-criterion AC1-AC4 PASS; findings 0/0/1; validation re-run: jobsDelete + jobsQueue + jobsThrowAway 22/0, server and mobile tsc --noEmit clean; no existing test edited; log .harness/evidence/M51zzzi-review.log).

### Review Cycles

0

### Follow-ups

- Review cycle 1 OPTIONAL: a deleted stuck job can still be acted on by id (e.g. resume) because only GET /v1/jobs/{id} answers 410; other job action routes have no deleted_at guard. Low risk (job hidden from every list); could refuse deleted jobs in a later milestone.
- Planned 2026-10-25 (after requirements commit 2428c7f). Size/shape: 4 criteria (run it); shape OK (HTTP requests to a test server). Operational signals: CONCURRENCY_LIFECYCLE only; seam check done: phone side split to M51zzzj. Not split further.
- Ordering: Inserted after M51zzze and before M52 on 2026-10-25 by the owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f: the M52 redo #3 passed steps 0-6 and job 763cdd49 reached sign-off; the owner asked for five changes and chose to build them before one more phone run. Precedent M51zzza-M51zzzc and M51zzze (inserted before M52 after earlier 2026-10-25 sessions). Batch order M51zzzf (FR94 server) -> M51zzzg (FR93 pop-up + FR94 phone window) -> M51zzzh (FR95) -> M51zzzi (FR96 server) -> M51zzzj (FR96 phone) -> M51zzzk (FR97 server) -> M51zzzl (FR97 phone + AC96 end of batch) -> M52, ordered by integration risk: the job engine first.
- Complexity signals: CONCURRENCY_LIFECYCLE.
- Interpretation (T3, not an owner decision): FR96 lists waiting_for_you and queued as 'not started'; a job in those states that already has a worktree (paused mid-run for a package / library-step / task-question answer, or queued for a send-back round) has started work, so delete refuses it with 409 'This job has already started work, so it cannot be deleted now...'. Deleting it would need aborting a paused run loop (packageWaiters etc.). If the owner wants those deletable, that is a new requirement.
- Additive server API not named in FR96: GET /v1/jobs?project=<name> filter (used by M51zzzi-AC3's 'with a project filter'); GET /v1/jobs/{id} on a deleted job answers 410 job_deleted. Phone (M51zzzj) may use either.
- A setup-limited stuck job (FR87) with no worktree is only marked (no throw-away needed); not covered by a dedicated test.
- Test fixture in jobsDelete.test.ts: AC4 worktree test asserts deleted >= 2 (other tests leave dead 'demo' jobs) but checks the specific ids; AC4 zero-case checks the queued file's bytes only.

