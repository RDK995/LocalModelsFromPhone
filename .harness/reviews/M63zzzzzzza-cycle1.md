# M63zzzzzzza — Cycle 1 review

Diff: `git diff 24c44e2f HEAD` (HEAD 4e29deea), branch m63zzzzzzza-getting-ready-job.
Verdict: **CHANGES REQUIRED** (0 BLOCKER, 1 IMPORTANT, 1 OPTIONAL). Scope: SUBSTANTIVE.

## Validation (re-run by reviewer at 4e29deea; full output in .harness/evidence/M63zzzzzzza-review.log)

- server `bun run typecheck`: exit 0
- mobile `bun run typecheck`: exit 0
- featureGettingReadyStop + featureGettingReady + jobQueueNeverStarted: 15 pass 0 fail
- jobsQueue, jobsQueueMode, jobsQueueWaitReason, jobsStop, jobsThrowAway, featureStop, jobsStopAnswer: 39 pass 0 fail
- featureRetrySkip, featureReplan, featurePauseSteps, featureTriesStoppedReason, featureStoppedWords, featureRecord, featureTryAgainNote, featureRewrite: 39 pass 0 fail
- planReplay + redReplay + gettingReadyState: 17 pass 0 fail
- Note: a first run of the 4 new test files together gave 10 pass / 6 fail, all "Unable to reach Ollama" while loading the fake feature model (364 s, 60 s timeouts). The same file alone gave 7/0, and the same 4-file group run again gave 16/0 in 14 s. Treated as a passing environmental flake, not a finding.
- Whole suite not run: the caller said not to (the server suite is too large for the shell). Focused groups above only.

## Acceptance criteria

Acceptance Criterion: M63zzzzzzza-AC1: on all five paths, with the rewrite held back, the job shows as `getting_ready`, linked, listed, with the planned request; red at Baseline.
Implementation Evidence: server/src/jobs/featureRewrite.ts:58-81 (makeGettingReadyFeatureJob called before rewriteAndStart); server/src/jobs/featureJobs.ts makeGettingReadyFeatureJob/listJob; server/src/jobs/jobs.ts createGettingReady; server/src/http/featureRoutes.ts:108-115 wiring.
Test Evidence: server/src/http/featureGettingReady.test.ts AC1 (a) approval, (b) Try again, (c) pause try_again with note, (d) skip, (e) replan, all via expectGettingReady over HTTP; red recorded in .harness/evidence/M63zzzzzzza-T2-worker.log.
Result: PASS

Acceptance Criterion: M63zzzzzzza-AC2: same job id takes the rewritten (or fallback) request, FR105 fields and event, FR128 note, FR132 carried checks, first step as today; exactly one record per try.
Implementation Evidence: jobs.ts startGettingReady + private start(); featureJobs.ts startGettingReadyFeatureJob (job_requests entry); featureRewrite.ts rewriteAndStart.
Test Evidence: featureGettingReady.test.ts AC1(a)/AC2 (rewritten), AC1(b)/AC2 (three failed replies -> fell_back), AC1(c) (note reaches every call), AC2 FR132 (carried checks, queued); each checks jobsOf(...) gives exactly the one id.
Result: PASS

Acceptance Criterion: M63zzzzzzza-AC3: stop/pause while getting_ready ends the job `stopped` with a reason; nothing starts after the rewrite; never left getting_ready.
Implementation Evidence: featureRoutes.ts:602-604 (stop route); featureRewrite.ts:149-154; jobs.ts stopGettingReady; jobQueue.ts neverStarted/holdsQueue (owner option b).
Test Evidence: featureGettingReadyStop.test.ts AC3 (stop) and AC3 (pause); jobQueueNeverStarted.test.ts (4 cases).
Result: PASS (see the IMPORTANT finding about Resume on such a job)

Acceptance Criterion: M63zzzzzzza-AC4: a failure that throws while making the job still pauses the feature; the getting_ready job ends `stuck` with that reason; Try again makes a new getting_ready try.
Implementation Evidence: featureRewrite.ts:76-81 (catch -> stuckGettingReadyJob, rethrow); jobs.ts stuckGettingReady.
Test Evidence: featureGettingReadyStop.test.ts AC4.
Result: PASS

Acceptance Criterion: M63zzzzzzza-AC5: JobState + "Getting ready" label; POST /v1/jobs never getting_ready; behaviour unchanged; existing-test changes listed and owner-OK'd; typechecks and focused tests pass.
Implementation Evidence: server/src/jobs/jobStore.ts:23, shared/api.ts, mobile/src/ui/jobsScreen.ts; `create` still makes "clarifying".
Test Evidence: server/src/jobs/gettingReadyState.test.ts; the existing-test diffs (featureRetrySkip, featureReplan, featureTriesStoppedReason) are only waits and fresh reads with no expected value changed. Each matches an owner OK recorded in the milestone. Typechecks and groups pass (above).
Result: PASS

## Findings

Severity:
IMPORTANT

Problem:
A job that ended `stopped` while getting ready never started: it has no approved checks, no worktree, and its feature is stopped or paused. It is still offered Resume, and resuming it would start it running. Before this milestone, a feature stop never left a job `stopped` (the job was thrown away or cancelled), so this path is new.

Evidence:
server/src/jobs/jobActions.ts:95-98 (`resume` is allowed for any `stopped` job, and jobActionsView serves `actions.resume: true` on GET /v1/jobs/{id}); server/src/http/jobRoutes.ts:486-492 -> server/src/jobs/jobs.ts:1587-1616 `resume()` -> `startJob(job, true)` (jobs.ts:2097-2106: a fresh job gets stage "checking" and `createWorktree`). Nothing checks the feature's state or that the job never got past getting ready.

Why it matters:
If the owner taps Resume on this job (the phone shows the button because `actions.resume` is true), a job with no clarification and no approved checks starts running for a feature that is stopped or paused. This skips clarifying and approval, and the job runs outside its feature. It undoes the intent of FR263 (4) and AC3 that "no later step starts and the job stays stopped".

Suggested correction:
In `jobActionRefusal(job, "resume")`, refuse a `stopped` job that never started. Share the `neverStarted` check from server/src/jobs/jobQueue.ts (export it, or move it to one place). jobActionsView then reports `resume: false`. Add an HTTP test: stop a feature while its job is getting ready, then check that POST /v1/jobs/{id}/resume returns 409 and GET shows `actions.resume === false`. Throw away and delete can stay as they are.

Severity:
OPTIONAL

Problem:
A second POST /v1/features/{id}/stop on a feature that was stopped while its job was getting ready takes the "unfinished" branch, because the feature is stopped and its current job is stopped. The route then throws that job away and answers 200, where before it answered 409 "nothing left to stop".

Evidence:
server/src/http/featureRoutes.ts:584 `const unfinished = feature.state === "stopped" && job?.state === "stopped";` and :597-598 (throwAway).

Why it matters:
A repeated stop, for example a retry from the phone, quietly changes the job from `stopped` to `thrown_away` and gives a different answer than before. The milestone already notes this under Follow-ups.

Suggested correction:
Treat a never-started stopped job as finished in `unfinished` (`&& !neverStarted(job)`), so a repeat stop answers 409 as before. Or keep the current behaviour and record it as intended.
