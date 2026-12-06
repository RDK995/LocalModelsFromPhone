# Diagnosis: run 2026-11-18T08-00-01-049Z-sjusmv (e2e-word-count)

## Where it went wrong

Nothing went wrong in the app. The feature finished in state "done". All 5 of its feature checks passed in the final check run after job 3 (commit e3bf3285). Jobs 1 and 3 were approved. Job 2 ("Implement basic word count tests", ad859644) ended with feature outcome `already_done`, and its job state is `approved`.

The run was failed by the end-to-end runner itself, in `finish()` (`server/scripts/e2e-runner.ts:622-623`). That code throws `RunFailed` for any feature job entry whose `outcome` is not exactly `"approved"`, so it rejected job 2's `already_done`.

The owner's real server stayed idle during the whole run, so a busy server played no part.

## Why

Job 1 used red/green test-first work, so it wrote `src/word-count.ts` and also `src/word-count.test.ts`. The check run after job 1 (commit 92257325) already passed job 2's two planned checks: "Verify basic test file existence" and "Verify basic tests pass". Those two checks had not passed in the base run. When job 2 started, its red gate found that both scenarios already passed. The server then ended the job as already done by earlier work. This is the deliberate FR216 (2) path (`server/src/jobs/jobs.ts` around line 2855, `onFeatureJobAlreadyDone` in `server/src/jobs/featureJobs.ts:282-297`). That path sets the job state to `approved`, makes no commit, records the feature outcome `already_done`, and moves the feature on, as `featureRoutes.ts:679` also does.

The runner's pass rule was never updated to know about this outcome, so it treats a correct, designed result as a failure. The cause is a mismatch in the code, not a bad model answer. The model's plan did overlap: job 1 already wrote the tests job 2 was meant to write. But the server handled that overlap correctly.

## Proposed fix

Code fix in the runner only: in `finish()` in `server/scripts/e2e-runner.ts`, accept a feature job entry whose `outcome` is `"approved"` or `"already_done"`. Keep the existing follow-up check that the job's own `state` is `"approved"`, which an already-done job meets. Optionally, for an `already_done` entry, also confirm that the job's events include an `already_done` event, so a wrong outcome label cannot slip through. Add a focused runner test: a done feature with one `already_done` job (state approved) and the other jobs approved must count as a pass. Keep the tests that a `stuck`, `not_agreed` or `thrown_away` entry fails the run.

No app or prompt change is needed.
