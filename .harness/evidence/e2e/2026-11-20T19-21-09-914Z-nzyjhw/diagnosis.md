# Diagnosis: run 2026-11-20T19-21-09-914Z-nzyjhw (e2e-front-end-screen)

## Where it went wrong

The app finished the feature. The feature reached state "done". Its final feature check run (after job 3, commit d80e9658) shows "3 of 3 feature checks pass". Two jobs were approved: job 1, "UI Layout", and job 3, "API Submission".

Job 2 ("Input State", 6bdb09c2) ended with the outcome `already_done`. Its red gate at 19:53:38 found that its only new scenario, "Input state tracks user input", already passed. The server then saw that the feature check run after job 1 (commit d07443ec) had passed the same check. It recorded this event: "Already done by earlier work … No commit was made and no sign-off is asked." The feature moved on to job 3.

The run failed at the very end, in the end-to-end runner's `finish()` (`server/scripts/e2e-runner.ts:622-626`). That code treats every job whose outcome is not `"approved"` as a failure, so it threw "the feature is done but job 6bdb09c2… is already_done". The owner's real server stayed idle the whole run, so this was not a stall.

## Why

The cause is a mismatch between the runner and the server, not a broken app or a bad model answer.

`already_done` is a designed, valid way for a job to end on the server:
- `featureStore.ts:131` lists it as an outcome.
- `featureJobs.ts:283-293` records it and moves the feature on "as after an approval".
- `featureRoutes.ts:679` advances the job index for `approved` or `already_done`.
- `featureHandoff.ts:91` describes it in the handoff.

The runner's pass rule was written before this outcome existed, and it only accepts `approved`. Any run where the planner splits off a job that earlier work already covered will fail in the same way, even when every feature check passes.

The job really was covered by earlier work. A plain browser text box already holds what the user types, so "typing shows the value" passed as soon as job 1 built the input. The model's job list did contain a job with nothing to check from outside: "add a state variable". The server handled that correctly, though, so the model's plan is not what stopped the run.

## Proposed fix

Code fix in the runner, `server/scripts/e2e-runner.ts` `finish()`:

1. Accept a feature job entry whose outcome is `"already_done"` as well as `"approved"`.
2. For such an entry, check what the server says instead of requiring `job.state === "approved"`. The job's events must include an `already_done` event, and the job must have made no commit of its own (no sign-off and no task commits).
3. Keep the pass strict elsewhere:
   - at least one job must be `approved`;
   - the latest feature check run must show all checks passing (here 3 of 3);
   - jobs that are stuck, not agreed or thrown away still fail.
4. Name the `already_done` jobs in the pass reason and in report.md, so they stay visible.
5. Add a focused runner test. It should cover a done feature with outcomes [approved, already_done, approved] and a final check run of 3/3, which should pass. It should also cover the same feature with a failing final check run, which should fail.

Optional later hardening, not needed for this run: the feature planner could drop or merge a job whose checks all pass on the current branch before the job is queued. The server already does this safely at the red gate, so it is not required.
