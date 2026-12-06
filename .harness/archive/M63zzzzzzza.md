## M63zzzzzzza — A feature job is made at once as Getting ready and the request rewrite runs inside that same job on every path that moves a feature to a job; a stop, pause or failure while getting ready ends that job

Status: DONE

### Outcome

FR263 (server, AC262 main part). Split at planning from FR263 on the outcome: this part makes the job first and moves the FR105 rewrite inside it, demonstrable through HTTP on its own; M63zzzzzzzb is the server-start recovery of a getting_ready job; M63zzzzzzzc is the phone's Getting ready wording. Split signals: CONCURRENCY_LIFECYCLE (a job record now exists while the feature model's rewrite runs in the background, and the job's lifecycle starts before its first step) and MULTIPLE_OUTCOMES (job-first on every path, restart recovery, phone wording), touching server, shared and phone. All five paths (approval moving to the next job featureJobs.ts ~243, retryFeatureJob / Try again featureRoutes.ts ~629, pause try_again ~682, skip ~717, replan from_index ~496) reach the job through one funnel, `makeFeatureJobWithRewrite` in server/src/jobs/featureRewrite.ts (wired as makeRewrittenJob, featureRoutes.ts ~104), which today rewrites first and only then calls startFeatureJob -> JobService.create; after this milestone the job record is made first in new state `getting_ready` (JobState in server/src/jobs/jobStore.ts and shared/api.ts; mobile JOB_STATE_LABELS gets "Getting ready" so the app typecheck stays green), the rewrite runs for it, and the same job then moves on to its first step. Size/shape: 5 criteria; real entry point through HTTP (feature routes and GET /v1/jobs/{id}).

Owns: FR263. Traces to: FR263, AC262, FR105, FR106, FR128, FR132, FR101. Depends on: M63zzzzzzz.

### Architecture

C4, C16, C1

### As-Built

.harness/as-built/M63zzzzzzza.md — RECORDED: C1, C4, C16 observed plus shared/api.ts (wire types, unclaimed); 17 of 152 paths attributed (rest untracked, outside commits); 10 edges; 4 claim mismatches (shared wire types unclaimed; untracked e2e-runner-package.test.ts; untracked 0-byte orkerTurn.ts unmapped; C16 has no Components entry in architecture.md)

### Acceptance Criteria

- [x] **M63zzzzzzza-AC1**: For each path in FR263 (1) - approval moving the feature to its next job, Try again (retryFeatureJob), the pause try_again, skip, and replan from_index - with the feature model's rewrite reply held back, GET /v1/jobs/{id} and GET /v1/features/{id} through HTTP show a job record in state `getting_ready`, linked to the feature, listed in `feature.jobs` for its index (FR106 latest try wins), with the planned request as its request, before the rewrite reply arrives; each path's test fails at Baseline (red seen) (FR263 (1), AC262).
- [x] **M63zzzzzzza-AC2**: When the rewrite reply arrives, the same job id carries the rewritten request (or the planned request after three failed attempts), with `planned_request`, `request_rewrite` and `handoff_note` recorded on it and the `request_rewritten` / `request_rewrite_failed` event added as today, the FR128 try-again note and FR132 carried checks passed as today, and it moves on to the first step it takes today (clarifying, or the carried-checks path); exactly one job record exists for that try (FR263 (2), AC262).
- [x] **M63zzzzzzza-AC3**: Stopping or pausing the feature while its job is `getting_ready` ends that job `stopped` with a reason naming the feature stop or pause; when the rewrite then finishes no later step starts and the job stays `stopped`; it is never left `getting_ready` (FR263 (4), AC262).
- [x] **M63zzzzzzza-AC4**: A failure that today throws from making the job (and pauses the feature) still pauses the feature; the `getting_ready` job made for that try ends `stuck` with that reason, and the feature's Try again then works as today, making a new `getting_ready` try (FR263 (6), AC262).
- [x] **M63zzzzzzza-AC5**: `getting_ready` is a JobState in server/src/jobs/jobStore.ts and shared/api.ts and mobile JOB_STATE_LABELS maps it to "Getting ready"; a job outside a feature (POST /v1/jobs) never enters `getting_ready`; models, attempt counts, the rewrite prompt and its result, the queue and everything after the job's first step are unchanged; existing tests' assertions unchanged except where a test names the job list before the rewrite returns, each such change listed and the owner's OK recorded before it is accepted; server typecheck, app typecheck and the focused tests pass with counts recorded (FR263 (7), AC262).

### Baseline

24c44e2f0be1a58e5f2bde033000f043fe29ce8d on m63zzzzzzza-getting-ready-job

### Evidence

- T1 — getting_ready state + label  Cheap/haiku, attempt 1, PASS (verifier: server bun test gettingReadyState.test.ts exit 0 1 pass; server typecheck exit 0; mobile typecheck exit 0; .harness/evidence/M63zzzzzzza-T1-verifier.log) — commit c8c40038
- T2 — job first, rewrite inside  Top/opus (DIFFICULT_CONCURRENCY), attempt 4, PASS after owner-approved test waits (red on all 6 new tests at c8c40038 in .harness/evidence/M63zzzzzzza-T2-worker.log; verifier: featureGettingReady 7/0, T2 group 2 42/0 (8 files), group 3 31/0 (8 files), four-file set 21/0, typecheck exit 0, planReplay+redReplay 16/0, Tests Weakened NO; .harness/evidence/M63zzzzzzza-T2-verifier.log) — commit 3f39b96d
- T2b — three approved test waits  Cheap/haiku, attempt 1, BLOCKED then accepted with T2c/T2d (featureRetrySkip after-244 wait, featureReplan fresh re-read, featureTriesStoppedReason wait before stop; .harness/evidence/M63zzzzzzza-T2b-worker.log) — commit 3f39b96d
- T2c — featureRetrySkip re-read (owner OK 2026-12-02)  Cheap/haiku, attempt 1, BLOCKED then accepted with T2d (line 249 reads a fresh feature; .harness/evidence/M63zzzzzzza-T2c-worker.log) — commit 3f39b96d
- T2d — featureRetrySkip job-3 wait (owner OK 2026-12-02, class OK)  Cheap/haiku, attempt 1, PASS (waitFor job 3 waiting_for_you before the M60-AC2 test's closing featureStore.update; four-file set 21/0; class OK not otherwise used; .harness/evidence/M63zzzzzzza-T2d-worker.log) — commit 3f39b96d
- T3 — stop/pause/failure  Top/opus (DIFFICULT_CONCURRENCY), attempt 4, BLOCKED on AC3 (owner question); AC4 part built and accepted (red at featureGettingReadyStop.test.ts:269 `expect(stuck.state).toBe("stuck")` received "getting_ready", worker log .harness/evidence/M63zzzzzzza-T3-worker.log; verifier: featureGettingReadyStop+featureGettingReady 9/0, 8-file group 39/0, typecheck exit 0, planReplay+redReplay 16/0, Tests Weakened NO, .harness/evidence/M63zzzzzzza-T3-verifier.log) — commit a76b4219
- T3b — AC3 stop/pause while getting ready + never-started stopped job does not hold the queue (owner option b)  Top/opus (DIFFICULT_CONCURRENCY), attempt 4, PASS (red: featureGettingReadyStop.test.ts:324 stop and :306 pause `Expected: "stopped" Received: "getting_ready"`, jobQueueNeverStarted.test.ts:24 `Expected: "later" Received: null`, .harness/evidence/M63zzzzzzza-T3b-red.log; verifier: group 1 15/0, queue/stop group 39/0 (7 files), feature group 39/0 (8 files), planReplay+redReplay 16/0, typecheck exit 0, Tests Weakened NO, .harness/evidence/M63zzzzzzza-T3b-verifier.log). "Never started" = stage null && worktree null && only created/stopped events (stage+worktree alone broke jobsQueueWaitReason.test.ts:182's fake holder; events check fixed it with no test change). Stop wording new: "Stopped because the feature was stopped while this job was getting ready." — commit 25a20e58
- C1 — review cycle 1 F1 (never-started stopped job refuses resume; neverStarted exported from jobQueue.ts and shared) + F2 (stop route `unfinished && !neverStarted(job)`, repeat stop 409)  Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3, PASS (red: featureGettingReadyStop.test.ts actions.resume `Expected: false Received: true`, .harness/evidence/M63zzzzzzza-C1-worker.log; verifier F2 red with the stop-route term reverted at :366 `Expected: 409 Received: 200`; verifier 5-file group 27/0 exit 0, typecheck exit 0, Tests Weakened NO, test file additions only; .harness/evidence/M63zzzzzzza-C1-verifier.log). Gap noted by verifier: no test asserts the refusal's wrong_state code/reason text. — commit ed92d302
- Archive: M63zzzzzzy archived (milestones.md 5094 -> 5039 lines; archive file 67 lines, stub 12; check-state OK). Every other DONE milestone was already a stub; file stays ~5000 lines because of 374 stubs + BLOCKED M64.

### Human Escalation

Problem:
T2 (job made first as getting_ready, rewrite inside it) is built and its 7 new tests pass (server/src/http/featureGettingReady.test.ts; red seen on all five paths + carried checks before the change; typecheck exit 0). Three EXISTING tests now fail because each reads the feature's job list the moment the new job appears and assumes the rewrite already finished - exactly the class AC5/AC262 says needs the owner's OK. None edited.

Requirement/milestone affected:
M63zzzzzzza-AC1, AC2, AC5 (FR263 (1),(2),(7); AC262).

Attempts made:
1. T1 Cheap/haiku attempt 1 PASS, verified, committed c8c40038 (getting_ready JobState + "Getting ready" label + guard test).
2. T2 Top/opus attempt 4 (routed Top: DIFFICULT_CONCURRENCY): implementation done, worker returned BLOCKED on three existing tests (worker log .harness/evidence/M63zzzzzzza-T2-worker.log). Orchestrator confirmed the cited lines read the list before the rewrite returns. T2's code is left UNCOMMITTED in the tree on m63zzzzzzza-getting-ready-job (server/src/jobs/jobs.ts, featureJobs.ts, featureRewrite.ts, server/src/http/featureRoutes.ts, new featureGettingReady.test.ts) pending this decision; not yet verified by the verifier.

Remaining issue (exact changes proposed; no expect line's expected value changes):
(1) server/src/http/featureRetrySkip.test.ts after line 244: add `await waitFor(`/v1/jobs/${retry.id}`, (j) => j.state !== "getting_ready", "past getting ready")` so line 248 `expect(rewriteCalls().length - before).toBe(1)` reads after the rewrite. (Lines ~161/276 failures are follow-on 409s.)
(2) server/src/http/featureReplan.test.ts line 297: read `job_requests` from a re-read feature (`const after = await feature(id)` after the line-295 wait) instead of `f`, so line 298 `expect(entry[entry.length - 1].planned_request).toBe("Do the new change 1")` sees the entry the rewrite adds. Same expected value. (Two other failures follow on.)
(3) server/src/http/featureTriesStoppedReason.test.ts before line 216's stop: add `await waitFor(`/v1/jobs/${f.jobs[1].id}`, (j) => j.state !== "getting_ready", "past getting ready")` so the still-running rewrite stops eating the next test's (line 219) replies.

Recommended decision:
Give one class-level OK for these three same-kind changes (wait for the job to get past "getting ready" before reading; every expected value unchanged). Then a fresh implementation phase applies them, runs the verifier on T2, commits it, and goes on to T3 (stop/pause/failure; packet .harness/tasks/M63zzzzzzza-T3.md).

Decision:
Owner decision 2026-12-02 (given to the main session via a question): "Yes, add the waits (Recommended)". Approved exactly that one class of change to the three tests above (featureRetrySkip.test.ts, featureReplan.test.ts, featureTriesStoppedReason.test.ts): add a wait-past-getting-ready step before checking; in featureReplan, read the re-fetched feature; no expected values change. Any further assertion change needs a new owner OK. Milestone set back to IN_PROGRESS.

--- Second escalation 2026-12-02 ---
Problem:
After the owner's 2026-12-02 OK, the three approved test edits were applied exactly (T2b, Cheap/haiku attempt 1). featureReplan.test.ts, featureTriesStoppedReason.test.ts and the new featureGettingReady.test.ts pass. featureRetrySkip.test.ts still fails: its M60-AC2 test reads the feature's request history (job_requests) from the copy fetched before the wait, so it sees 1 entry instead of 2 (line 251 `expect(entry.length).toBe(2)`, received 1). Passing it needs the same re-read the owner approved for featureReplan, but the OK named re-reading only for featureReplan. Three later tests in that file fail with 409 at line 161 (feature create refused), the follow-on already noted in the first escalation.

Requirement/milestone affected:
M63zzzzzzza-AC1, AC2, AC5 (FR263 (1),(2),(7); AC262).

Attempts made:
1. T1 Cheap/haiku attempt 1 PASS, committed c8c40038.
2. T2 Top/opus attempt 4 built (uncommitted), BLOCKED on 3 existing tests; owner OK 2026-12-02 "Yes, add the waits (Recommended)".
3. T2b Cheap/haiku attempt 1 (packet .harness/tasks/M63zzzzzzza-T2b.md): the 3 approved edits applied, no expect line changed (orchestrator checked git diff). Run of the 4 files: exit 1, 17 pass 4 fail, all in featureRetrySkip.test.ts (.harness/evidence/M63zzzzzzza-T2b-worker.log; orchestrator confirmed the failure lines). Typecheck exit 0; planReplay+redReplay exit 0, 16 pass.

Remaining issue (exact change proposed; no expect line changes):
server/src/http/featureRetrySkip.test.ts: insert before line 249 `const after = await waitFor(`/v1/features/${id}`, () => true, "re-read feature");` and change line 249 `const entry = f.job_requests.filter(...)` to `const entry = after.job_requests.filter(...)`. Then re-run; the three 409 failures are expected to clear (the failing test leaves its feature running, which blocks the next create); if they do not, that is a new escalation.

Recommended decision:
OK the same re-read in featureRetrySkip.test.ts (same kind as the featureReplan change already approved; expected values unchanged). Then a fresh implementation phase applies it, verifies T2+T2b, commits, and runs T3.

Decision:
Owner decision 2026-12-02 (given to the main session via a question): "Yes, fetch a fresh copy (Recommended)". Approved exactly the re-read in featureRetrySkip.test.ts proposed above (insert `const after = await waitFor(`/v1/features/${id}`, () => true, "re-read feature");` before line 249, line 249 reads `after.job_requests` instead of `f.job_requests`; no expected value changes). The owner was told the three 409 knock-on failures in that file should clear with it; if they do not, that is a new question. Milestone set back to IN_PROGRESS.

--- Third escalation 2026-12-02 ---
Problem:
The approved featureRetrySkip re-read was applied (T2c, Cheap/haiku attempt 1); M60-AC2 now passes. The three later tests in that file still fail, so per the owner's 2026-12-02 instruction this comes back as a new question. First cause: "M60-AC3: skip is refused when a later job builds on the paused one" (featureRetrySkip.test.ts:277) - its new feature's job 1 ends stuck "The model gave no usable questions in 3 attempts." (waitFor via featureWithJob, 65s). The other two (:293, :313) fail with 409 at line 161 (feature create refused because the stuck feature is still active) - knock-on.
Likely cause (orchestrator reading of the test, not proven by a run): the M60-AC2 test ends at line 274 `featureStore.update(id, { state: "stopped" })` the moment job 3 is listed. Before T2 the job 3 rewrite had already finished by then; now job 3 is listed while still getting_ready, so its rewrite and then its clarifying step run on into the next test and eat that test's scripted model replies (rw / NO_QUESTIONS), leaving the next job with no usable questions. Same kind as the approved featureTriesStoppedReason wait.

Requirement/milestone affected:
M63zzzzzzza-AC1, AC2, AC5 (FR263 (1),(2),(7); AC262).

Attempts made:
1. T1 Cheap/haiku attempt 1 PASS, committed c8c40038.
2. T2 Top/opus attempt 4 built (uncommitted); owner OK 2026-12-02 for three test waits.
3. T2b Cheap/haiku attempt 1: three approved edits applied; featureRetrySkip still 4 fail.
4. Owner OK 2026-12-02 "Yes, fetch a fresh copy (Recommended)"; T2c Cheap/haiku attempt 1 (packet .harness/tasks/M63zzzzzzza-T2c.md) applied it exactly (no expect line changed). Four-file run: exit 1, 18 pass 3 fail, all in featureRetrySkip.test.ts (.harness/evidence/M63zzzzzzza-T2c-worker.log lines 11-43). Typecheck exit 0; planReplay+redReplay exit 0, 16 pass.

Remaining issue (exact change proposed; no expect line changes):
(A) server/src/http/featureRetrySkip.test.ts, immediately before line 274 `featureStore.update(id, { state: "stopped" });` (end of the M60-AC2 test) insert:
    await waitFor(`/v1/jobs/${g.jobs[3].id}`, (j) => j.state === "waiting_for_you", "job 3 waiting");
so job 3 finishes using its own replies before the test ends. If the three tests still fail after it, that is a new question.
(B) No test change: build T3 (a job whose feature is no longer running when its rewrite finishes ends stopped and starts no later step) on top of the uncommitted T2 first, then re-run. Less certain: the job 3 rewrite call itself may still land in the next test's replies, so this may fail and come back anyway.

Recommended decision:
(A) - one more wait line of the kind already approved, expected values unchanged.

Decision:
Owner decision 2026-12-02 (given to the main session via a question): "Yes, and same-kind fixes too (Recommended)". Approved (A) exactly: insert `await waitFor(`/v1/jobs/${g.jobs[3].id}`, (j) => j.state === "waiting_for_you", "job 3 waiting");` immediately before featureRetrySkip.test.ts line 274 `featureStore.update(id, { state: "stopped" });`. AND a standing class-level OK for this milestone (M63zzzzzzza) covering further changes of the same kind to existing tests: adding a wait (for a job/feature to move past getting ready or reach a settled state), or reading a fresh copy of a record after such a wait - provided no expected value changes and each such change is listed in this milestone record. Anything outside that class (any changed expected value, removed or added expect, skipped test, or other assertion change) still needs a new owner OK (return BLOCKED with it). Milestone set back to IN_PROGRESS.

--- Fourth escalation 2026-12-02 ---
Problem:
AC3 / FR263 (4) says a job stopped or paused while getting_ready "ends `stopped`". On this server a job in state `stopped` holds the whole queue: server/src/jobs/jobQueue.ts:24-28 `holdsQueue` returns true for `j.state === "stopped"`, and kick() starts nothing behind it until the owner resumes or throws it away. So ending the job `stopped` as written would block every later job on every project after a feature stop, and a paused feature's own Try again would wait behind it - contradicting FR263 (7) "the queue ... unchanged". The feature stop route never leaves a job stopped today: a running job is stopped then thrown away (featureRoutes.ts ~594-595), a not-started one is cancelled. Second gap: there is no feature pause route (routes are stop, try-again, carry-on, skip, replan, plan approve/reject); features pause only on failures, none of which can happen while the job is getting ready.

Requirement/milestone affected:
M63zzzzzzza-AC3 (FR263 (4), (7); AC262). Also M63zzzzzzzb (restart: "ends `stopped` as in (4)").

Attempts made:
1. T1, T2 (+T2b-T2d owner-approved waits) accepted and committed (c8c40038, 3f39b96d).
2. T3 Top/opus attempt 4: AC4 built red-first, verified, committed a76b4219. AC3 not built; worker returned BLOCKED with this question. Orchestrator confirmed holdsQueue in jobQueue.ts:24-28 and the stop route branches (featureRoutes.ts ~593-600).

Remaining issue / options:
(a) End the job the way a feature stop ends a running job: a stopped event naming the feature stop/pause, then thrown away. Blocks nothing; AC3/FR263 (4) wording changes from `stopped` to `thrown_away`.
(b) End it `stopped` as written, and change jobQueue.ts so a `stopped` job that never started (no worktree, never ran) does not hold the queue. Keeps the wording; jobQueue.ts added to allowed files; queue behaviour for every job that exists today unchanged.
(c) End it `stopped` exactly as written and accept the queue is blocked until the owner clears it by hand.
Plus: test "paused while getting ready" by marking the feature paused in the feature store (as featureGettingReady.test.ts:306 already does), since no pause route exists.

Recommended decision:
(b), with the pause tested by setting the feature paused directly.

Decision:
Owner decision 2026-12-02 (given to the main session via a question): "Stopped, but never blocks (Recommended)" - option (b): the job ends `stopped` as AC3/FR263 (4) is written, and server/src/jobs/jobQueue.ts is changed so a `stopped` job that never started (no worktree, never ran - e.g. stopped while getting_ready) does not hold the queue; queue behaviour for every job that exists today is unchanged. jobQueue.ts is added to T3's allowed files. The same choice applies to M63zzzzzzzb's restart case ("ends `stopped` as in (4)"). And "Yes, test it that way (Recommended)": the "paused while getting ready" case is tested by marking the feature paused directly in the feature store (no pause route is added). Milestone set back to IN_PROGRESS.

### Validation

Commands (from server/, each foreground, at T3b commit 25a20e58; all exit 0):
- bun test ./src/http/featureGettingReadyStop.test.ts ./src/http/featureGettingReady.test.ts ./src/jobs/jobQueueNeverStarted.test.ts — 15 pass 0 fail
- bun test ./src/http/jobsQueue.test.ts ./src/http/jobsQueueMode.test.ts ./src/http/jobsQueueWaitReason.test.ts ./src/http/jobsStop.test.ts ./src/http/jobsThrowAway.test.ts ./src/http/featureStop.test.ts ./src/http/jobsStopAnswer.test.ts — 39 pass 0 fail
- bun test ./src/http/featureRetrySkip.test.ts ./src/http/featureReplan.test.ts ./src/http/featurePauseSteps.test.ts ./src/http/featureTriesStoppedReason.test.ts ./src/jobs/featureStoppedWords.test.ts ./src/http/featureRecord.test.ts ./src/http/featureTryAgainNote.test.ts ./src/http/featureRewrite.test.ts — 39 pass 0 fail
- bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts — 16 pass 0 fail
- bun run typecheck — exit 0; mobile `bun run typecheck` exit 0 at T1 (no shared/mobile change since)
Cycle 1 correction (at ed92d302, verifier): bun test ./src/http/featureGettingReadyStop.test.ts ./src/jobs/jobQueueNeverStarted.test.ts ./src/http/jobActionsServed.test.ts ./src/http/jobsStop.test.ts ./src/http/featureStop.test.ts — 27 pass 0 fail; bun run typecheck exit 0 (.harness/evidence/M63zzzzzzza-C1-verifier.log)
Artifact: .harness/evidence/M63zzzzzzza-T3b-verifier.log

### Review

Cycle 1 (Top, report .harness/reviews/M63zzzzzzza-cycle1.md): CHANGES REQUIRED, SUBSTANTIVE, diff 24c44e2f..4e29deea. F1 IMPORTANT (Resume offered/allowed on a never-started stopped job), F2 OPTIONAL (repeat feature stop throws away a never-started stopped job instead of 409).
Pre-correction: 4e29deea1b9510032998460129c3a87d5502ee56
Cycle 1 corrections: C1 commit ed92d302 (F1 + F2). Correction diff `git diff 4e29deea..HEAD`; files changed: server/src/http/featureGettingReadyStop.test.ts, server/src/http/featureRoutes.ts, server/src/jobs/jobActions.ts, server/src/jobs/jobQueue.ts (plus .harness/ record files). No file changed that no finding named.
Cycle 2 (Mid/sonnet, reason MID_TASK_IN_DIFF, correction diff 4e29deea..dcd5a982): PASS, 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; AC1-AC5 all PASS. Reviewer re-ran server+mobile typecheck (exit 0) and focused groups (16/0, 47/0, featureStop solo 7/0 after a flaky group run, 29/0).

### Review Cycles

1

### Follow-ups

- Planned 2026-12-02 (FR263, requirements commit bd567ebd). Split at planning into M63zzzzzzza (job made first, rewrite inside, stop/pause/failure), M63zzzzzzzb (server-start recovery) and M63zzzzzzzc (phone wording) on the outcome; this part owns FR263 in state, the other two trace it. AC262 is dealt between them: five paths, same job id, stop/pause, job-making failure and unchanged behaviour here; restart rerun/stop in M63zzzzzzzb; feature row, Jobs tab and job page wording in M63zzzzzzzc.
- Interpretation (recorded at planning): a check that makes any job record impossible (the feature itself gone) may still throw before a job is made, as today; every failure once the `getting_ready` job exists ends it `stuck` per FR263 (6). Until M63zzzzzzzb lands, a `getting_ready` job found at server start is handled by the existing start-up code only; that gap is M63zzzzzzzb's scope, not this milestone's.
- Owner OK recorded 2026-12-02: "Yes, add the waits (Recommended)" - covers only the three listed wait/re-read test changes, expected values unchanged.
- Owner OK recorded 2026-12-02: "Yes, fetch a fresh copy (Recommended)" - covers only the featureRetrySkip.test.ts M60-AC2 re-read (line 249 reads a re-fetched feature), expected values unchanged.
- Owner OK recorded 2026-12-02: "Yes, and same-kind fixes too (Recommended)" - the featureRetrySkip.test.ts job-3 wait before line 274, plus a standing class-level OK for this milestone: added waits (job/feature past getting ready or settled) or fresh re-reads after such a wait in existing tests, no expected value changed, each listed here. Any other assertion change still needs a new owner OK.
- Existing-test changes made under the owner OKs (all waits/re-reads, no expect changed): featureRetrySkip.test.ts (wait past getting_ready after the retry, fresh feature re-read for job_requests, job-3 waiting_for_you wait before the M60-AC2 closing stop); featureReplan.test.ts (fresh feature re-read for job_requests); featureTriesStoppedReason.test.ts (wait past getting_ready before the stop).
- Owner OK recorded 2026-12-02: "Stopped, but never blocks (Recommended)" - AC3 job ends `stopped`; jobQueue.ts changed so a never-started `stopped` job does not hold the queue (existing jobs' queue behaviour unchanged); applies to M63zzzzzzzb too. "Yes, test it that way (Recommended)" - pause-while-getting-ready tested by setting the feature paused directly.
- OPTIONAL: featureGettingReady.test.ts AC1 (e) waits for `waiting_for_you || stuck` (looser than the AC wording); the following expect on the rewritten request still catches a fall-back, so not changed.
- Owner OK needed (AC262): any existing test whose assertions name the job list before the rewrite returns must be listed with the exact change and get the owner's OK before acceptance (feedback: a class-level OK may be offered for same-kind changes with assertions otherwise unchanged).
- Possible follow-up (T3b worker, not covered by an AC): stopping an already-stopped feature whose job ended `stopped` while getting ready takes the stop route's "unfinished" branch (featureRoutes.ts `unfinished = feature.state === "stopped" && job?.state === "stopped"`) and throws that job away instead of answering 409.
- T3b extended featureGettingReadyStop.test.ts (made by T3 in this milestone; additions only) as its packet said; no pre-milestone test file changed in T3b.
