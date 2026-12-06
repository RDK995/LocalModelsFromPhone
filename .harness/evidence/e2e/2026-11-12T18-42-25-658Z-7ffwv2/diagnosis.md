# Diagnosis: run 2026-11-12T18-42-25-658Z-7ffwv2 (e2e-word-count)

## Where it went wrong

The feature was split into three jobs: (1) write the word-count function, (2) write the Cucumber feature file, (3) write the Cucumber step definitions in `tests/word-count.steps.ts`. Jobs 1 and 2 were built and approved normally.

Job 3 never did its work. At 19:16:44 the runner approved its scenario proposal; the server then ended the job at once as "already done by earlier work" (FR216, `endIfAlreadyDone` in `server/src/jobs/jobs.ts` with `alreadyDoneEvidence` in `server/src/jobs/featureJobs.ts`). No step-definitions file was written and no commit was made. The feature was marked `done` with job 3's outcome `already_done`. The runner's `finish` (`server/scripts/e2e-runner.ts:464`) needs every job to be `approved`, so it failed the run: "the feature is done but job dbdf320e… is already_done".

## Why

The one feature check planned for job 3 was "cucumber tests execution": *Given the project folder has a package.json, When I run the project command "bun run test", Then the command succeeded*. That check cannot fail on this project. In `feature.json` `check_runs` it already **passed after job 1**, before the feature file existed and long before any step definitions. It passed again after job 2. It passed in every run and was never seen failing. So it says nothing about whether job 3's work exists.

The already-done ending trusts it anyway. `alreadyDoneEvidence(feature, 3)` only asks whether job 3's planned checks passed in the check run after job 2. They did, because the check is empty. Inside the job, the proposed scenario was that same check labelled new, and it passed before the work. So both conditions of `endIfAlreadyDone` held, and a job whose real work was never done was closed as "done by earlier work". The scenario reviewer flagged this twice ("the scenario tests the test tooling rather than behaviour"). Both times its objection was set aside as unanswerable, because a put-in feature check cannot be rewritten inside the job.

The root of the fault is the feature plan. The model picked a check that was already true for the job that owns it. Code accepted that check without testing it, and the already-done path then acted on it. The runner reported the result correctly: the feature asked for BDD tests and the step definitions were never written. So the runner should not be loosened to accept `already_done` here. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

## Proposed fix

Code fix, deterministic, in two parts:

1. **Already-done needs proof that the check was once red** (`alreadyDoneEvidence` in `server/src/jobs/featureJobs.ts`). Return evidence only when each of the job's planned checks has a result of `fail` in at least one earlier recorded check run (or in a run on the feature's base commit, if part 2 records one). A planned check that passed in every run, as "cucumber tests execution" did here from job 1 onward, cannot show the job was done by earlier work. In that case return null, so the job follows its normal path: the red gate sends the "new" scenario back as mislabelled, and the job then writes real scenarios and does the work. Test with this run's `check_runs` as a fixture: job 3's check passed after job 1 and after job 2, so the result must be null. Another fixture: a check that failed after job 1 and passed after job 2 must still give evidence.

2. **Catch empty planned checks when the plan is made** (feature plan approval). Before the plan is accepted, run the planned feature checks once on the base commit, using the same feature-check runner that makes `check_runs`, and record that as a run with `after_job: 0`. Any check labelled `new` that already passes there is an empty check. Turn the plan down with a plain reason naming the check ("it already passes before any work"), so the planner replaces it. That reuses the existing turn-down and retry path. This would have caught "cucumber tests execution" here: `bun run test` already succeeded on the starter kit, as the run after job 1 shows.

No prompt wording change is proposed. Both parts are mechanical checks on recorded results.
