TASK M51zzi-T5b — try 2: launch the six-job driver ONCE (detached) onto the server restarted in T5. NO restart.

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "live detached driver launch under the owner OK; a wrong move spends the try".

Context:
- Packet .harness/tasks/M51zzi-T5.md (read it) did steps 1-4 of try 2: one kickstart at 2026-10-22T06:50:15Z (pid 16702 -> 7644). Readiness exit 1 with one FAIL line, started-after-head, caused only by an orchestrator .harness-only commit 7d59364 landing 5 s after the restart. The orchestrator has judged it: `git diff --name-only b63a3ec 7d59364` lists only .harness/archive/M51zzk.md and .harness/milestones.md, and nothing outside .harness/ changed since 364c741, so the server (started 07:50:15+01:00, after b63a3ec 07:49:46+01:00) runs code identical to HEAD. Every other readiness check is OK. Launch is authorised; the restart for try 2 is spent and must NOT be repeated.
- OWNER PERMISSION FOR THIS LAUNCH (2026-10-22, recorded verbatim in .harness/milestones.md "## M51zzi" ### Evidence, entry "M51zzi BLOCKED lifted 2026-10-22 (implement session) after try 2 readiness race", commit 6014253). The owner was told the readiness check failed only on the started-after-head timing race, that the server runs exactly the latest code, and that no jobs exist. Question asked (verbatim): "Try 2 is ready but hasn't started. I restarted the server on the Mac as agreed. Then a safety check failed, but only because I saved some notes 5 seconds after the restart. The check compares times, so it thought the server might be running older code than the latest. The notes don't touch the code at all, and I've checked that the server is running exactly the latest code. Because the check said fail, I won't start the jobs without you. No jobs were created and the queue is empty. What should I do?" Owner's answer (verbatim): "Start the jobs now (Recommended)". Option shown: "Run all six on the server as it is now. About 45 minutes to an hour and a half. No second restart, and nothing else changes." This explicitly authorises launching the driver onto the server started 2026-10-22T06:50:15Z (pid 7644) despite the race-only readiness FAIL in .harness/evidence/M51zzi/try2/readiness.log. It does NOT authorise a second restart.
- Do not commit anything. The orchestrator will not commit while you run.

Do, in order:
1. Read-only checks: `pgrep -fl m51-live-jobs` prints nothing; .harness/evidence/M51zzi/try2/live-run.log does not exist; launchctl print shows com.harness.server pid 7644 still. Authenticated GET /v1/jobs (token from ~/.phone-models/token, curl --max-time 30, never print it): no job running, queued, clarifying, waiting_for_you, interrupted or stopped. If any check fails, STOP and return BLOCKED.
2. Steps 5 and 6 of .harness/tasks/M51zzi-T5.md exactly (driver launched ONCE, detached, all six jobs, no --only, default job limit; launch.log, driver.pid; wait up to ~60 s with ONE python3 one-shot; confirm alive and first job "asked for"; one GET summary line for the first job).
3. Append to .harness/evidence/M51zzi/try2/readiness.log one line beginning `JUDGED` quoting: the diff b63a3ec..HEAD file list (`git diff --name-only b63a3ec HEAD`), and `git diff --name-only 364c741 HEAD -- . ':!.harness'` (expected empty), stating server code identical to HEAD.

Do NOT restart the server or Ollama. Do NOT start the driver a second time. Do NOT sign off, approve, answer, cancel, stop, throw away or delete any job. Do not wait for the run to finish.

Relevant Requirements: M51zzi-AC1, M51zzi-AC2 (.harness/milestones.md "## M51zzi").

Acceptance Criteria:
- Driver launched exactly once, alive, first job id recorded in launch.log; driver.pid one integer.
- readiness.log has the JUDGED line.

Files Allowed To Change:
- .harness/evidence/M51zzi/try2/{launch.log,driver.pid,live-run.log,live-run.exit,readiness.log} and, as the driver writes them, .harness/evidence/M51zzi/try2/{results.json,results.md,records/*.json}.
- Outside the repo: fixture projects m51-ts / m51-py and server job records through the driver's normal operation.

Constraints:
- No source, test, config or spec changes; no git commit, stash, push. Never print the token. curl --max-time on every HTTP call. No shell sleep/while/until. Do not run any test suite.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try2 && grep -q "^JUDGED" readiness.log && test -s driver.pid && grep "asked for" live-run.log && pgrep -fl m51-live-jobs'

Return: the worker Return contract. Summary must state launch time, driver pid, first job id and its state line.
