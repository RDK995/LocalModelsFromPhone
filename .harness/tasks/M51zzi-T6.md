TASK M51zzi-T6 — try 2: watch the whole six-job run live on Opus with a timestamped log, until the driver finishes

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "AC72 requires a Claude session on Opus watching the whole run live; judging 'stuck' or a 15-minute quiet gap and whether to stop a job early is live judgement with no test oracle".

Context:
- M51zzi try 2 (owner OK "Yes, go ahead (Recommended)" re-confirmed 2026-10-22 "Yes, start try 2 (Recommended)", .harness/milestones.md "## M51zzi" Evidence). T5 restarted the server once and launched the six-job driver (server/scripts/m51-live-jobs.ts, all six jobs, run one at a time through the server's one-job queue) detached into .harness/evidence/M51zzi/try2/; its pid is in try2/driver.pid and job ids appear in try2/live-run.log as "<job>: job <id> asked for". Expected run: roughly 45-90 minutes total.
- Precedent watcher: .harness/evidence/M51zzi/try1/watch.py (try 1's six-job watcher, an extended copy of M51zzg/watch.py; read it, do not modify it) and its output .harness/evidence/M51zzi/try1/watch.log (read only). Copy it to .harness/evidence/M51zzi/try2/watch.py and point it at try2/ (its scratch file must live in try2/, never try1/). Keep each foreground command under 9 minutes (the Bash cap is 10 minutes): run the watcher with a budget of about 540 s, then run it again, repeatedly, until the driver process has exited and live-run.exit exists. Never background-poll; never use shell `sleep N` or shell while/until loops (a repository hook refuses them; python time.sleep inside the script is fine).
- The 15-minute rule (AC72/M51zzi-AC2): a job may be stopped early ONLY once it is *stuck* or it shows no new event for 15 minutes (900 s). Normally the server marks a job stuck itself and the driver moves on; do nothing in that case. If a job shows no new event for >= 900 s while not terminal, you may stop it once through the server API (find the stop endpoint in server/src routes, read only), recording the exact time, job id, last event and age in watch.log BEFORE acting. Never stop a job otherwise.
- Job 03 (03-ts-greet-hi-impossible) is expected to end stuck; that is correct.
- Changed since try 1 (server code 364c741): a scenario_review reply cut off at its cap is now cut at 2 048 tokens and re-asked once, differently (FR78); a job whose setup runs past 30 min (not counting time waiting for the owner) becomes stuck with the setup reason (FR87); and the driver now ENDS THE TRY AT ONCE when a job is still live at its 75-min per-job limit: it asks for no further job, records try_failed (job, state, reason) in results, writes results and exits 1. If that happens, the job it gave up on may still be live on the server holding the one-job queue. Record its state in watch.log and leave it alone: do NOT answer, cancel, stop or throw it away (no owner OK covers clearing the queue); say so in your return.
- Try 1's failure (for context only): job 03 reached the task stage 71 min late because six reviews each rambled to the token cap, the driver gave up at 75 min, and job 03 then sat on an unanswered task question holding the queue (.harness/evidence/M51zzi/try1/diagnosis.md, read only if needed).

Do:
1. Watch until the driver exits (pgrep -fl m51-live-jobs empty and try2/live-run.exit exists), appending timestamped lines to .harness/evidence/M51zzi/try2/watch.log: every new event per job (kind, time, short message) and a state line per check (job, state, waiting_for, events, last event, age_s, driver alive). At each job's terminal state, write a line `JOB <spec> <id> FINAL <state> at <time>`.
2. When the driver has exited, append to watch.log a closing block: live-run.exit value, and for each of the six jobs from try2/results.json: spec, id, final state, wall time, model calls, send-backs (proposal_rejected / sent-back events) and plan attempts (count of plan events), as the driver recorded them (and from the job's events if results.json lacks a field — say which).
3. Write nothing else. Do not run branch checks (a later task does).

Do NOT sign off, approve, answer, cancel, throw away or delete any job; do NOT restart the server, Ollama or the driver; do NOT start any new job. Only the early-stop rule above permits a stop.

Relevant Requirements: AC72 (.harness/requirements.md); M51zzi-AC2 (.harness/milestones.md "## M51zzi").

Acceptance Criteria:
- try2/watch.log is timestamped, covers launch to driver exit, has one `JOB ... FINAL ...` line per job that started, and ends with the closing block.
- Any early stop is recorded with its justification before it happened; none without one.

Relevant Files:
- .harness/evidence/M51zzg/watch.py, .harness/evidence/M51zzh/try2/watch.log (read only); .harness/evidence/M51zzi/try2/{driver.pid,live-run.log,results.json} (read only).

Files Allowed To Change:
- .harness/evidence/M51zzi/try2/watch.log, .harness/evidence/M51zzi/try2/watch.py (optional copy), .harness/evidence/M51zzi/try2/.watch-seen* (watcher scratch).

Constraints:
- Read-only toward source, tests, config, git. No git commit, stash, push. Never print the token. Do not run any test suite.
- If you approach your own context or turn limits before the driver exits, return CONTINUE with a handoff note naming the last watch.log line; a fresh watcher resumes.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try2 && test -s live-run.exit && ! pgrep -f m51-live-jobs && test "$(grep -c "^.* JOB .* FINAL " watch.log)" -ge 1 && tail -20 watch.log'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must list, per job: spec, id, final state, wall time, model calls, send-backs, plan attempts; plus live-run.exit, and any early stop made.
