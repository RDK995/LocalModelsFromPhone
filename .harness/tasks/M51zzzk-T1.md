TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: two new read-only job routes, a git-reading helper and a JobService method; ordinary implementation with a real-git test oracle.

Goal:
Through the server, a ready_for_sign_off or approved job lists the files it changed (lines added and removed), and serves one changed file whole, as on the job branch's final commit, with every line marked added, removed (at the place it was removed) or unchanged. Non-text files and files longer than 5 000 lines are refused with a reason in words; jobs in every other state are refused.

Relevant Requirements:
- FR97 (.harness/requirements.md 980-987) — server half only. Read it.
- FR72 (requirements.md 744-752): changed files with lines added and removed.
- AC95 (requirements.md 1702-1707), server part.

Acceptance Criteria (milestone criteria; prefix test names with the id). This task covers AC1 and AC3; AC2 (approved job, deleted file, send-back) is a later task but your design must already support it as described below:
- M51zzzk-AC1: Through HTTP requests to a test server with a real git fixture, a ready_for_sign_off job lists its changed files with lines added and removed, and serves a changed file whole as on the worktree's branch with each line marked added, removed (at the place it was removed) or unchanged.
- M51zzzk-AC3: Server tests show a file that is not plain text and a file longer than 5 000 lines are refused with a reason in words, and that the routes refuse jobs in every other state.

Design (decided; follow it):
- New module server/src/jobs/changedFiles.ts (component C16) with a file-top doc comment (FR97). Read-only git only (no writes, no checkout). It may copy the small `git()` helper pattern from server/src/jobs/signOff.ts (do not edit signOff.ts).
  - `listChangedFiles(cwd, base, head)` → `Array<{ path, added, removed, status: "added" | "modified" | "deleted", text: boolean }>` from `git diff --numstat --no-renames -z base head` plus `git diff --name-status --no-renames -z base head` (numstat "-\t-" means binary → text false, added/removed 0).
  - `wholeFile(cwd, base, head, path)` → `{ path, status, lines: Array<{ kind: "added" | "removed" | "unchanged"; text: string }> }` or a refusal `{ refused: "not_plain_text" | "too_long" | "not_changed", reason: string }`:
    - only a path in listChangedFiles is served; others → not_changed ("This file was not changed by the job.").
    - not plain text → not_plain_text: numstat binary, or the content (at head; at base for a deleted file) contains a NUL byte or is not valid UTF-8. Reason in words, e.g. "This file is not plain text, so it cannot be shown."
    - too long → too_long when the file has more than 5 000 lines (count at head; at base for a deleted file). Reason e.g. "This file is longer than 5 000 lines, so it is not shown."
    - otherwise build lines from `git diff --no-renames --unified=<large, e.g. 1000000> base head -- path`: skip header lines (diff/index/---/+++/@@ and "\ No newline at end of file"), ' ' → unchanged, '+' → added, '-' → removed. An added file comes out all added, a deleted file all removed. Strip the one-character prefix; keep the rest exactly.
- JobService (server/src/jobs/jobs.ts), near signOff() (~777): `changedFiles(id)` and `changedFile(id, path)`, each with a doc comment (FR97):
  - null when no such job; a deleted job (deleted_at) → JobError wrong_state "This job was deleted.".
  - state must be ready_for_sign_off or approved and job.sign_off must be set; otherwise JobError("wrong_state", `The job is ${state}; its changed files can be seen only when it is ready for sign-off or approved.`).
  - base = job.sign_off.base_commit. ready_for_sign_off: cwd = job.worktree.path, head = job.sign_off.head_commit. approved: the worktree is gone — cwd = the project folder (this.resolveProject(job.project)?.folder), head = the kept branch `refs/heads/${job.sign_off.branch}` resolved with `git rev-parse --verify`; if the project or the branch is missing → JobError("wrong_state", "The job's branch is no longer there, so its files cannot be shown.") (or a dedicated code; 409 either way).
  - changedFiles returns `{ job_id, state, branch, base_commit, head_commit, files }`; changedFile returns `{ job_id, path, status, lines }` or throws a JobError with code not_plain_text / too_long / not_changed and the reason (use whatever JobError allows; extend its code union in place if it is a union).
- Routes in server/src/http/jobRoutes.ts beside GET /v1/jobs/{id}/sign-off (~180), with an FR97 comment, no needsJobModel wrapper (no model call):
  - GET /v1/jobs/{id}/files → 200 the list; null → notFound().
  - GET /v1/jobs/{id}/file?path=<url-encoded path> → 200 the file view; missing path param → fail("invalid_request", ..., 400); wrong_state → 409; not_changed → 404; not_plain_text and too_long → 422; each with the reason in words via the existing fail(code, reason, status) helper.
- shared/api.ts: add exported interfaces `JobChangedFile`, `JobChangedFilesResponse`, `JobFileLine`, `JobFileView` matching the shapes above, with doc comments naming the routes (FR97). Purely additive.

Testing approach:
- New file server/src/http/jobsChangedFiles.test.ts using a real git repo fixture in a temp dir and a test server (createServer with temp configFile/jobsDir/worktreesDir; see server/src/http/jobsSignOffApprove.test.ts lines 1-80 and server/src/http/jobsDelete.test.ts for setup and for how they register a project and put jobs into states). Writing a job record directly into jobsDir with JobStore (state ready_for_sign_off, worktree pointing at a real `git worktree add` of the fixture repo on a job branch, sign_off filled by the real `captureSignOff()` from signOff.ts) is acceptable and preferred over driving a fake model; make sure no scheduler picks it up.
- AC1: fixture where the job modifies a file (lines added, lines removed in the middle, unchanged lines kept) and adds a new file: list shows both with correct added/removed/status; the modified file's view equals the expected exact sequence of {kind,text} with the removed lines at the place they were removed.
- AC3: a binary file (e.g. bytes with NUL) and a 5 001-line text file changed by the job → 422 with code not_plain_text / too_long and a non-empty reason in words; a 5 000-line file is served. Both routes return 409 wrong_state for a job in each other state: clarifying, waiting_for_you, queued, running, stuck, stopped, interrupted, not_agreed, thrown_away. Also 404 for an unknown job id.

Relevant Files:
- server/src/jobs/signOff.ts (read only; captureSignOff, git helper)
- server/src/jobs/jobs.ts (signOff 777, approveSignOff 829, resolveProject 554, JobError)
- server/src/jobs/jobStore.ts (Job.sign_off 254-260, JobState)
- server/src/jobs/worktree.ts (read only; how job worktrees/branches are made)
- server/src/http/jobRoutes.ts (sign-off route 180, fail/notFound helpers)
- shared/api.ts (JobLiveWords 180 as a style example)
- server/src/http/jobsSignOffApprove.test.ts, server/src/http/jobsDelete.test.ts (read only, setup patterns)

Files Allowed To Change:
- server/src/jobs/changedFiles.ts (new)
- server/src/jobs/jobs.ts
- server/src/http/jobRoutes.ts
- shared/api.ts
- server/src/http/jobsChangedFiles.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test, the assertion and why.
- No mobile change, no live action, no server restart, nothing under ~/.phone-models touched (tests use temp dirs).
- The full server `bun test` suite takes ~16 minutes and must NOT be run. Run only the command below, in the foreground (never in the background, never with `&`).
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsChangedFiles.test.ts src/http/jobsSignOffView.test.ts && bun run typecheck && cd ../mobile && bun run typecheck

Return:
- Summary (exact route paths, status codes, error codes and response shapes implemented)
- Files changed
- Tests run
- Test result
- Unresolved issues
