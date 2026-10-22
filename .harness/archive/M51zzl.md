## M51zzl — The six-job driver ends the try at once when a job is still live at its per-job limit, and the batch's full suite passes

Status: DONE

### Outcome

AC75 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). In try 1 the M51zm driver server/scripts/m51-live-jobs.ts reached its 75-minute per-job limit (JOB_LIMIT_MS :31, check :284-287 in runJob :203) with job 03 still live; it only left its wait loop and kept asking for jobs, which queued behind the live one, so 04-06 never ran. Now, at its per-job limit with the job not in a final state (ready for sign-off, stuck, not agreed, thrown away, stopped), the driver asks for no further job, records the try as failed with the job id, its state and the reason "job still live at the driver's limit", writes its results files (writeResults :303-304) and exits non-zero at once (today main exits 0 at :405). Proved by automated tests of the driver against a fake server (server/scripts/m51-live-jobs.test.ts). Test tooling within AC72; AC72 itself is not changed. Also the end-of-batch full suite for M51zzj-M51zzl (owner instruction 2026-10-18), run as foreground groups, never in the background (~16 min exceeds the 10-min shell cap). No live action. Third of three milestones from that decision; after it is DONE, M51zzi try 2 runs under the existing stage OK. Signals counted for this part: none named (one script file and its test, 2-3 worker tasks); not split.

Owns: none owned. Traces to: AC75.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzl.md — RECORDED: NEW-live-job-driver observed (C4 as context), 2 edges, 2/2 files attributed; 1 claim mismatch (claimed C16 but no server/src/jobs/ files changed; driver under server/scripts/ recorded as unclaimed NEW-live-job-driver).

### Acceptance Criteria

- [x] **M51zzl-AC1**: Automated tests of `server/scripts/m51-live-jobs.ts` against a fake server, run without the live Mac, prove that when the driver reaches its per-job limit and the job is not in a final state (*ready for sign-off*, *stuck*, *not agreed*, *thrown away*, *stopped*), it asks for no further job, records the try as failed with the job id, its state and the reason "job still live at the driver's limit", writes its results files and exits non-zero at once.
- [x] **M51zzl-AC2**: The existing driver tests (`server/scripts/m51-live-jobs.test.ts`) still pass, so a job that reaches a final state before the limit is handled as before.
- [x] **M51zzl-AC3**: End of batch (M51zzj-M51zzl): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background), and the mobile suite passes if any batch milestone changed mobile files.

### Baseline

9a8a07e on m51zzl-driver-ends-try

### Evidence

- M51zzl-AC1: server/scripts/m51-live-jobs.test.ts new CLI test 'through the real CLI: asks for no second job, records the try failed, writes results and exits 1 promptly' (fake Bun.serve, --job-limit-ms 300): exit 1, exactly one POST /v1/jobs, results.json try_failed = {job a-first, job_id fake-job-1, state working, reason "job still live at the driver's limit"}, one jobs entry timed_out true with that error, results.md has reason + job id, records/a-first.json written, elapsed < 5.3 s; in-process test via runAllWithOutcome/runAll same POST count and tryFailed; red before change (worker); focused 19/0 + typecheck 0 re-run by verifier (.harness/evidence/M51zzl-T1-verifier.log); commit 9abd480. Final-state set FINAL_STATES = ready_for_sign_off, stuck, not_agreed, thrown_away, stopped (code; only 'working' exercised by test)
- M51zzl-AC2: Existing 17 driver tests unchanged (test-file diff additions only, plus one import line) and passing: 19 pass / 0 fail incl. 2 new (.harness/evidence/M51zzl-T1-verifier.log); commit 9abd480
- M51zzl-AC3: 132 server test files in 17 foreground groups (perl alarm 570), every group exit 0, 1461 pass / 0 fail; file list = union of groups; typecheck 0 (.harness/evidence/M51zzl/full-suite-summary.md, group-NN.log); verifier re-ran group 00 (contains m51-live-jobs test) 155/0 exit 0 and typecheck 0 (.harness/evidence/M51zzl-T2-verifier.log); no mobile files changed in the batch (git diff --name-only 03d7a0a 9abd480: server/ and .harness/ only) so mobile suite not required; commit 7e16b66
- T1 — AC1/AC2 driver fix        Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (commit 9abd480)
- T2 — AC3 full suite            Cheap, attempt 1, PASS (commit 7e16b66)

### Validation

- Focused: cd server && bun test scripts/m51-live-jobs.test.ts && bun run typecheck — 19 pass / 0 fail, exit 0 (.harness/evidence/M51zzl-T1-verifier.log)
- End of batch: cd server && perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzl/group-files-NN) for NN=00..16, foreground — 1461 pass / 0 fail, every group exit 0; typecheck 0 (.harness/evidence/M51zzl/full-suite-summary.md); mobile suite not required (no mobile files changed in M51zzj-M51zzl)

### Review

- Cycle 1 (2026-10-21): PASS, tier Mid (sonnet, HIGHEST_TASK_TIER_MID), whole milestone 9a8a07e..33ac9c8, every criterion graded: AC1-AC3 PASS; findings 0/0/0; reviewer re-ran driver test 19/0 + typecheck 0; AC3 from recorded 17-group full-suite evidence (1461/0), 132 test files spot-checked, mobile suite correctly skipped. Report: none (PASS).

### Review Cycles

0

### Follow-ups

- CLI test proves no further POST /v1/jobs but does not assert GET /v1/projects count unchanged; only state 'working' is exercised at the limit (other non-final states by code reading) — verifier note, not a criterion gap
- milestones.md remains ~1950 lines after archiving M51zzj: almost all of it is 141 archived stubs; further shrinking needs a template-level decision (e.g. a compact stub index), not more archiving
- Planning note: Planned 2026-10-21 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). Size/shape: 3 criteria (run it); shape OK.
- Ordering: inserted after M51zzi try 1 and before M51zzi try 2 by the owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b: M51zzj (AC73, FR78 amended: review replies capped at 2 048 tokens, every re-ask carries a fixed reply-only reminder and a different fixed seed, a cut-off reply re-asked once; offline replay of try 1 job 03) -> M51zzk (AC74, FR87: 30-minute setup time limit, owner-wait excluded, swap time counted) -> M51zzl (AC75: the M51zm driver ends the try at once when a job is still live at its per-job limit; end-of-batch full suite) -> M51zzi try 2 under the existing stage OK (M51zzi-AC1, no cap on tries; AC72 unchanged) -> M52. Split on MULTIPLE_OUTCOMES (the review fix, the setup limit and the driver fix are each independently demonstrable through their own entry point) and on file/subsystem seams (review calls in server/src/jobs/jobs.ts :2495-2720; setup chain writeAndProveChecks :1146-1451; driver server/scripts/m51-live-jobs.ts). FR78 ownership moves here from M51y (DONE before this amendment), as FR67 moved from M51zzb to M51zzd. No live action in any of the three; the full server suite runs once at the end of the batch (owner instruction 2026-10-18), in foreground groups, never in the background (~16 min > the 10-min shell cap). Same shape as M51zzd -> M51zze/f.

