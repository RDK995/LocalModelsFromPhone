## M51zzzk — Through the server, a ready-for-sign-off or approved job lists its changed files and serves each whole file with added and removed lines marked in place

Status: DONE

### Outcome

FR97, server half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "On a finished job you should have a button that shows the files changed and clicking on them shows you the full code in that file with new code highlighted". New read-only job routes (paths and shapes the task's, added to shared/api.ts) beside the sign-off view (server/src/jobs/signOff.ts:48, jobRoutes.ts:163): for a ready_for_sign_off job (from the worktree's branch) or an approved job (from its kept branch; the worktree is gone), the list of files the job changed with lines added and removed (FR72), and for one file the whole file as on the branch's final commit with added lines and removed lines marked at the place they were removed; a deleted file is served whole as removed; a file the Mac reads as not plain text, or longer than 5 000 lines, is refused with a reason in words; other states are refused. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Server (C4, C16): no mobile change, no live action, no restart. Signals: none (one route file plus a helper, 2-3 worker tasks, one outcome).

Owns: FR97. Traces to: FR97, FR72, AC95.

### Architecture

C4, C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzzk.md — RECORDED: 6 of 6 files attributed, C4, C16, 2 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zzzk-AC1**: Through HTTP requests to a test server with a real git fixture, a ready_for_sign_off job lists its changed files with lines added and removed, and serves a changed file whole as on the worktree's branch with each line marked added, removed (at the place it was removed) or unchanged.
- [x] **M51zzzk-AC2**: The same through HTTP for an approved job whose worktree is gone, read from its kept branch; a deleted file is served whole as removed; a file later removed by a send-back round is shown as on the branch's final commit.
- [x] **M51zzzk-AC3**: Server tests show a file that is not plain text and a file longer than 5 000 lines are refused with a reason in words, and that the routes refuse jobs in every other state.

### Baseline

a2b25e4a0808b8bb2f948480cdea0ed56ab67a77 on m51zzzk-changed-files-server

### Evidence

- M51zzzk-T1 (server/src/jobs/changedFiles.ts + JobService changedFiles/changedFile + GET /v1/jobs/{id}/files and GET /v1/jobs/{id}/file?path= + shared/api.ts JobChangedFile/JobChangedFilesResponse/JobFileLine/JobFileView; new server/src/http/jobsChangedFiles.test.ts): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier re-ran packet command exit 0 (7/0, server+mobile typecheck) - .harness/evidence/M51zzzk-T1-verifier.log; commit 306e3108. Refusals: 404 not_changed, 400 invalid_request (no path), 409 wrong_state (other state, deleted job, kept branch gone), 422 not_plain_text / too_long. JobError code union gained not_plain_text, too_long, not_changed.
- M51zzzk-T2 (new server/src/http/jobsChangedFilesApproved.test.ts, AC2; no production change): Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS; verifier re-ran packet command exit 0 (11/0, typecheck) - .harness/evidence/M51zzzk-T2-verifier.log; commit a5e39f27. Verifier notes: worktree-gone asserted in the first AC2 test only; the files-route branch-gone reason is checked non-empty only.
- Criteria map (for the reviewer to confirm): AC1 - jobsChangedFiles.test.ts "M51zzzk-AC1" tests; AC2 - jobsChangedFilesApproved.test.ts "M51zzzk-AC2" tests; AC3 - jobsChangedFiles.test.ts "M51zzzk-AC3" tests.
- No existing test edited.

### Validation

Reviewer to run once (focused subset; full suites at M51zzzl per AC96):
`cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsSignOffView.test.ts src/http/jobsSignOffApprove.test.ts src/http/jobsSignOff.test.ts && bun run typecheck && cd ../mobile && bun run typecheck`

### Review

Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_TIER_MID: T1 sonnet, T2 haiku); diff a2b25e4a..a88d1080; per-criterion AC1/AC2/AC3 PASS; findings 0/0/0; reviewer validation 19/0, server + mobile typecheck clean.

### Review Cycles

0

### Follow-ups

- Archiving: milestones.md is still ~2240 lines after archiving M51zzzi; the rest is settled-milestone stubs (heading, Status, Outcome, Detail) plus the active, most recently settled (M51zzzj), TODO and BLOCKED milestones, which may not be archived. The stubs are what the template leaves in place.

- Planned 2026-10-25 (after requirements commit 2428c7f). Size/shape: 3 criteria (run it); shape OK (HTTP requests to a test server). Operational signals: none.
- Ordering: Inserted after M51zzze and before M52 on 2026-10-25 by the owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f: the M52 redo #3 passed steps 0-6 and job 763cdd49 reached sign-off; the owner asked for five changes and chose to build them before one more phone run. Precedent M51zzza-M51zzzc and M51zzze (inserted before M52 after earlier 2026-10-25 sessions). Batch order M51zzzf (FR94 server) -> M51zzzg (FR93 pop-up + FR94 phone window) -> M51zzzh (FR95) -> M51zzzi (FR96 server) -> M51zzzj (FR96 phone) -> M51zzzk (FR97 server) -> M51zzzl (FR97 phone + AC96 end of batch) -> M52, ordered by integration risk: the job engine first.
