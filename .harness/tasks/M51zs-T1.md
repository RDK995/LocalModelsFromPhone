TASK M51zs-T1 — the owner's one consented restart of com.harness.server onto the current code, read-only readiness, then launch the six prepared jobs ONCE (detached) into .harness/evidence/M51zs/

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "live Mac operation with one owner-consented restart and one detached driver launch; not mechanical; a wrong move spends the owner's consent (same tier as M51-T48/T49 and M51zr-T3)".

Context:
- Owner OK (2026-10-19, verbatim in .harness/milestones.md, M51zs Evidence): "Yes, run all six (Recommended)" — covers EXACTLY ONE `launchctl kickstart` of com.harness.server onto the current code plus ONE run of the six prepared jobs. No retry of anything, ever.
- com.harness.server is a launchd agent running `bun src/index.ts` from THIS working tree (/Users/ryankenny/Projects/CodingHarnessv2/server), so a restart loads the checked-out HEAD. Branch m51zs-six-job-rerun; HEAD 587a3ee (carries M51zq + M51zt code; last code commit is M51zt's).
- This repeats run 9 exactly. Precedent packets — read them first and repeat their steps: .harness/tasks/M51-T48.md (restart + readiness), .harness/tasks/M51-T49.md (driver launch), and their evidence in .harness/evidence/M51/run9/{readiness.log,pre-run-readiness.log,live-run.log}. Also .harness/tasks/M51zr-T3.md (try 2 of job 06) and .harness/evidence/M51zr/try2/{pre-restart.log,restart.log,readiness.log}.
- Jobs already on the server (earlier runs, M51zn, M51zr tries 1-2) are stuck, thrown_away or ready_for_sign_off and stay untouched; those states do not hold the one-job queue (server/src/jobs/jobQueue.ts holdsQueue — quote the line in pre-restart.log).
- Specs: .harness/evidence/M51/jobs/ (01-ts-farewell, 02-ts-greet-title, 03-ts-greet-hi-impossible, 04-py-farewell, 05-py-greet-shout, 06-py-greet-default). Driver: server/scripts/m51-live-jobs.ts (usage in its header). It acts as the scripted owner and reuses the fixture projects m51-ts and m51-py.
- Evidence dir: .harness/evidence/M51zs/ (create it; it must not already contain live-run.log). Never touch any other .harness/evidence/ directory.

Do, in order:
1. Pre-check (read-only), written timestamped to .harness/evidence/M51zs/pre-restart.log:
   a. `git -C /Users/ryankenny/Projects/CodingHarnessv2 status --porcelain` lists nothing outside `.harness/`; record `git rev-parse HEAD` and its commit time (`git log -1 --format=%cI`).
   b. `pgrep -fl m51-live-jobs` prints nothing, and .harness/evidence/M51zs/live-run.log does not exist.
   c. Current server pid and start time (`launchctl print gui/$(id -u)/com.harness.server` pid and runs lines; `ps -o lstart= -p <pid>`).
   d. Authenticated GET http://127.0.0.1:7789/v1/jobs (bearer token from ~/.phone-models/token; curl --max-time 30; never print the token). Save the body to .harness/evidence/M51zs/jobs-before.json; record counts by state. No job may be running, queued, clarifying, waiting_for_you, interrupted or stopped.
   e. `curl -s --max-time 10 127.0.0.1:11434/api/ps` (loaded models).
   If ANY check fails, STOP and return BLOCKED without restarting.
2. Restart ONCE: `launchctl kickstart -k gui/$(id -u)/com.harness.server`. Record the exact time (UTC ISO). Never run it a second time whatever happens; if the server does not come back, record it and return FAIL.
3. Wait with ONE bounded command (no shell while/until loop — a hook refuses those): `curl -s -o /dev/null -w '%{http_code}\n' --retry 24 --retry-delay 5 --retry-connrefused --retry-all-errors --max-time 5 -H "Authorization: Bearer $(cat ~/.phone-models/token)" http://127.0.0.1:7789/v1/state`. Write old pid/start -> new pid/start, launchd runs before/after, restart time to .harness/evidence/M51zs/restart.log.
4. Readiness (read-only), from the repo root:
   `bash -c 'M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > .harness/evidence/M51zs/readiness.log 2>&1; echo $? > .harness/evidence/M51zs/readiness.exit'`
   Then append to readiness.log, in OK/FAIL line style: (a) content of ~/.phone-models/job-model.json, asserting model qwen3-coder-next:latest, num_ctx 32768, review_model "qwen3.8:27b" (FR81/FR82); (b) `ollama list` lines for qwen3-coder-next:latest and qwen3.8:27b (both present); (c) Ollama version (pinned 0.32.14); (d) HEAD sha and that the new server start time is after the HEAD commit time; (e) post-restart GET /v1/jobs state counts (expected the same as before).
   If readiness exit is non-zero or any appended check FAILs, record it and return FAIL — do NOT launch, do NOT restart again.
5. Launch the driver ONCE, detached so it outlives your session, from /Users/ryankenny/Projects/CodingHarnessv2/server, under bash so the exit status is captured (same flags as run 9, all six jobs, no --only):
   `nohup bash -c 'PHONE_MODELS_TOKEN_FILE=$HOME/.phone-models/token bun run scripts/m51-live-jobs.ts --jobs-dir ../.harness/evidence/M51/jobs --out-dir ../.harness/evidence/M51zs > ../.harness/evidence/M51zs/live-run.log 2>&1; echo $? > ../.harness/evidence/M51zs/live-run.exit' >/dev/null 2>&1 &` then `disown`.
   (Check the flags against the header of server/scripts/m51-live-jobs.ts first.) Record the launch time (UTC ISO) in .harness/evidence/M51zs/launch.log.
6. Within about 60 s (one bounded check, e.g. `sleep 30` inside the same command if allowed, otherwise a single bounded curl --retry), confirm the driver is alive (`pgrep -fl m51-live-jobs`, record pid(s) in launch.log and in .harness/evidence/M51zs/driver.pid) and live-run.log shows the first job "asked for" with its id. Append to launch.log one authenticated GET /v1/jobs/<first id> summary line (state, waiting_for, event count, last event kind/time). If the driver died, record live-run.log's tail and live-run.exit and return FAIL — do not start it again.

Do NOT wait for the run to finish (about 35 minutes). Do NOT sign off, approve, answer, cancel, stop, throw away or delete any job. Do NOT restart the server or Ollama a second time. Do NOT start the driver a second time under any circumstance.

Relevant Requirements: AC59, AC52, FR81, FR82 (.harness/requirements.md); M51zs-AC1, M51zs-AC2.

Acceptance Criteria:
- M51zs-AC1 (readiness half): exactly one kickstart; new pid differs and started after the HEAD commit time; readiness.exit 0 and no FAIL line in readiness.log; job model qwen3-coder-next:latest num_ctx 32768, review model qwen3.8:27b, Ollama 0.32.14.
- M51zs-AC2 (launch half): the six-job driver launched once through the server API with the run-9 specs, alive, first job id recorded.

Relevant Files:
- server/scripts/m51-readiness.sh, server/scripts/m51-live-jobs.ts, server/src/jobs/jobQueue.ts (read only), .harness/evidence/M51/jobs/*.json (read only).

Files Allowed To Change:
- .harness/evidence/M51zs/{pre-restart.log,jobs-before.json,restart.log,readiness.log,readiness.exit,launch.log,driver.pid,live-run.log,live-run.exit} (new) and, as the driver writes them, .harness/evidence/M51zs/{results.json,results.md,records/*.json}.
- Outside the repo: the com.harness.server process (one restart); fixture projects m51-ts / m51-py and the server's job records through the driver's normal operation.

Constraints:
- No source, test, config or spec changes; do not edit ~/.phone-models/*. No git commit, stash, push. Never print the token. curl --max-time on every HTTP call. No shell while/until loops or long sleeps. Do not run the server test suite.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zs && test "$(cat readiness.exit)" = 0 && ! grep -q "^FAIL" readiness.log && test -s restart.log && grep "asked for" live-run.log && pgrep -fl m51-live-jobs'

Return:
- Summary (pre-check counts, old pid -> new pid, restart time, number of kickstart calls made, readiness result, launch time, driver pid, first job id and state line)
- Files changed
- Tests run
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
