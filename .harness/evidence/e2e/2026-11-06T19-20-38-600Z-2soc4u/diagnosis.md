# Diagnosis: run stopped at its first step because an earlier run's project was still in the test copy

## Where it went wrong
- The run stopped at its very first step, "create the project". Nothing of the app's feature path ran: no feature was started, no job was made, and the model was never called. [report.md "Where it stopped: in the project stage"; "Jobs: none"; jobs/ is empty; total 0.1 s]
- The only calls to the test server were the project request, answered 409 `name_taken`. [requests.jsonl line 1: POST /v1/projects, status 409, at 19:20:38.600Z]
- The owner's real server was only read (jobs and features lists) and stayed idle. [real-server.jsonl: two GETs, both 200; runner.log line 1]
- There is no feature.json in the run folder, because no feature was ever made. [ls of the run folder]

## Why
- The test copy already holds a project called `e2e-front-end-screen`. It is in the test home's projects file and its folder is on disk. [~/.phone-models-test/projects.json, second entry; ~/.phone-models-test/projects/e2e-front-end-screen, dated 6 Nov 14:44]
- It came from an earlier run today. A feature for that project was made at 14:44:05 and last changed at 15:22:31, state "paused". [~/.phone-models-test/features/db893b7a-....json: project, created_at, updated_at, state]. Its job file is dated 15:22. [~/.phone-models-test/jobs/291c76df-....json]
- The server refuses a name it already knows, ignoring upper and lower case. This is correct behaviour for the app. [server/src/jobs/createProject.ts:112-114]
- The runner always asks for a brand new project named after the feature and has no step for "it already exists": it makes one plain POST and fails on any refusal. [server/scripts/e2e-runner.ts:290]
- Nothing in the test-server script clears or reuses old data. Start, stop and restart only make missing folders, and only remove the pid file. `rmSync` is used on the pid file alone. [server/scripts/test-server.ts:120, 125-127, 238, 249]
- So the fault is neither in the app nor in the code of either script. It is how the test copy was prepared: it was left holding the previous run's project and paused feature, and the next run was started without a clean-up. Each name in the test features file can be used once per test home. [.harness/e2e/test-features.json: names e2e-front-end-screen, e2e-word-count, e2e-list-screen]

## Proposed fix
- Recommended (one-off clean-up of the test copy, no code change): with the test server stopped, move the old `e2e-front-end-screen` entry out of `~/.phone-models-test/projects.json`, its folder out of `~/.phone-models-test/projects/`, and its feature file and job file out of `features/` and `jobs/` (move them aside, do not delete). Then start the test server and run the same command again. Cost: a few minutes by hand and the old paused run's evidence is set aside. It proves itself when the rerun gets past the project step (requests.jsonl shows POST /v1/projects with 201 instead of 409) and the report shows jobs.
- Alternative (a code change, larger): make the runner, or a reset command in test-server.ts, clear the named project and its feature and jobs before each run, with a test that a second run of the same feature no longer gets 409. Cost: new code in the test tooling plus a test, and a risk of deleting something that is wanted.
