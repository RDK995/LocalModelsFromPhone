TASK M51zzz-T1 — try 1: one restart of com.harness.server onto the current code, read-only readiness, then launch the six prepared jobs ONCE (detached) into .harness/evidence/M51zzz/try1/

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "live Mac operation with one owner-consented restart and one detached driver launch; not mechanical; a wrong move spends the owner's consent (same tier as M51zzi-T29)".

Context:
- Owner OK (2026-10-24, verbatim in .harness/milestones.md section "## M51zzz", Evidence, M51zzz-AC1): "Yes, run all six" — covers every try of M51zzz, each try = EXACTLY ONE `launchctl kickstart` of com.harness.server onto the current code plus ONE run of the six prepared jobs. This task is try 1. Earlier OKs (M51zzi) do not count; this one does. Job model stays qwen3-coder-next (FR81), review model qwen3.8:27b (FR82). Exactly ONE kickstart in this task.
- Driver: server/scripts/m51-live-jobs.ts was amended by M51zzx (AC82: a proposal carrying review_objection is rejected once per job with the objection's reasons, then later proposals approved). Read its header for current flags before launching; do not pass flags beyond those in step 5 unless the header says one is now required (then say so in your return).
- com.harness.server is a launchd agent running `bun src/index.ts` from THIS working tree (/Users/ryankenny/Projects/CodingHarnessv2/server), so a restart loads the checked-out HEAD. Branch m51zzz-six-job-run, created from 7e4a41c (M51zzy DONE; server code = 7e4a41c, which includes the audit fixes M51zzt-M51zzx; every commit after 7e4a41c on this branch touches .harness/ only). The server was last restarted for try 8 of M51zzi onto c4d9d91, i.e. it is NOT yet running the M51zzt-M51zzx code (read the current pid, runs count and start time yourself; it may have been restarted since).
- NO COMMIT may land in this repository between your restart and your readiness check (try 2's readiness failed only on that race; the orchestrator's planning commit for try 1 lands BEFORE you start). The orchestrator commits nothing while you run. If started-after-head still FAILs, append a JUDGED line with the output of `git log -1 --format='%H %cI'` and `git diff --name-only 7e4a41c HEAD -- . ':!.harness'`; if that diff is empty and started-after-head is the ONLY FAIL, record it and STILL DO NOT LAUNCH: return FAIL (the orchestrator decides).
- Precedent, repeat exactly: .harness/tasks/M51zzf-T1.md (six-job launch) and its evidence .harness/evidence/M51zzf/{pre-restart.log,restart.log,readiness.log,readiness.exit,launch.log,driver.pid}; and .harness/tasks/M51zzi-T29.md with .harness/evidence/M51zzz/try1/* (M51zzi try 8, the latest six-job try). Read them first; read only, modify nothing there.
- A repository hook refuses any shell command containing `sleep N` or shell while/until loops. For waits use ONE bounded `curl --retry ... --retry-connrefused --retry-all-errors` command, or a python3 one-shot (`python3 -c 'import time; time.sleep(30)'` style, inside a single foreground command).
- Jobs already on the server (about 131 or more expected, all terminal: stuck, thrown_away or ready_for_sign_off; M51zzi try 8 ended with nothing holding the queue; check it) stay untouched; they do not hold the one-job queue (server/src/jobs/jobQueue.ts holdsQueue — quote the line in pre-restart.log).
- Specs: .harness/evidence/M51/jobs/ (01-ts-farewell, 02-ts-greet-title, 03-ts-greet-hi-impossible, 04-py-farewell, 05-py-greet-shout, 06-py-greet-default). Driver: server/scripts/m51-live-jobs.ts (usage in its header); it acts as the scripted owner (approves any sent-back proposal) and reuses fixture projects m51-ts and m51-py.
- Evidence dir: .harness/evidence/M51zzz/try1/ (create it; .harness/evidence/M51zzz/ may not exist yet). Never touch any other .harness/evidence/ directory, including every .harness/evidence/M51zzi/ try (read only).

Do, in order:
1. Pre-check (read-only), timestamped, to .harness/evidence/M51zzz/try1/pre-restart.log:
   a. `git -C /Users/ryankenny/Projects/CodingHarnessv2 status --porcelain` lists nothing outside `.harness/` except the owner's three untracked paths `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/` (expected; leave them alone, they are not a failure); record `git rev-parse HEAD` and `git log -1 --format=%cI`.
   b. `pgrep -fl m51-live-jobs` prints nothing; .harness/evidence/M51zzz/try1/live-run.log does not exist.
   c. Current server pid and start time (`launchctl print gui/$(id -u)/com.harness.server` pid and runs lines; `ps -o lstart= -p <pid>`).
   d. Authenticated GET http://127.0.0.1:7789/v1/jobs (bearer token from ~/.phone-models/token; curl --max-time 30; never print the token). Save body to try1/jobs-before.json; record counts by state. No job may be running, queued, clarifying, waiting_for_you, interrupted or stopped.
   e. `curl -s --max-time 10 127.0.0.1:11434/api/ps` (loaded models).
   If ANY check fails, STOP and return BLOCKED without restarting.
2. Restart ONCE: `launchctl kickstart -k gui/$(id -u)/com.harness.server`. Record the exact UTC ISO time. Never run it a second time whatever happens; if the server does not come back, record it and return FAIL.
3. Wait with ONE bounded command: `curl -s -o /dev/null -w '%{http_code}\n' --retry 24 --retry-delay 5 --retry-connrefused --retry-all-errors --max-time 5 -H "Authorization: Bearer $(cat ~/.phone-models/token)" http://127.0.0.1:7789/v1/state`. Write old pid/start -> new pid/start, launchd runs before/after, restart time to try1/restart.log.
4. Readiness (read-only), from the repo root:
   `bash -c 'M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > .harness/evidence/M51zzz/try1/readiness.log 2>&1; echo $? > .harness/evidence/M51zzz/try1/readiness.exit'`
   Then append to readiness.log, OK/FAIL line style: (a) ~/.phone-models/job-model.json content, asserting model qwen3-coder-next:latest, num_ctx 32768, review_model "qwen3.8:27b" (FR81/FR82); (b) `ollama list` lines for qwen3-coder-next:latest and qwen3.8:27b (both present); (c) Ollama version (pinned 0.32.14); (d) HEAD sha and that the new server start time is after the HEAD commit time; (e) post-restart GET /v1/jobs state counts (expected same as before).
   If readiness exit is non-zero or any appended check FAILs, record it and return FAIL — do NOT launch, do NOT restart again.
5. Launch the driver ONCE, detached, from /Users/ryankenny/Projects/CodingHarnessv2/server, all six jobs, no --only (check flags against the driver header first; keep the default --job-limit-ms 4500000 = 75 min, do not pass it):
   `nohup bash -c 'PHONE_MODELS_TOKEN_FILE=$HOME/.phone-models/token bun run scripts/m51-live-jobs.ts --jobs-dir ../.harness/evidence/M51/jobs --out-dir ../.harness/evidence/M51zzz/try1 > ../.harness/evidence/M51zzz/try1/live-run.log 2>&1; echo $? > ../.harness/evidence/M51zzz/try1/live-run.exit' >/dev/null 2>&1 &` then `disown`.
   Record launch time (UTC ISO) in try1/launch.log.
6. Within about 60 s (one bounded python3 one-shot wait), confirm the driver is alive (`pgrep -fl m51-live-jobs`; record pid(s) in launch.log and the driver's bun/bash pid in try1/driver.pid, one integer) and live-run.log shows the first job "asked for" with its id. Append to launch.log one authenticated GET /v1/jobs/<first id> summary line (state, waiting_for, event count, last event kind/time). If the driver died, record live-run.log's tail and live-run.exit and return FAIL — do not start it again.

Do NOT wait for the run to finish. Do NOT sign off, approve, answer, cancel, stop, throw away or delete any job. Do NOT restart the server or Ollama a second time. Do NOT start the driver a second time.

Relevant Requirements: AC85, AC60, FR81, FR82 (.harness/requirements.md); M51zzz-AC1, M51zzz-AC2 (.harness/milestones.md "## M51zzz").

Acceptance Criteria:
- M51zzz-AC1 (readiness half): exactly one kickstart; new pid differs and started after the HEAD commit time; readiness.exit 0 and no FAIL line in readiness.log; job model qwen3-coder-next:latest num_ctx 32768, review model qwen3.8:27b, Ollama 0.32.14.
- M51zzz-AC2 (launch half): six-job driver launched once through the server API with the M51 specs, alive, first job id recorded.

Relevant Files:
- server/scripts/m51-readiness.sh, server/scripts/m51-live-jobs.ts, server/src/jobs/jobQueue.ts (read only), .harness/evidence/M51/jobs/*.json (read only).

Files Allowed To Change:
- .harness/evidence/M51zzz/try1/{pre-restart.log,jobs-before.json,restart.log,readiness.log,readiness.exit,launch.log,driver.pid,live-run.log,live-run.exit} (new) and, as the driver writes them, .harness/evidence/M51zzz/try1/{results.json,results.md,records/*.json}.
- Outside the repo: the com.harness.server process (one restart); fixture projects m51-ts / m51-py and server job records through the driver's normal operation.

Constraints:
- No source, test, config or spec changes; do not edit ~/.phone-models/*. No git commit, stash, push. Never print the token. curl --max-time on every HTTP call. No shell sleep/while/until. Do not run any test suite. Do not touch reports/ or research_notes/ (the owner's untracked files).

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzz/try1 && test "$(cat readiness.exit)" = 0 && ! grep -q "^FAIL" readiness.log && test -s restart.log && grep "asked for" live-run.log && pgrep -fl m51-live-jobs'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state: pre-check counts, old pid -> new pid, restart time, number of kickstart calls made, readiness result, launch time, driver pid, first job id and state line.
