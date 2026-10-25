TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: replace one branch of JobService.delete with a plain refusal and add tests with hand-written records; stated input and output, one function.

Goal:
A job in waiting_for_you or queued that HAS a worktree has already started work (it is paused mid-run waiting for a package / library-step / task-question answer, or queued for a send-back round). It is neither "not started" nor "dead" in FR96's terms, so delete refuses it with 409 wrong_state and a plain reason, leaving the record byte-for-byte unchanged. Today (T1, commit ff0269a4) that branch calls `throwAway(id, true, confirmReply)`, which refuses with the confusing message "The job is queued; it cannot be thrown away." — and for a mid-run wait it must not tear the worktree from under a paused run loop.

Relevant Requirements:
- FR96 (.harness/requirements.md 968-979): "A job that has not started (*clarifying*, *waiting for you*, *queued*) or is dead (*stuck*, *stopped*, *thrown away*, *not agreed*) can be deleted". A started job paused for the owner is neither.
- Milestone criterion M51zzzi-AC1 (already covered for not-started jobs without a worktree by the T1 tests; those must keep passing unchanged).

Acceptance Criteria:
- In server/src/jobs/jobs.ts `delete()` (~line 1171), replace
  `if (first.worktree) await this.throwAway(id, true, confirmReply); else this.cancel(id);`
  so that when `first.worktree` is set (state clarifying, waiting_for_you or queued) it throws
  `new JobError("wrong_state", "This job has already started work, so it cannot be deleted now. Answer what it is waiting for, or stop or throw it away once it ends.")`
  before anything changes; otherwise `this.cancel(id)` as now. Update delete()'s doc comment to say a not-started job means one without a worktree, and that a started job paused waiting for the owner (or queued for a send-back round) is refused.
- New tests appended to server/src/http/jobsDelete.test.ts, names prefixed `M51zzzi-AC1:`:
  1. A hand-written `waiting_for_you` record with `waiting_for: "package"` and a non-null `worktree` (path/branch/base_commit strings; no real git needed): POST /v1/jobs/{id}/delete → 409, body `error` is "wrong_state", message contains "already started"; the record file's bytes are identical before and after; the job is still listed in GET /v1/jobs.
  2. Same for a hand-written `queued` record with a non-null worktree (use run_on_my_word queue mode, or whatever T1's tests use so the scheduler does not start it; if a hand-written queued record risks being started by the scheduler, set it up the way T1's tests set up hand-written records and say what you did).
- Reuse T1's helpers in that file for writing records (they add defaults like `locked_check_send_backs`).

Relevant Files:
- server/src/jobs/jobs.ts (delete() ~1163-1190)
- server/src/http/jobsDelete.test.ts (T1 and T2 tests and helpers)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsDelete.test.ts (append tests only; do not change or remove existing assertions)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any other test file. If an existing test fails, stop and return FAIL naming it.
- The full server `bun test` suite takes ~16 minutes and must NOT be run. Run only the command below, in the foreground.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsDelete.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
