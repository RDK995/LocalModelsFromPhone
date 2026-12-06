TASK M51zzk-T3

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one-condition widening of throwAway's state guard in one function, for a job that has no worktree (nothing to delete), with an existing failing test as the oracle.

Goal:
A job stuck on FR87's setup limit before it has a worktree can be thrown away like any stuck job. Today `JobService.throwAway` (server/src/jobs/jobs.ts ~:735-745) rejects a stuck job with no worktree with 409 `wrong_state`, unless it is holding (interrupted/stopped) or has a `start_refused` event (FR77). Add a third allowed case: a stuck job stopped by the setup limit (FR87).

Relevant Requirements:
- .harness/requirements.md FR87 (lines 802-811): "...any branch and worktree are kept, and the owner can throw it away from there as from any *stuck* job, whether or not a worktree exists yet."

Acceptance Criteria (verbatim):
- M51zzk-AC2: A job stuck on the setup limit keeps its branch and worktree and can be thrown away like any *stuck* job, both when a worktree exists and when it does not yet.

Current state of the tree:
- Task T1 (committed, 3bdb885) implemented the setup limit. A setup-limit stuck job has `job.stuck = { reason: "Setup took longer than N minutes", failing_check: null, output: "Setup took longer than N minutes, during <stage>.", steps_tried: [] }` set via markStuck (see `setupLimitPassed` in jobs.ts).
- Task T2 (uncommitted, in the working tree) added tests to server/src/http/jobsSetupLimit.test.ts. One of them fails and is your red test: "M51zzk-AC2: a job stuck on the setup limit before approval has no worktree yet and can be thrown away; no model call follows" (fails at ~:324: POST /v1/jobs/{id}/throw-away without confirm returns 409, test expects 400 confirmation_required). Do not change that test or any other test.

Decision already taken:
- Identify a setup-limit stuck job robustly, not by guessing: preferably by a marker T1 already sets (read `setupLimitPassed`); if there is none better than the reason text, use `job.state === "stuck" && job.stuck?.reason.startsWith("Setup took longer than ")` via a small named helper or const (e.g. `SETUP_LIMIT_REASON_PREFIX`) shared with where T1 builds the reason, so the two cannot drift. Then, in throwAway's guard, allow it alongside `refused` (with a comment citing FR87). Do not allow other stuck-without-worktree jobs (keep the change narrow). The rest of throwAway (confirmation, branch/worktree deletion only when a worktree exists, the "it had no worktree or branch yet" event) is unchanged.
- Update throwAway's doc comment to mention FR87.

Relevant Files:
- server/src/jobs/jobs.ts (throwAway ~:735; setupLimitPassed and the reason text from T1)
- server/src/http/jobsSetupLimit.test.ts (the red test; read only)
- server/src/http/jobsThrowAway.test.ts (regression)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- .harness/evidence/M51zzk/T3-red.log (new: the failing run before your change)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. Do not edit or weaken any test.
- Red first: run the Tests command before changing code and save its output to .harness/evidence/M51zzk/T3-red.log.
- Fake clock / fake Ollama tests only; nothing live. Focused tests only, foreground. NEVER run the full server suite (`bun test` with no file list); never background anything.
- Do not commit; do not git stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSetupLimit.test.ts src/http/jobsThrowAway.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
