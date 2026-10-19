TASK M51zn-T1 — try 1: one restart of com.harness.server onto the current code, read-only readiness, then launch job 02 alone (detached)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "live Mac operation with one owner-consented restart; not mechanical; wrong move costs the owner's consent (same tier as M51 T1b/T7/T12/T22/T26 restarts)".

Goal:
Try 1 of M51zn (owner OK recorded verbatim in .harness/milestones.md M51zn Evidence, 2026-10-19: "Yes, up to 3 attempts"). Do exactly, in order:
1. Pre-check (read-only): authenticated GET http://127.0.0.1:7789/v1/jobs (token: ~/.phone-models/token) — record counts by state. If ANY job is running, queued, waiting_for_you or interrupted, STOP and return BLOCKED without restarting (do not touch any job). Record `ollama ps` (curl -s 127.0.0.1:11434/api/ps) too. Save to .harness/evidence/M51zn/try1/pre-restart.log.
2. Record the current pid and start time of com.harness.server (launchctl print gui/$(id -u)/com.harness.server). Then run `launchctl kickstart -k gui/$(id -u)/com.harness.server` EXACTLY ONCE. Wait until GET /v1/state returns 200 (poll every 2 s, up to 120 s). Record old pid -> new pid and the wall-clock restart time in .harness/evidence/M51zn/try1/restart.log.
3. Readiness (read-only): `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > .harness/evidence/M51zn/try1/readiness.log 2>&1; echo $? > .harness/evidence/M51zn/try1/readiness.exit` (run under bash, not zsh PIPESTATUS). Then append to readiness.log two extra read-only checks: (a) `cat ~/.phone-models/job-model.json` and assert review_model is "qwen3.8:27b" (FR82); (b) `curl -s 127.0.0.1:11434/api/tags` contains "qwen3.8:27b". Print OK/FAIL lines in the same style. If readiness exit is non-zero or either extra check fails, STOP and return FAIL (do not launch).
4. Launch the driver DETACHED so it outlives your shell (it runs up to 75 min):
   cd server && nohup env PHONE_MODELS_TOKEN_FILE=$HOME/.phone-models/token bun run scripts/m51-live-jobs.ts --only 02-ts-greet-title --jobs-dir ../.harness/evidence/M51/jobs --out-dir ../.harness/evidence/M51zn/try1 > ../.harness/evidence/M51zn/try1/live-run.log 2>&1 &
   echo $! > ../.harness/evidence/M51zn/try1/driver.pid
   Wait ~20 s, then confirm the driver process is alive and live-run.log shows "02-ts-greet-title: job <id> asked for". Record the job id and launch time (ISO) in .harness/evidence/M51zn/try1/launch.log.
Do NOT wait for the job to finish. Do NOT sign off, approve, answer, stop or delete any job yourself. Do NOT restart the server a second time under any circumstance.

Relevant Requirements: AC56, FR81, FR82 (.harness/requirements.md); M51zn-AC1, M51zn-AC2.

Acceptance Criteria:
- M51zn-AC1 (readiness half): read-only readiness shows server running this tree's HEAD (started after HEAD commit), job model qwen3-coder-next:latest num_ctx 32768, review model qwen3.8:27b, Ollama 0.32.14.
- M51zn-AC2 (launch half): job 02 alone launched through the server API by the M51zm driver with spec .harness/evidence/M51/jobs/02-ts-greet-title.json (library_step_decision allow).

Relevant Files:
- server/scripts/m51-readiness.sh, server/scripts/m51-live-jobs.ts (usage in its header), .harness/evidence/M51/jobs/02-ts-greet-title.json

Files Allowed To Change:
- .harness/evidence/M51zn/try1/* (new evidence files only). No source, test, config or spec file changes. Do not edit ~/.phone-models/*.

Constraints:
- Exactly one kickstart. Never git commit, stash, push, or modify the working tree outside the evidence dir (a tree change after the restart would break started-after-head).
- Do not weaken tests. Do not run the server test suite.

Tests:
cat .harness/evidence/M51zn/try1/readiness.exit (must be 0) ; grep -c '^FAIL' .harness/evidence/M51zn/try1/readiness.log (must be 0) ; kill -0 $(cat .harness/evidence/M51zn/try1/driver.pid) ; grep 'asked for' .harness/evidence/M51zn/try1/live-run.log

Return:
- Summary (old pid -> new pid, restart time, job id, launch time)
- Files changed
- Tests run
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
