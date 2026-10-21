TASK — M51zzl T1 (Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: ordinary change to one script and its test)

Goal:
When the M51 six-job driver (server/scripts/m51-live-jobs.ts) reaches its per-job limit and the job is not in a final
state, the driver asks for no further job, records the try as failed with the job id, its state and the reason
"job still live at the driver's limit", writes its results files and exits non-zero at once. Proved by an automated
test against a fake server, through the script's real CLI entry point.

Relevant Requirements:
.harness/requirements.md AC75 (lines ~1377-1384). Milestone M51zzl in .harness/milestones.md.

Acceptance Criteria:
- AC1: tests of server/scripts/m51-live-jobs.ts against a fake server, without the live Mac, prove that when the driver
  reaches its per-job limit and the job is not in a final state (ready_for_sign_off, stuck, not_agreed, thrown_away,
  stopped), it asks for no further job, records the try as failed with the job id, its state and the reason
  "job still live at the driver's limit", writes its results files and exits non-zero at once.
- AC2: the existing tests in server/scripts/m51-live-jobs.test.ts still pass unchanged (a job reaching a final state
  before the limit is handled as before).

Background (today's code, verify yourself):
- JOB_LIMIT_MS (:31); runJob (:203) sets timedOut=true and breaks when Date.now()-t0 > jobLimitMs (:284-287). The loop
  already breaks first on END_STATES (:36), so timedOut implies the job is still live. Leave END_STATES as it is.
- runAll (:292) then just records the result and carries on to the next spec, which POSTs /v1/jobs again and queues
  behind the live job. That is the bug (M51zzi try 1: job 03 live at 75 min, 04-06 never ran).
- main (:382-409) always exits 0 after a finished run; 2 on a tool error.

Required design (keep to it):
1. Export a constant LIVE_AT_LIMIT_REASON = "job still live at the driver's limit".
2. In runAll, when runJob returns timedOut with a job state not in {ready_for_sign_off, stuck, not_agreed, thrown_away,
   stopped}: write records/<job>.json as today; push that job's JobResult with timed_out true, error = LIVE_AT_LIMIT_REASON,
   met_expectation false; log a FAILED line; then stop the loop — make NO further API call (no ensureProject, no
   POST /v1/jobs) for the remaining specs. Do not add not_run rows for the remaining specs.
3. Record the try as failed: results.json gains a top-level field
   "try_failed": { "job": <spec job>, "job_id": <server job id>, "state": <job state>, "reason": LIVE_AT_LIMIT_REASON }
   (null / absent when the try did not fail this way — choose null and always write it), and results.md gains one line
   naming the job, its job id, its state and the reason. Write both files before runAll returns.
4. Let main learn of it without changing runAll's existing return contract for existing callers: e.g. export a
   runAllWithOutcome (or return an object from a new function) and keep runAll returning JobResult[]; your choice, but
   the existing tests must compile and pass unchanged.
5. main exits 1 when the try failed this way (2 stays the tool-error code, 0 otherwise). Print a line saying so.
6. Add a CLI flag --job-limit-ms <n> (passed as jobLimitMs) so the real entry point can be tested with a short limit.
7. Update the file's header comment: Usage (the new flag) and the Exit line (0 / 1 try failed, job live at the limit / 2).

Test (add to server/scripts/m51-live-jobs.test.ts, do not edit existing tests):
- Fake server: a tiny Bun.serve on port 0 implementing just GET /v1/projects (both m51-ts and m51-py present), POST
  /v1/jobs (201, id) and GET /v1/jobs/{id} (always state "working", stage e.g. "planning", waiting_for null), counting
  every request by method+path.
- Two specs in a temp jobs dir (e.g. a-first, b-second). Spawn the real script with Bun.spawn:
  bun run scripts/m51-live-jobs.ts --base-url <fake> --token t --jobs-dir <dir> --out-dir <out> --poll-ms 20 --job-limit-ms 300
  (cwd server/). Assert: exit code is non-zero (1); exactly one POST /v1/jobs was made; results.json has try_failed with
  the first spec's job, the fake job id, state "working" and the exact reason; jobs has exactly one entry with
  timed_out true and that error; results.md contains the reason and the job id; records/<first>.json exists; the
  process ended promptly (e.g. well under 5 s after the limit — no waiting for the second job).
- Also one in-process check through runAll (or your new function) with the same fake server proving the same request
  count and try_failed content (optional but preferred).
- Red first: run the new test against today's code and see it fail before implementing.

Relevant Files:
- server/scripts/m51-live-jobs.ts
- server/scripts/m51-live-jobs.test.ts

Files Allowed To Change:
- server/scripts/m51-live-jobs.ts
- server/scripts/m51-live-jobs.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour (driver-failure / holdingQueue path, answers,
  approvals, package / library-step / task-question handling stay as they are).
- Do not introduce dependencies. Do not weaken or edit existing tests.
- No live action: do not contact the real server on 127.0.0.1:7789 or the live Mac; do not run the full suite.
- Never git stash, never commit (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-live-jobs.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, exit statuses)
- Unresolved issues
