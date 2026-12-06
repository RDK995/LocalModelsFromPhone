# M63zzzzt review, cycle 1

Verdict: CHANGES REQUIRED
Diff: `git diff cf0a94c247a80a653031744369eeed13f83da205 HEAD` (branch m63zzzzt-tests-only-already-done, HEAD 286659b6)
Validation log: `.harness/evidence/M63zzzzt-review.log`

## Validation run by the reviewer (current HEAD)

| Command | Result |
|---|---|
| `bun test` featurePlan, featurePlanHarnessFolders, featurePlanMenu, featurePlanMovedSteps, featureReplan, featureChecksFixUp | 47 pass, 0 fail |
| `bun test` http featureJobs, featureChecksRun, featureJobProvesChecks, featureRecord, featureChecksRewritten | 19 pass, 0 fail |
| `bun test` redReplay, redReplayCertain, planReplay | 20 pass, 0 fail; plan `accepted 40 of 171, 126 context incomplete`; red `good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 43 of 70, 5 context incomplete` (same as the recorded baseline) |
| `bun test` featurePlanTestsOnly, featureJobAlreadyDone, featureRetryKeepsChecksMislabel | 48 pass, 0 fail |
| `cd server && bun run typecheck` | exit 0 |
| `cd mobile && bun run typecheck` | exit 0 |

The full suite was not run because the caller's constraints and the owner's standing rule say not to. Tracked test files changed since Baseline: none. Only two new test files were added, so no existing expect line changed. No prompt or model-reply schema changed.

## Acceptance criteria

Acceptance Criterion:
M63zzzzt-AC1: run 572c8x's job list fixture is turned down, naming job 2 and job 1 with the fold-into reason; it is accepted with builds_on emptied, and accepted when retitled to build something as well.

Implementation Evidence:
server/src/jobs/featurePlan.ts `isTestsOnlyJob`, `testsOnlyRefusal`, called in `validateFeaturePlan` after `harnessFolderRefusal`. The fixture server/fixtures/feature-plans/2026-11-12T12-36-19-678Z-572c8x__9b33a055__job-list.json matches the run's feature.json job_list jobs.

Test Evidence:
server/src/jobs/featurePlanTestsOnly.test.ts, describe "AC1: the diagnosed run's job list" (exact reason string, and both accepted variants).

Result:
PASS

Acceptance Criterion:
M63zzzzt-AC2: classification of tests-only titles and requests, and validateFeatureReplan refusing a new tests-only job that builds on a kept job.

Implementation Evidence:
featurePlan.ts TEST_TITLE, isTestPath, testsOnlyRefusal(jobs, fromIndex) in `validateFeatureReplan` (kept jobs count as not tests-only).

Test Evidence:
featurePlanTestsOnly.test.ts "AC2: which jobs are tests-only": a 6x5 title/request matrix, non-test titles, non-test paths, empty builds_on accepted, and replan with fromIndex 3 naming job 4/job 3 and job 3/job 2.

Result:
PASS

Acceptance Criterion:
M63zzzzt-AC3: runFeaturePlan accepts the clean second plan on try 2, records the refusal, and asks for checks only for the accepted plan.

Implementation Evidence:
The existing plan retry consumes the new `bad(...)` reason. MAX_FEATURE_PLAN_ATTEMPTS is unchanged.

Test Evidence:
featurePlanTestsOnly.test.ts "AC3": 3 calls, call 2 is attempt 2, turned_down[0] has step plan and the new reason, and the checks call happens once.

Result:
PASS

Acceptance Criterion:
M63zzzzt-AC4: a feature job whose previous check run passes all its planned checks, and whose new scenarios all pass before the work, ends as already done. There is no send-back, no stuck state and no commit, the outcome is "already_done", and the feature moves on.

Implementation Evidence:
server/src/jobs/jobs.ts `endIfAlreadyDone` (called at the top of `sendBackMislabelled` and in `settleScenariosByCommand`). server/src/jobs/featureJobs.ts `alreadyDoneEvidence`, `onFeatureJobAlreadyDone`, `moveOnToNextJob`. Wired in server/src/http/featureRoutes.ts:142-149.

Test Evidence:
server/src/http/featureJobAlreadyDone.test.ts, both "M63zzzzt-AC4" tests: 2 of 2 goes to done, and 2 of 3 makes job 3. In both, the event names after_job 1 and the commit, the branch tip is unchanged, and no proposal call is made.

Result:
PASS

Acceptance Criterion:
M63zzzzt-AC5: with no check run, a run for another job, a planned check not passing, or a non-feature job, the checks are sent back and the job becomes stuck as today.

Implementation Evidence:
`alreadyDoneEvidence` returns null for each of these cases. `endIfAlreadyDone` returns false without `job.feature`.

Test Evidence:
featureJobAlreadyDone.test.ts, the four "M63zzzzt-AC5" tests. Each goes through `sendBacksThenStuck`: 2 send-backs, then stuck with failing_check red_gate and no already_done event.

Result:
PASS

Acceptance Criterion:
M63zzzzt-AC6: no existing expect line changed; prompts and schemas unchanged; replay scores unchanged; typecheck and focused groups pass with counts.

Implementation Evidence:
`git diff --name-status cf0a94c2 HEAD` shows only two added test files and no modified ones. There are no prompt or schema edits, and shared/api.ts and featureStore.ts only gain a union member.

Test Evidence:
The reviewer's runs above: replay lines identical to the baseline, all groups 0 fail, and both typechecks exit 0.

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
The "make_job" try-again route works out which job could not be made by checking only `entry?.outcome === "approved"`. Suppose a job ends "already_done" (FR216 (2)), and then making the next job fails: moveOnToNextJob's `pauseUnmade` pauses the feature at "make_job" and leaves current_job on the already-done job. Try-again then computes `index = current` and makes the already-done job again instead of the next one.

Evidence:
server/src/http/featureRoutes.ts:632 `const index = entry?.outcome === "approved" ? current + 1 : current;`. server/src/jobs/featureJobs.ts `moveOnToNextJob` → `pauseUnmade`, reached from the new `onFeatureJobAlreadyDone`. The new outcome is added in server/src/jobs/featureStore.ts and shared/api.ts without updating this consumer.

Why it matters:
FR216 (2) says an already-done job moves the feature on "as after an approval". On this recovery path the feature re-runs a job that has nothing left to do. That puts the feature back into the stuck loop this milestone exists to remove.

Suggested correction:
Treat "already_done" as finished there: `entry?.outcome === "approved" || entry?.outcome === "already_done"`. Add a test where job 2 ends already done, making job 3 throws, and try-again makes job 3, not job 2.

Severity:
OPTIONAL

Problem:
The feature commentary has no words for the outcome "already_done", so the timeline never says how that job ended.

Evidence:
server/src/jobs/featureCommentary.ts:29-34 (JOB_ENDINGS), used at :116.

Why it matters:
The owner reading the feature's story sees job N made and then nothing about how it ended.

Suggested correction:
Add `already_done: "was already done by earlier work"` to JOB_ENDINGS.

Severity:
OPTIONAL

Problem:
The next job's handoff note describes the already-done job as "ended approved at sign-off", but no sign-off took place.

Evidence:
server/src/jobs/featureHandoff.ts:88-91 `endedInWords` (keys on job.state "approved"). server/src/jobs/jobs.ts `endIfAlreadyDone` sets state "approved".

Why it matters:
The rewrite model for the next job gets a slightly false account of the previous job.

Suggested correction:
In `endedInWords`, when the job has an `already_done` event, say it "ended already done by earlier work (no commit was made)".

Severity:
OPTIONAL

Problem:
The `endIfAlreadyDone` hook inside `settleScenariosByCommand` (new scenarios settled by the project's typecheck/build/lint command) has no test. Only the `sendBackMislabelled` path is exercised.

Evidence:
server/src/jobs/jobs.ts:2549-2551. server/src/http/featureJobAlreadyDone.test.ts has no command-settled scenario.

Why it matters:
If this branch breaks later, no test will catch it.

Suggested correction:
Add one AC4-style case whose only new planned scenario runs the project's typecheck command and passes before the work.

## Architecture

All changes stay inside C16 (server/src/jobs, its routes) plus label-only mobile edits and additive API types. No drift.
