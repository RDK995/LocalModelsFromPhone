TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: tests written from assertions this packet states, against routes T1 already built and verified; a small fix in changedFiles.ts/jobs.ts only if a stated assertion fails.

Goal:
Prove through HTTP that the FR97 changed-files routes (built in M51zzzk-T1: GET /v1/jobs/{id}/files and GET /v1/jobs/{id}/file?path=...) work for an approved job whose worktree is gone (read from its kept branch), serve a deleted file whole as removed, and show a file added and then removed by a send-back round as on the branch's final commit.

Relevant Requirements:
- FR97 (.harness/requirements.md 980-987): "For an *approved* job the file is read from its kept branch (the worktree is gone)." "A deleted file is shown whole in red."
- AC95 (requirements.md 1702-1707), server part.

Acceptance Criteria (prefix test names with the id):
- M51zzzk-AC2: The same through HTTP for an approved job whose worktree is gone, read from its kept branch; a deleted file is served whole as removed; a file later removed by a send-back round is shown as on the branch's final commit.

What to test (new file server/src/http/jobsChangedFilesApproved.test.ts; copy the setup and fixture helpers from server/src/http/jobsChangedFiles.test.ts written in T1 — do not import from it, and do not edit it):
1. Approved job, worktree gone: a real git fixture repo registered as a project; a job branch made with a real worktree, with commits that (a) modify a file (lines added and removed in the middle), (b) delete a file, (c) add file X in one commit and delete X in a later commit (the "send-back round"; record it as a send_back decision with base_commit at the intermediate head if the record shape makes that natural). Fill sign_off with the real captureSignOff() at the final head, then make the job approved with its worktree removed (preferably through the real route POST /v1/jobs/{id}/sign-off/approve or whatever the approve-at-sign-off route is in server/src/http/jobRoutes.ts — read it — otherwise remove the worktree with `git worktree remove` and write state "approved"). Assert the worktree directory no longer exists before calling the routes.
2. GET /v1/jobs/{id}/files → 200; lists the modified and the deleted file with correct added/removed counts and status ("modified", "deleted"); X is NOT listed (it does not exist at the final commit and did not exist at base).
3. GET /v1/jobs/{id}/file?path=<modified> → 200 with the exact expected {kind,text} sequence (removed lines at the place they were removed) as on the kept branch's final commit.
4. GET /v1/jobs/{id}/file?path=<deleted> → 200, status "deleted", every line kind "removed", texts equal the file's base content lines.
5. GET /v1/jobs/{id}/file?path=X → refused with the not-changed refusal (404 per T1) — it is not shown because the final commit does not have it.
6. If the kept branch is deleted from the project repo (git branch -D), both routes refuse with 409 and a reason in words.

Relevant Files:
- server/src/http/jobsChangedFiles.test.ts (read only; setup to copy)
- server/src/jobs/changedFiles.ts, server/src/jobs/jobs.ts (changedFiles/changedFile, approveSignOff ~829)
- server/src/http/jobRoutes.ts (routes; read only unless a stated assertion fails)
- server/src/jobs/signOff.ts (read only; captureSignOff)

Files Allowed To Change:
- server/src/http/jobsChangedFilesApproved.test.ts (new)
- server/src/jobs/changedFiles.ts (only if a stated assertion fails because of it; explain in Summary)
- server/src/jobs/jobs.ts (same condition)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file (including jobsChangedFiles.test.ts). If an existing test fails or seems to need a change, stop and return FAIL naming it.
- No mobile change, no live action, no server restart, nothing under ~/.phone-models touched (tests use temp dirs).
- The full server `bun test` suite takes ~16 minutes and must NOT be run. Run only the command below, in the foreground (never in the background, never with `&`).
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsChangedFilesApproved.test.ts src/http/jobsChangedFiles.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
