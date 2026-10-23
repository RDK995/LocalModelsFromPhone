TASK M51zzi-T25 — try 7: one restart of com.harness.server onto the current code, read-only readiness, then launch the six prepared jobs ONCE (detached) into .harness/evidence/M51zzi/try7/

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "live Mac operation with one owner-consented restart and one detached driver launch; not mechanical; a wrong move spends the owner's consent (same tier as M51zzf-T1, M51zzh-T1)".

Context:
- Owner OK (2026-10-21, verbatim in .harness/milestones.md section "## M51zzi", Evidence, M51zzi-AC1): "Yes, go ahead (Recommended)" — covers every try of M51zzi, each try = EXACTLY ONE `launchctl kickstart` of com.harness.server onto the current code plus ONE run of the six prepared jobs. This task is try 7. Tries 1-6 failed. Try 6 (server code f0429b4) failed 5/6 (job 06 stuck at scenario proposal after 3 rejections) and was diagnosed GAP_WITHIN_REQUIREMENTS (T24, .harness/evidence/M51zzi/try6/diagnosis.md); per M51zzi-AC3 the fix was made as the planned, checked and reviewed milestone M51zzp (DONE 3f4535a: a rejected scenario proposal shows a way through - reword-only with an example when the library step would leave no new step, every matched step named, earlier reasons of the round kept and repeats flagged; review cycle 1 PASS; full suite 1497/0). No new owner OK is required for try 7; the existing AC1 OK covers it ("no cap on tries"). Exactly ONE kickstart in this task.
- com.harness.server is a launchd agent running `bun src/index.ts` from THIS working tree (/Users/ryankenny/Projects/CodingHarnessv2/server), so a restart loads the checked-out HEAD. Branch m51zzi-try7, created from 3f4535a (M51zzp DONE; server code = 3f4535a; every commit after 3f4535a on this branch touches .harness/ only). The server was last restarted for M51zzi in try 6 (2026-10-22T19:32:59Z, pid 90638, launchd runs 22) onto f0429b4, i.e. it is NOT yet running M51zzp's code; read the current pid, runs count and start time yourself (it may have been restarted since).
- NO COMMIT may land in this repository between your restart and your readiness check (try 2's readiness failed only on that race; the orchestrator's planning commit for try 7 lands BEFORE you start). The orchestrator commits nothing while you run. If started-after-head still FAILs, append a JUDGED line with the output of `git log -1 --format='%H %cI'` and `git diff --name-only 3f4535a HEAD -- . ':!.harness'`; if that diff is empty and started-after-head is the ONLY FAIL, record it and STILL DO NOT LAUNCH: return FAIL (the orchestrator decides).
- Precedent, repeat exactly: .harness/tasks/M51zzf-T1.md (six-job launch) and its evidence .harness/evidence/M51zzf/{pre-restart.log,restart.log,readiness.log,readiness.exit,launch.log,driver.pid}; and .harness/tasks/M51zzi-T21.md with .harness/evidence/M51zzi/try6/* (try 6, the latest six-job try). Read them first; read only, modify nothing there.
- A repository hook refuses any shell command containing `sleep N` or shell while/until loops. For waits use ONE bounded `curl --retry ... --retry-connrefused --retry-all-errors` command, or a python3 one-shot (`python3 -c 'import time; time.sleep(30)'` style, inside a single foreground command).
- Jobs already on the server (about 125 or more expected, all terminal: stuck, thrown_away or ready_for_sign_off; try 6 ended with nothing holding the queue) stay untouched; they do not hold the one-job queue (server/src/jobs/jobQueue.ts holdsQueue — quote the line in pre-restart.log).
- Specs: .harness/evidence/M51/jobs/ (01-ts-farewell, 02-ts-greet-title, 03-ts-greet-hi-impossible, 04-py-farewell, 05-py-greet-shout, 06-py-greet-default). Driver: server/scripts/m51-live-jobs.ts (usage in its header); it acts as the scripted owner (approves any sent-back proposal) and reuses fixture projects m51-ts and m51-py.
- Evidence dir: .harness/evidence/M51zzi/try7/ (create it). Never touch any other .harness/evidence/ directory, including try1/ to try6/ (read only).

Do, in order:
1. Pre-check (read-only), timestamped, to .harness/evidence/M51zzi/try7/pre-restart.log:
   a. `git -C /Users/ryankenny/Projects/CodingHarnessv2 status --porcelain` lists nothing outside `.harness/`; record `git rev-parse HEAD` and `git log -1 --format=%cI`.
   b. `pgrep -fl m51-live-jobs` prints nothing; .harness/evidence/M51zzi/try7/live-run.log does not exist.
   c. Current server pid and start time (`launchctl print gui/$(id -u)/com.harness.server` pid and runs lines; `ps -o lstart= -p <pid>`).
   d. Authenticated GET http://127.0.0.1:7789/v1/jobs (bearer token from ~/.phone-models/token; curl --max-time 30; never print the token). Save body to try7/jobs-before.json; record counts by state. No job may be running, queued, clarifying, waiting_for_you, interrupted or stopped.
   e. `curl -s --max-time 10 127.0.0.1:11434/api/ps` (loaded models).
   If ANY check fails, STOP and return BLOCKED without restarting.
2. Restart ONCE: `launchctl kickstart -k gui/$(id -u)/com.harness.server`. Record the exact UTC ISO time. Never run it a second time whatever happens; if the server does not come back, record it and return FAIL.
3. Wait with ONE bounded command: `curl -s -o /dev/null -w '%{http_code}\n' --retry 24 --retry-delay 5 --retry-connrefused --retry-all-errors --max-time 5 -H "Authorization: Bearer $(cat ~/.phone-models/token)" http://127.0.0.1:7789/v1/state`. Write old pid/start -> new pid/start, launchd runs before/after, restart time to try7/restart.log.
4. Readiness (read-only), from the repo root:
   `bash -c 'M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > .harness/evidence/M51zzi/try7/readiness.log 2>&1; echo $? > .harness/evidence/M51zzi/try7/readiness.exit'`
   Then append to readiness.log, OK/FAIL line style: (a) ~/.phone-models/job-model.json content, asserting model qwen3-coder-next:latest, num_ctx 32768, review_model "qwen3.8:27b" (FR81/FR82); (b) `ollama list` lines for qwen3-coder-next:latest and qwen3.8:27b (both present); (c) Ollama version (pinned 0.32.14); (d) HEAD sha and that the new server start time is after the HEAD commit time; (e) post-restart GET /v1/jobs state counts (expected same as before).
   If readiness exit is non-zero or any appended check FAILs, record it and return FAIL — do NOT launch, do NOT restart again.
5. Launch the driver ONCE, detached, from /Users/ryankenny/Projects/CodingHarnessv2/server, all six jobs, no --only (check flags against the driver header first; keep the default --job-limit-ms 4500000 = 75 min, do not pass it):
   `nohup bash -c 'PHONE_MODELS_TOKEN_FILE=$HOME/.phone-models/token bun run scripts/m51-live-jobs.ts --jobs-dir ../.harness/evidence/M51/jobs --out-dir ../.harness/evidence/M51zzi/try7 > ../.harness/evidence/M51zzi/try7/live-run.log 2>&1; echo $? > ../.harness/evidence/M51zzi/try7/live-run.exit' >/dev/null 2>&1 &` then `disown`.
   Record launch time (UTC ISO) in try7/launch.log.
6. Within about 60 s (one bounded python3 one-shot wait), confirm the driver is alive (`pgrep -fl m51-live-jobs`; record pid(s) in launch.log and the driver's bun/bash pid in try7/driver.pid, one integer) and live-run.log shows the first job "asked for" with its id. Append to launch.log one authenticated GET /v1/jobs/<first id> summary line (state, waiting_for, event count, last event kind/time). If the driver died, record live-run.log's tail and live-run.exit and return FAIL — do not start it again.

Do NOT wait for the run to finish. Do NOT sign off, approve, answer, cancel, stop, throw away or delete any job. Do NOT restart the server or Ollama a second time. Do NOT start the driver a second time.

Relevant Requirements: AC72, AC69, FR81, FR82 (.harness/requirements.md); M51zzi-AC1, M51zzi-AC2 (.harness/milestones.md "## M51zzi").

Acceptance Criteria:
- M51zzi-AC1 (readiness half): exactly one kickstart; new pid differs and started after the HEAD commit time; readiness.exit 0 and no FAIL line in readiness.log; job model qwen3-coder-next:latest num_ctx 32768, review model qwen3.8:27b, Ollama 0.32.14.
- M51zzi-AC2 (launch half): six-job driver launched once through the server API with the M51 specs, alive, first job id recorded.

Relevant Files:
- server/scripts/m51-readiness.sh, server/scripts/m51-live-jobs.ts, server/src/jobs/jobQueue.ts (read only), .harness/evidence/M51/jobs/*.json (read only).

Files Allowed To Change:
- .harness/evidence/M51zzi/try7/{pre-restart.log,jobs-before.json,restart.log,readiness.log,readiness.exit,launch.log,driver.pid,live-run.log,live-run.exit} (new) and, as the driver writes them, .harness/evidence/M51zzi/try7/{results.json,results.md,records/*.json}.
- Outside the repo: the com.harness.server process (one restart); fixture projects m51-ts / m51-py and server job records through the driver's normal operation.

Constraints:
- No source, test, config or spec changes; do not edit ~/.phone-models/*. No git commit, stash, push. Never print the token. curl --max-time on every HTTP call. No shell sleep/while/until. Do not run any test suite.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try7 && test "$(cat readiness.exit)" = 0 && ! grep -q "^FAIL" readiness.log && test -s restart.log && grep "asked for" live-run.log && pgrep -fl m51-live-jobs'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state: pre-check counts, old pid -> new pid, restart time, number of kickstart calls made, readiness result, launch time, driver pid, first job id and state line.
