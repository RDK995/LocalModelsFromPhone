## M63zk — The runner stops a run as failed with the server's reason at every failure the loop names, never retries, and waits while the owner's real server is busy

Status: DONE

### Outcome

FR136 (AC133 rest), deepening M63zj's runner. Signals: none (the runner script plus a small read-only real-server probe; about 1-3 production files, 3-4 worker tasks). The run is a fail, and stops, when the feature or a job becomes *paused*, *stuck* or *stopped*, when a route the runner needs refuses, when the plan has a job with no checks ("plan has a job with no checks", plan not approved), or when nothing in the feature's or current job's record changes for 45 minutes; the runner never taps try again, re-plan, skip or stop and never edits the project by hand; every failing run still writes its full run folder. Before a run starts the runner checks, read-only, whether the owner's real server has a job or feature step running; if so it waits and says so in its log, and a run during which the real server became busy says so in its report. Reading the real server needs its token: read it, never write it, and send GETs only. Note (2026-11-06 07:18Z) the real server's a32f6a77 was in *planning* after the owner's re-plan the rest, so the busy check matters from the first live round. Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR136. Traces to: FR136, FR135, FR106, FR75, AC133.

### Architecture

C9, C4, C16

### As-Built

.harness/as-built/M63zk.md - RECORDED: 3 of 9 files attributed to C9, 2 edges observed, 2 claim mismatches (C4 claimed but no changed file constitutes it - the runner only calls C4 routes over HTTP; C16 claimed but no changed file constitutes it).

### Acceptance Criteria

- [x] **M63zk-AC1**: Tests with a stubbed model show the runner end a run as failed, recording where it stopped and the server's reason, when the feature becomes *paused*, *stuck* or *stopped* and when the current job becomes *paused*, *stuck* or *stopped* (FR135, AC133).
- [x] **M63zk-AC2**: Tests show the runner end a run as failed at a plan with a job with no checks ("plan has a job with no checks", the plan not approved), at a route that refuses, and when nothing in the feature's or current job's record changes for 45 minutes (time made short in the test) (FR135, AC133).
- [x] **M63zk-AC3**: Tests show that on every failing run the request log holds no try again, re-plan, skip or stop request and no change to the project made by the runner, and the run folder still holds the report, records, log and git log (FR135, FR136, AC133).
- [x] **M63zk-AC4**: Tests against a fake real server show the runner, before a run, send it GET requests only, wait while it reports a running job or feature step and say so in its log, start once it is idle, and write in the report when the fake real server became busy during the run (FR136, AC133).

### Baseline

5877d67dd033fda2371371d699d034915543e56d on m63zk-runner-failure-stops

### Evidence

- M63zk-T1 (failure stops) - Mid (sonnet) attempt 3 PASS: verifier exit 0, `bun test scripts/e2e-runner-failures.test.ts scripts/e2e-runner.test.ts && bun run typecheck` 16 pass 0 fail + tsc clean; files allowed (e2e-runner.ts, new e2e-runner-failures.test.ts), no existing test edited, Tests Weakened NO. AC1 at e2e-runner-failures.test.ts:218 (failureFor unit, six combinations; feature stuck and job paused do not exist as server states - shared/api.ts:423, jobStore.ts:20 - so unit-only), :232 feature paused (pause_reason in reason), :244 feature stopped, :255 job stuck (stuck reason, job named in Where it stopped), :268 job stopped. AC2 at :282 stall (stallMs 1500, held model), :291 refused route (401), :299 plan with a job with no checks (stand-in phone-route server: the real server pauses such a plan itself) with no plan/approve request. AC3 helper expectFailedRunFolder :183-213 called by all seven failing runs: no try-again/re-plan/skip/stop request, every request a phone route, project git status clean and git log equal to git-log.txt, report/requests/git-log present. Red .harness/evidence/M63zk-T1-red.log. Evidence .harness/evidence/M63zk-T1-verifier.log. Commit acaccc56.
- M63zk-T2 (real-server busy check) - Mid (sonnet) attempt 3 PASS: verifier exit 0, `bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner.test.ts && bun run typecheck` 20 pass 0 fail + tsc clean; files allowed (e2e-runner.ts, new e2e-runner-busy.test.ts), existing tests unchanged, Tests Weakened NO. AC4 in e2e-runner-busy.test.ts: realServerBusy unit :195-204; GET only :220 (and :269), token from file with content and mtime unchanged :221-223; runner.log waiting-then-starting :226-229; first requests.jsonl entry after last busy answer :231-235, real-server GETs absent from requests.jsonl :237, real-server.jsonl all GET :238-244; stayed idle report line :248; became busy during the run test :254-279 (line :272-273); unreachable --real-url plain FAIL, full run folder, no test-server request :281-297 (AC3 for this failing run). Red .harness/evidence/M63zk-T2-red.log (import failure: realServerBusy absent). Evidence .harness/evidence/M63zk-T2-verifier.log. Commit 03b9cb0d.
- Task ladder: T1 Mid (sonnet) attempt 3 PASS (acaccc56); T2 Mid (sonnet) attempt 3 PASS (03b9cb0d).

### Validation

- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner.test.ts && bun run typecheck` (focused tests only (owner 2026-10-18); the full server suite runs once at the end of the batch (M63zl-AC4). Tests start their own stubbed-model test server and a fake real server on free loopback ports with temp homes, temp token files and temp run folders; they never contact 127.0.0.1:7789 or read ~/.phone-models/token.) Evidence: .harness/evidence/M63zk-T1-verifier.log, .harness/evidence/M63zk-T2-verifier.log.

### Review

- Cycle 1 (2026-11-06): PASS, tier Mid, model sonnet, reason HIGHEST_TASK_MID, scope FULL, diff 5877d67d..a9db9298. AC1-AC4 PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. Reviewer re-ran e2e-runner-busy, e2e-runner-failures, e2e-runner and test-server tests (27 pass, 0 fail) and typecheck (clean); real server not contacted; new test files checked via the passing run and recorded line references, not read in full.

### Review Cycles

0

### Follow-ups

- Size/shape check at pickup: 4 criteria (run it); shape OK (runner CLI over HTTP against a stubbed-model test server and a fake real server). Signals: none.
- Archived M63zi at the open of M63zk (3268 -> 3216 lines). milestones.md stays above 400: the rest is archived stubs or protected (M63zj most recently settled, M63zk-M63zm open, M64 BLOCKED).
- M63zk-T1: FR135 names paused, stuck and stopped for both the feature and a job, but the server has no feature 'stuck' and no job 'paused' state; the runner treats all six as failures and those two are unit-tested only.
- M63zk-T1: the plan-with-no-checks run is tested against a stand-in phone-route server, because the real server pauses a feature whose plan has a job with no checks before plan approval.
- M63zk-T2 decision: the real-server busy check is opt-in (--real-url, --real-token-file); without them the runner contacts only --base-url, so existing CLI tests can never reach 127.0.0.1:7789. The loop routine (M63zl) must pass both flags.
- M63zk-T2: the pre-run wait is bounded by the run's time ceiling (maxMs): a real server busy past it ends the run as FAIL ('the owner's real server stayed busy (...) past the run's time ceiling') with the full run folder. FR136 names no ceiling; reviewer/owner may prefer an unbounded wait.
- M63zk-T2: a failed look at the real server during the run is noted only in runner.log, not the report; the report's busy-during line checks format but not that the busy time falls after run start; e2e-runner-busy.test.ts:239 compares real-server.jsonl length loosely (>= seen - 2).
- M63zk-T2: red evidence is an import failure (realServerBusy absent), not behavioural failures of each AC4 test.
- Size/shape: 4 criteria (run it); shape OK (the runner over HTTP against a stubbed-model server and a fake real server). Signals: none.
- Ordering: Planned 2026-11-06 after requirements commit bd728997 (FR134-FR138, AC132-AC135, AC105 amended: the M64 phone run waits until the automatic loop's end condition is met). Inserted before M64 after M63zh (suffixed, not renumbered). Order M63zi (test server on its own loopback port, token and folders; FR134, AC132) -> M63zj (runner plays the owner on one feature to a pass with a stubbed model and leaves the run folder; FR135, AC133 pass part) -> M63zk (runner's failure stops, never-retry rule and the busy check on the real server; FR136, AC133 rest) -> M63zl (routine, test features file, stubbed dry run with round log and diagnosis; FR137, FR138, AC134; end-of-batch server typecheck and full suite, AC135 part) -> M63zm (one live round with the real model on feature (a), AC135) -> any fix milestones the loop's later rounds plan (FR137 step 4, each planned when the owner says yes) -> M64 (one final phone run, AC105). The test server comes first because every later slice runs against it and its isolation from the owner's data is the property most costly to get wrong; the runner's pass path then proves the HTTP walk end to end before failure handling deepens it; the routine needs a working runner for its dry run; the live round is last and proof only.

