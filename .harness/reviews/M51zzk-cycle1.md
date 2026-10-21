# M51zzk review, cycle 1

Verdict: CHANGES REQUIRED

Diff reviewed: `git diff 902662e HEAD` (production: server/src/jobs/jobs.ts, jobModel.ts, jobStore.ts, server/src/index.ts; test: server/src/http/jobsSetupLimit.test.ts).

Validation, re-run by the reviewer in the foreground: `cd server && bun test src/http/jobsSetupLimit.test.ts src/http/jobsThrowAway.test.ts src/http/jobsLadder.test.ts src/http/jobsRedGate.test.ts src/http/jobsChecks.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewModel.test.ts && bun run typecheck` -> 65 pass / 0 fail (191.8 s), tsc exit 0. Log: .harness/evidence/M51zzk-review.log. The full suite was not run (owner instruction).

## Acceptance criteria

Acceptance Criterion:
M51zzk-AC1 - Through the server API with a fake clock and a scripted fake Ollama, a job whose setup passes 30 minutes (server setting, default 30) becomes stuck with the reason "Setup took longer than 30 minutes" and the stage it was in, and makes no further model call once the call in flight returns.

Implementation Evidence:
jobs.ts setupLimitPassed (:479-491) is checked before and after every setup model call: questions (:2913/:2944), proposal (:2480/:2538), scenario review (:2619/:2651), step definitions (:1310, :1313 + :1404), step-definition review (:2692/:2701/:2728). MAX_SETUP_MS in jobModel.ts; the setting goes through parseSetupMinutes and main() in index.ts. **Gap:** no check covers setup work that is not a model call: lint/typecheck (tidyAndCheckStepFiles), the red gate (runRedGate) and the frozen-checks commit. When the limit is passed during that work and the red gate then passes, the job goes on to planning (:1546-1561) and makes the planning model call. It does not become stuck. See finding 1.

Test Evidence:
jobsSetupLimit.test.ts:201-265 (default 30, setting 10, pre-approval scenario review, post-approval step definitions, no further calls). No test covers the limit being passed during the red gate or lint, or the job then going to planning.

Result:
FAIL (only for setup that crosses the limit outside a model call; every model-call stage passes)

Acceptance Criterion:
M51zzk-AC2 - A job stuck on the setup limit keeps its branch and worktree and can be thrown away like any stuck job, both when a worktree exists and when it does not yet.

Implementation Evidence:
jobs.ts throwAway, `setupLimited` guard (SETUP_LIMIT_REASON_PREFIX); setupLimitPassed leaves the worktree alone.

Test Evidence:
jobsSetupLimit.test.ts:307-340 (no worktree: 400 without confirm, 200 thrown_away, 409 again, no model call); :342-374 (worktree and branch kept, then removed after confirmed throw-away).

Result:
PASS

Acceptance Criterion:
M51zzk-AC3 - Time waiting for you is not counted (2 hours waiting with 10 minutes of setup work is not stopped), and FR82 model-swap time is counted.

Implementation Evidence:
pauseSetupClock when waiting for answers (:2949), for approval (:2581) and for a library-step answer (:2323), and on stop (:852). resumeSetupClock on answer (:645), reject (:1203), startJob (:1146) and after a library-step answer (:1343). Check after ensureReviewModel (:2701).

Test Evidence:
jobsSetupLimit.test.ts:267-282 (4 h waiting, 10 min of work, reaches plan); :284-300 (a 31-min review-model load makes the job stuck before the review call, and the job model is restored).

Result:
PASS

Acceptance Criterion:
M51zzk-AC4 - A job finishing setup in under 30 minutes is unaffected, and FR71's job time budget still starts at planning.

Implementation Evidence:
The runJob budget code is untouched. The setup clock pauses at planning (:1558).

Test Evidence:
jobsSetupLimit.test.ts:394-404 (25 min of setup: same outcome as the control with a huge limit); :406-436 (the budget passes and fails against a 20-min budget, with FR71's message and not the setup reason).

Result:
PASS

## Findings

### 1

Severity:
IMPORTANT

Problem:
The setup limit is only checked around model calls. Setup work between the last step-definition-review check and planning has no check: tidyAndCheckStepFiles (lint/typecheck), runRedGate, hashChecks and commitUnlessStopped. FR87 counts this work as setup ("... the step definitions and FR67's red gate"). If the limit is passed during it and the red gate passes, the job moves to planning and makes the planning model call. It should have become stuck with the setup reason. The Follow-ups note about a slow red gate covers only the failing case ("trips at the next step-definition check"). It does not mention the passing case, and FR87 does not record the deviation.

Evidence:
server/src/jobs/jobs.ts:1546-1561 (the `if (passed)` block goes from the commit straight to `pauseSetupClock`, then `runJob(id)`, with no `setupLimitPassed` call). The red gate at :1490-1500 and tidy at :1424 are not checked either.

Why it matters:
FR87 / AC74 say: "Once the limit is passed ... the job makes no further model call and becomes stuck." Here a job past its limit makes further model calls (planning, then the tasks). The stage the owner would see ("the red gate") never appears. This is exactly the kind of long setup that FR87 was added to bound after M51zzi try 1.

Suggested correction:
In the `if (passed)` block, before `hashChecks`/commit (or at the latest before `job.stage = "planning"`), add `if (this.setupLimitPassed(job, SETUP_STAGE.redGate)) return;` with a new `redGate: "the red gate"` entry in SETUP_STAGE. The red gate's step files stay in the worktree for inspection, and FR87 keeps the worktree anyway. Add a jobsSetupLimit.test.ts case: step definitions + review just under the limit, then the clock pushed past it before the red gate passes. One way is a fake clock advance on the step-definition-review reply that leaves the post-call check under the limit, plus a small extra advance elsewhere, such as an injected red-gate delay, or the review advancing to just under and the tidy/gate taking the rest. Assert stuck with "..., during the red gate." and no `plan` call. If the owner instead wants a passing red gate let through, record that as a deviation in FR87 / the milestone rather than leaving it implicit.

### 2

Severity:
OPTIONAL

Problem:
`setupSince` entries are only removed by pauseSetupClock. A job that leaves setup any other way keeps its map entry, and its `setup_ms` misses the last stretch. The other ways are: stuck through MAX_STEP_DEFINITION_ATTEMPTS (:1571), sendBackMislabelled's stuck branch, createWorktree/writeAndProveChecks `stuck(...)` helpers, not_agreed, or thrown away mid-setup.

Evidence:
server/src/jobs/jobs.ts:455-466 (setupSince map), the stuck helpers at :1213 and :1245, and :1571-1575.

Why it matters:
It is a small in-memory leak per job, and the persisted `setup_ms` is inaccurate for those jobs. Nothing reads it beyond the limit today.

Suggested correction:
Call `this.pauseSetupClock(job)` inside markStuck's callers on the setup path, or once in a `finally` around the setup chain. Also clear the entry in throwAway.

### 3

Severity:
OPTIONAL

Problem:
The AC4 budget test's comment says "Were the budget counted from creation, the first turn would start at 25 >= 20". In fact `advance` is replaced with `{ worker: 15 * MIN }` before approval, so the step-definition and review stages advance 0 and setup is 15 minutes. The test still tells the two cases apart (from creation, the second turn would start at 30 >= 20), but the comment misdescribes it.

Evidence:
server/src/http/jobsSetupLimit.test.ts:410-415 (and the same pattern at :426-428).

Why it matters:
A future reader may trust the wrong arithmetic when changing the test.

Suggested correction:
Either keep the step_definitions/step_definition_review advances when setting `worker` (`advance = { ...setup25, worker: 15 * MIN }`), or correct the comment to 15 minutes and the second turn.
