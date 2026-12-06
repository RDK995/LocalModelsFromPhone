# Diagnosis: run 2026-11-08T19-58-40-104Z-bc9ly9 (e2e-front-end-screen)

## Where it went wrong

The run failed at its very first step, 0.3 seconds in. The runner asked the test server (127.0.0.1:7799) to create a project named "e2e-front-end-screen" (`POST /v1/projects`), and the server refused with 409 `name_taken`: "A project named "e2e-front-end-screen" already exists." No feature was created, no job ran, and there is no git log. The owner's real server stayed idle the whole time, so this is not a busy-server stall.

## Why

This is a code problem in the test loop, not the model's answer. No model was called.

- The runner (`server/scripts/e2e-runner.ts`, `run()`, line ~301) always creates the project under the feature's own fixed name (`opts.feature.name`). `createProject` (`server/src/jobs/createProject.ts`, line ~113) correctly refuses a name already in the test home's `projects.json`.
- The project left over from an earlier run of this feature was still registered on the test server. Leftovers are only cleared by `test-server.ts move-aside`, and the driver only calls that from `steps.restart(feature, true)` (`server/scripts/e2e-driver.ts`, line ~398). In `e2e-driver-core.ts` `body()`, restart-with-move-aside happens only after a fix is built and reviewed, or on `--start-at build`.
- The driver's run step (`e2e-driver.ts` `steps.run`, line ~315) only checks that the test server is up (starting it if needed). It never clears an earlier project with the same name. So any run that does not follow a fix-and-restart collides with the last run's project: a fresh `start` at the run stage (as here, after the test server was restarted by hand without move-aside, commit 8a27dbbb), and also the second lap of features after a pass, when the loop comes back to a feature that already passed once.

## Proposed fix

Code fix, mechanical. Remove this whole class of failure by making every run start from a clean slate:

1. In `e2e-driver.ts` `steps.run`, before calling the runner, do the same as `restart(feature, true)`: stop the test server, `move-aside --project <feature>`, start it again, and check it is running. Fail the step (not finished, with the reason) if any of those fail. Move-aside already keeps everything (nothing is deleted), so this is safe. The later restart after a fix can stay or be folded into this.
2. Back-stop in `e2e-runner.ts`: when `POST /v1/projects` answers 409 `name_taken`, say so plainly in the report ("a project with this name was left over from an earlier run; the test server was not cleared") so it is not taken for an app failure.
3. Tests: a driver test where the run step is called twice for the same feature with no fix in between and the second run's test-server calls include `move-aside --project <feature>` before the runner starts; a runner test that a 409 `name_taken` gives the leftover-project wording.

No prompt change is needed.
