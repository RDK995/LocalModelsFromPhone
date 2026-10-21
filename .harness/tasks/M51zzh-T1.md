TASK M51zzh-T1 — try 1: one restart of com.harness.server onto the current code, read-only readiness, then launch job 06 alone (detached)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "live Mac operation with one owner-consented restart; not mechanical; a wrong move costs the owner's consent (same tier as M51zze-T1)".

Goal:
Try 1 of M51zzh (no cap on tries; fresh owner OK recorded verbatim in .harness/milestones.md M51zzh Evidence, 2026-10-21: "Yes, go ahead (Recommended)"; it covers every try of this stage, each one restart plus one run of job 06). Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m51zzh-job06-alone; baseline 3aba2b1; server code is the M51zzd code 8eb46c1, unchanged since — later commits touch .harness/ only). All earlier jobs (including M51zzg's job 04 run 675b466d, now ready_for_sign_off, and M51zzf's job 06 run) are terminal and must be left untouched. Evidence dir: .harness/evidence/M51zzh/try1/ (already exists, empty). Do exactly, in order:

1. Pre-check (read-only): authenticated GET http://127.0.0.1:7789/v1/jobs (Bearer token from ~/.phone-models/token). Save the full response to .harness/evidence/M51zzh/try1/jobs-before.json and write to .harness/evidence/M51zzh/try1/pre-restart.log (timestamped) the counts by state plus the id/state/waiting_for/project of every job NOT in state stuck, thrown_away or ready_for_sign_off. If ANY job is running, queued, clarifying, waiting_for_you or interrupted, STOP and return BLOCKED without restarting and without touching any job. Also append `curl -s 127.0.0.1:11434/api/ps` output (loaded Ollama models) and `git rev-parse HEAD` + `git status --porcelain` to pre-restart.log. If `git status --porcelain` shows anything outside .harness/, STOP and return BLOCKED.

2. Record the current pid and start time of com.harness.server (`launchctl print gui/$(id -u)/com.harness.server`). Then run `launchctl kickstart -k gui/$(id -u)/com.harness.server` EXACTLY ONCE. Wait until GET http://127.0.0.1:7789/v1/state returns 200 (one bounded bash command, e.g. a `for i in $(seq 60)` loop with `sleep 2`, at most 120 s; do not use `while`/`until` — a repository hook forbids them). Record old pid -> new pid and the wall-clock restart time in .harness/evidence/M51zzh/try1/restart.log.

3. Readiness (read-only), under bash:
   `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > .harness/evidence/M51zzh/try1/readiness.log 2>&1; echo $? > .harness/evidence/M51zzh/try1/readiness.exit`
   Then append to readiness.log two extra read-only checks, printing OK/FAIL lines in the same style: (a) `cat ~/.phone-models/job-model.json` and assert review_model is "qwen3.8:27b" (FR82); (b) `curl -s 127.0.0.1:11434/api/tags` contains "qwen3.8:27b". If readiness exit is non-zero or either extra check fails, STOP and return FAIL (do not launch).

4. Launch the driver DETACHED so it outlives your shell (it may run over an hour):
   cd server && nohup env PHONE_MODELS_TOKEN_FILE=$HOME/.phone-models/token bun run scripts/m51-live-jobs.ts --only 06-py-greet-default --jobs-dir ../.harness/evidence/M51/jobs --out-dir ../.harness/evidence/M51zzh/try1 > ../.harness/evidence/M51zzh/try1/live-run.log 2>&1 &
   echo $! > ../.harness/evidence/M51zzh/try1/driver.pid
   (Check the usage in the header of server/scripts/m51-live-jobs.ts first; these flags are the ones M51zx used successfully.) Wait ~20 s, then confirm the driver process is alive and live-run.log shows "06-py-greet-default: job <id> asked for". Record the job id and launch time (ISO, UTC) in .harness/evidence/M51zzh/try1/launch.log. Then wait ~60 s more and append to launch.log one authenticated GET /v1/jobs/<id> summary line (state, waiting_for, number of events, last event kind/time). If the job is still queued (not started), report that; do NOT press Run queue or change any setting.

Do NOT wait for the job to finish. Do NOT sign off, approve, answer, cancel, stop, throw away or delete any job yourself. Do NOT restart the server a second time under any circumstance.

Relevant Requirements: AC71, AC70, AC68, FR81, FR82 (.harness/requirements.md); M51zzh-AC1, M51zzh-AC2 (.harness/milestones.md section "## M51zzh").

Acceptance Criteria:
- M51zzh-AC1 (readiness half): read-only readiness shows the server running this tree's HEAD (started after the HEAD commit), job model qwen3-coder-next:latest num_ctx 32768, review model qwen3.8:27b, pinned Ollama version — readiness.exit 0 and no FAIL line.
- M51zzh-AC2 (launch half): job 06 alone launched through the server API by the M51zm driver with spec .harness/evidence/M51/jobs/06-py-greet-default.json; driver alive; job id recorded.

Relevant Files:
- server/scripts/m51-readiness.sh, server/scripts/m51-live-jobs.ts (usage in its header), .harness/evidence/M51/jobs/06-py-greet-default.json
- Precedent: .harness/tasks/M51zze-T1.md and .harness/evidence/M51zze/try1/{pre-restart.log,restart.log,readiness.log,launch.log} show the same steps done for job 01 this morning, and .harness/tasks/M51zzg-T1.md with .harness/evidence/M51zzg/try1/{pre-restart.log,restart.log,readiness.log,launch.log} show them done for job 04 an hour ago (read them first; repeat them exactly for job 06 into .harness/evidence/M51zzh/try1/). Read only; do not modify any M51zze or M51zzg file.

Files Allowed To Change:
- .harness/evidence/M51zzh/try1/* (new evidence files only). No source, test, config or spec file changes. Do not edit ~/.phone-models/*.

Constraints:
- Exactly one kickstart. Never git commit, stash, push, or modify the working tree outside the evidence dir.
- Do not weaken tests. Do not run the server test suite.
- No background polling loops of your own beyond the waits stated; each wait is inside a single foreground bash command.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzh/try1 && test "$(cat readiness.exit)" = 0 && ! grep -q "^FAIL" readiness.log && kill -0 "$(cat driver.pid)" && grep "asked for" live-run.log && test -s restart.log'

Return:
- Summary (pre-check counts, old pid -> new pid, restart time, readiness result, job id, launch time, first job-state line)
- Files changed
- Tests run
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
