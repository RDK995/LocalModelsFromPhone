TASK M51zzq-T6 — a resumed locked-check rewrite still gives the writer the replaced step files (review cycle 1, IMPORTANT finding)

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — record one extra field in the send-back record and read it back in one function, plus one API-level stop/resume test in the existing fixture style. Clear test oracle.

Goal:
After a job is stopped (or interrupted) while its locked step definitions are being rewritten, and is then resumed, the resumed rewrite's step-definition writer request must contain the replaced step-definition files' ORIGINAL content — including when the send-back came from task 1 (no task commits discarded, the try 7 job 02/05 case) — and the work must then start over as it does without the restart.

The finding (read it yourself): .harness/reviews/M51zzq-cycle1.md, "## Findings", the first (IMPORTANT) finding.

Relevant Requirements:
- .harness/requirements.md FR67 "A locked check that keeps failing goes back" (grep -n 'keeps failing goes back' .harness/requirements.md) — the writer is given "the step-definition files being replaced".
- M51zzq-AC1 (.harness/milestones.md, M51zzq section): "... the step-definition writer's request names the scenario and carries its trimmed failure output (FR69), the worker's reason from its last finish and the step-definition files being replaced."
- M51zzq-AC3: "... planning and the task ladders start afresh ..."

Background (current code, server/src/jobs/jobs.ts):
- `sendBackLockedChecks` (around line 2052): reads `replaced` content from the worktree; records `{ at, task, scenario, reason, output, worker_reason, replaced_files, discarded_commits }` on `job.locked_check_send_backs`; `discarded` filters OUT the frozen-checks commit (`c.sha !== frozen.commit`); then sets `job.frozen_checks = null`, so the frozen commit sha is lost.
- `resumeRewrite` (around line 2113): rebuilds replaced content from `${last.discarded_commits[0].sha}^`. For a task-1 send-back `discarded_commits` is empty, so every file gets the placeholder "(its earlier content is not available after the restart)".
- `startJob` (around line 1230) routes a resumed job with unfrozen checks + a worktree + a send-back record to `resumeRewrite`. Resume is reached via the API (`POST /v1/jobs/:id/resume`, see server/src/http/jobsStop.test.ts and jobsRestart.test.ts for how existing tests stop and resume or restart a job).
- `LockedCheckSendBack` is in server/src/jobs/jobStore.ts line ~187.

What to do:
1. Production: record the frozen-checks commit sha on the send-back record (new optional field `frozen_commit?: string` on `LockedCheckSendBack`; optional so older records still load). In `resumeRewrite`, read each replaced file from `frozen_commit` when present (`fileAtCommit(worktree, frozen_commit, path)`); otherwise fall back to the existing discarded-commit logic, and keep the placeholder only if both fail. Keep the change minimal. If `frozen.commit` can legitimately be null at send-back time, handle it (fall back as now) and say so.
2. Test: new file server/src/http/jobsLockedCheckResume.test.ts, built on the fixture style of server/src/http/jobsLockedCheckSendBack.test.ts (scripted fake Ollama through the server API). Trigger a task-1 locked-check send-back (attempts 1 and 3 fail the scenario check on the same scenario), stop the job while the rewrite is under way (e.g. hold the step-definition writer's model reply until the stop has been posted), resume it, and assert:
   a. the resumed rewrite's step-definition writer request contains the replaced step file's original content (a distinctive line from the frozen step file), and does NOT contain "(its earlier content is not available after the restart)";
   b. the rewrite then completes and the work starts over (planning runs again after the resume; the job ends cleanly; no background work left).
   If a server restart (new server instance over the same job store, as jobsRestart.test.ts does) is as cheap as stop/resume to express, you may test that instead of or as well as stop/resume; say which.
3. Do not change any existing test.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/jobStore.ts
- server/src/http/jobsLockedCheckSendBack.test.ts (fixture to copy from; read only)
- server/src/http/jobsStop.test.ts, server/src/http/jobsRestart.test.ts (read only, for stop/resume/restart patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/jobsLockedCheckResume.test.ts (new)
- .harness/evidence/M51zzq-T6-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Never run the full server suite; never run anything in the background (no `&`, no run_in_background). No live Mac job, no server restart of the real server. No git stash. Commit nothing.
- Save the final output of the Tests command to .harness/evidence/M51zzq-T6-worker.log.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckResume.test.ts src/http/jobsLockedCheckSendBack.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
