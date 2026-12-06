# M59 review, cycle 1

Verdict: CHANGES REQUIRED

Diff: `git diff 1abd6b09 HEAD` on m59-feature-checks-and-record (owner's untracked reports/ and research_notes/ ignored).

## Validation (run once by reviewer)

`cd server && bun test <14 focused files> && bunx tsc --noEmit -p .` -> 87 pass, 0 fail (821 expect calls, 71.6 s); tsc clean. Full log: `.harness/evidence/M59-review.log`.
The full server suite was not run, by owner decision (focused tests per milestone; full suite at batch end, M63, AC104). It also takes longer than the 10-minute shell limit.

AC104 (existing tests): every test file in the diff is new (git status A: featureChecks.test.ts, featureChecksRun.test.ts, featureJobCheckSteps.test.ts, featureRecord.test.ts). No existing test file was edited.

Single jobs outside a feature: the jobs.ts changes are limited to the following. `create` now copies only the four existing `feature` fields, plus `feature_check_steps` when steps are given. The proposal block is added only when `job.feature` is set. `chatLogged`/`featureModelChat` take an optional `onLog`. None of these change what a single job does. The negative test in featureJobCheckSteps.test.ts covers a single job.

## Acceptance criteria

Acceptance Criterion:
M59-AC1 — feature checks run after each approval and once more at the last, against the branch's latest commit, in a temporary worktree, with the project's scenario command and step library; each check reports pass/fail/not yet runnable; the feature data shows "n of m feature checks pass" and each result.

Implementation Evidence:
server/src/jobs/featureChecks.ts `runFeatureChecks`: runs in a `withBranchCheckout` temporary detached worktree, reads the tip with `git rev-parse HEAD`, runs the project scenario command with `--name` per check, and gives `not_yet_runnable` when the output reports undefined steps. server/src/jobs/featureJobs.ts `onFeatureJobApproved` starts `runChecks` after the fast-forward. featureStore.ts and shared/api.ts add `check_runs` / `checks_progress`.

Test Evidence:
- server/src/jobs/featureChecks.test.ts, "M59-AC1" and "M59-AC2": checks pass, fail and are not yet runnable; the commit is the branch tip; a later commit is used.
- server/src/http/featureChecksRun.test.ts, "M59-AC1": runs happen after job 1 and after the last job; each run's commit is the tip at that time; the summary reads "1 of 3 feature checks pass".

Result:
PASS (in tests; see the IMPORTANT finding: the feature is never turned on in the production server)

Acceptance Criterion:
M59-AC2 — failing / not-yet-runnable checks never stop, pause or fail the feature; checks never added to the project's scenarios.

Implementation Evidence:
featureJobs.ts: the run is `void`. Its `.then` writes only `check_runs` and `checks_progress`, and `.catch` swallows errors. The checks file is written only inside the temporary checkout.

Test Evidence:
server/src/http/featureChecksRun.test.ts "M59-AC2" (state running/done with no pause_reason; no feature-checks file in the project folder or the branch tree); featureChecks.test.ts `expectUntouched`.

Result:
PASS

Acceptance Criterion:
M59-AC3 — each feature job's scenario proposal call is offered the feature checks' step phrases as allowed new steps.

Implementation Evidence:
featureJobs.ts `featureCheckSteps` + `startFeatureJob` (`check_steps`); jobs.ts `create` (`feature_check_steps`) and the proposal prompt (`featureCheckStepsBlock`, only when `job.feature`); featureHandoff.ts `FEATURE_CHECK_STEPS_LEAD`.

Test Evidence:
server/src/http/featureJobCheckSteps.test.ts "M59-AC3": the proposal request holds the lead sentence and all four step texts; job.feature keeps its shape. There is also a single-job negative test.

Result:
PASS

Acceptance Criterion:
M59-AC4 — the feature's record on the Mac holds every part FR108 lists, with timestamps.

Implementation Evidence:
featureStore.ts adds `plan_approved_at`, `plan_rejections[].at`, `jobs[].outcome/ended_at`, `job_requests`, `model_calls`, `check_runs`, and `featureCallLogger`. That logger is wired into featureQuestions.ts, featurePlan.ts and featureRewrite.ts. featureRoutes.ts records the approval and rejection times. featureJobs.ts records `job_requests` and `markApproved`.

Test Evidence:
server/src/http/featureRecord.test.ts "M59-AC4" reads `features/<id>.json` from disk and finds:
- the description
- the question and answer
- the rejected plan with its note and time
- the approved plan with its time
- two handoff notes, each equal to the one the job was given
- the planned and rewritten requests
- the job ids with outcome "approved" and end times
- two check runs
- six model-call log lines with times

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
The new `JobsOptions.featureChecks` flag is never turned on in the production server, so FR107's feature checks never run outside tests.

Evidence:
- server/src/index.ts:144-151 sets `featureQuestions`, `featurePlanning`, `featureJobs` and `featureRewrite` to `true`. Each was added there by the milestone that built it: 455cfcc0 (M55), c0685cb1 (M57), 3222a452 (M58). There is no `featureChecks`.
- server/src/http/featureRoutes.ts:60 builds `runChecks` only when `options.featureChecks` is set.
- architecture.md D-M55 records the pattern that feature flags are "set in `server/src/index.ts`".

Why it matters:
On the real server, approving a feature job never runs the checks, and `check_runs` and `checks_progress` stay empty. FR107/FR108 ("the feature screen shows n of m feature checks pass", "the final feature-check result") are then not in effect. The phone milestones (M61-M63) and the live run (M64, AC105) would find nothing to show. It also breaks the per-milestone pattern of turning each flag on.

Suggested correction:
Add `featureChecks: true,` to the `jobs` options in `main()` in server/src/index.ts, next to `featureRewrite: true`, as M57 and M58 did. Re-run the focused validation and the typecheck.

Severity:
OPTIONAL

Problem:
Background check runs from back-to-back approvals are not run one after another. If run N finishes after run N+1, `check_runs` ends up out of order and `checks_progress` shows the older result.

Evidence:
server/src/jobs/featureJobs.ts `onFeatureJobApproved`, `void deps.runChecks(...).then(... checks_progress: run.summary)`.

Why it matters:
The "final feature-check result" could show an old run. This is unlikely in practice, because a job takes far longer than a check run.

Suggested correction:
Chain runs per feature (a promise tail), or set `checks_progress` only when `run.after_job` is at least the latest recorded `after_job`.

Severity:
OPTIONAL

Problem:
The Python path of `runFeatureChecks` has no test: `uv sync --frozen`, behave `--name`, and behave's "n undefined" detection. Only the TypeScript starter kit is exercised.

Evidence:
server/src/jobs/featureChecks.ts `runFeatureChecks` / `reportsUndefined`; server/src/jobs/featureChecks.test.ts (TypeScript only).

Why it matters:
If behave behaves differently, every Python check would show as fail instead of not yet runnable.

Suggested correction:
Add one Python starter-kit case to featureChecks.test.ts covering pass, fail and not yet runnable.
