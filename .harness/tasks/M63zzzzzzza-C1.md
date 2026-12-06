TASK  M63zzzzzzza-C1  (review cycle 1 correction; tier: Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION — a bounded guard on an existing action check plus a one-condition change in the feature stop route, both with a clear HTTP test oracle; no new concurrency)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzza-rules.txt first; every line applies.

Findings to correct: F1 (IMPORTANT) and F2 (OPTIONAL) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzzza-cycle1.md ("## Findings"). Read both findings there; they give file:line evidence and a suggested correction.

Context: this milestone made a feature job start in state `getting_ready`; a feature stop or pause while getting ready now ends that job `stopped` (owner decision: "stopped, but never blocks"). server/src/jobs/jobQueue.ts has a private `neverStarted(j)` (stage null, worktree null, only created/stopped events) so such a job does not hold the queue. Two gaps remain:
  F1: server/src/jobs/jobActions.ts `jobActionRefusal(job, "resume")` allows every `stopped` job, so GET /v1/jobs/{id} serves `actions.resume: true` and POST /v1/jobs/{id}/resume would start a job that was never clarified or approved, outside its stopped/paused feature.
  F2: server/src/http/featureRoutes.ts stop route `const unfinished = feature.state === "stopped" && job?.state === "stopped";` makes a repeat stop on such a feature throw that job away and answer 200, where it should answer 409 "nothing left to stop" as before.

Goal:
A `stopped` job that never started (stopped while getting ready) cannot be resumed, and a repeat feature stop leaves it alone and answers 409.

Relevant Requirements:
FR263 (4),(7) — .harness/requirements.md lines 5817-5824; AC262 line 7863. Milestone criteria M63zzzzzzza-AC3 and AC5 in .harness/milestones.md (section "## M63zzzzzzza").

Acceptance Criteria:
- F1: share ONE "never started" check — export `neverStarted` from server/src/jobs/jobQueue.ts (or move it to one place both import); do not duplicate the logic. `jobActionRefusal(job, "resume")` returns a `wrong_state` refusal with a plain reason (e.g. "This job was stopped before it started, so it cannot be resumed.") for a `stopped` job that never started. Resume for interrupted jobs and for stopped jobs that did start is unchanged. Throw away and delete unchanged.
- F1 test (written first, record it FAILS before your fix with the failure line quoted): in server/src/http/featureGettingReadyStop.test.ts (this milestone's own file; additions only), stop a feature while its job is getting_ready (reuse the existing AC3 stop setup there), then GET /v1/jobs/{id} shows `actions.resume === false`, and POST /v1/jobs/{id}/resume returns 409; the job stays `stopped`.
- F2: in the feature stop route, a never-started stopped job does not count as `unfinished` (`&& !neverStarted(job)` as the review suggests), so a second POST /v1/features/{id}/stop on that feature answers 409 `feature_ended` and the job stays `stopped` (not thrown_away). The existing "chat reply held the throw-away" case (a job that did run) is unchanged.
- F2 test (written first, red recorded): in the same file, after the stop above, a second POST stop answers 409 and GET shows the job still `stopped`.
- No existing test file other than featureGettingReadyStop.test.ts is edited.

Relevant Files:
- server/src/jobs/jobActions.ts (~lines 60-105), server/src/jobs/jobQueue.ts (~lines 20-36), server/src/http/featureRoutes.ts (stop route ~575-615)
- server/src/http/featureGettingReadyStop.test.ts (extend), server/src/jobs/jobQueueNeverStarted.test.ts (read; uses the queue helper)
- server/src/http/jobActionsServed.test.ts, server/src/http/jobsStop.test.ts (read for patterns; do NOT edit)

Files Allowed To Change:
- server/src/jobs/jobActions.ts
- server/src/jobs/jobQueue.ts (export / relocate neverStarted only; no behaviour change)
- server/src/http/featureRoutes.ts (the `unfinished` condition only)
- server/src/http/featureGettingReadyStop.test.ts (additions only)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests.
- Run every bun test command in the foreground, at most 8 files per command; never background. If a file fails with "Unable to reach Ollama", re-run that file alone before treating it as a failure.
- Leave server/scripts/e2e-runner-package.test.ts and server/src/jobs/orkerTurn.ts alone (not this milestone's).
- Commit nothing; do not use git stash.

Tests:
cd server && bun test ./src/http/featureGettingReadyStop.test.ts ./src/jobs/jobQueueNeverStarted.test.ts ./src/http/jobActionsServed.test.ts ./src/http/jobsStop.test.ts ./src/http/featureStop.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts), including the RED run with the quoted failure lines
- Test result
- Unresolved issues (any existing test that now fails: file:line, assertion, proposed change — do NOT edit it; return BLOCKED)
