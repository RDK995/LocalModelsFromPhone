TASK M51zzz-T2 — try 1: watch the whole six-job run live on Opus with a timestamped log, until the driver finishes

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "AC85 requires a Claude session on Opus watching the whole run live; judging 'stuck' or a 15-minute quiet gap and whether to stop a job early is live judgement with no test oracle".

Context:
- M51zzz try 1 (owner OK "Yes, run all six", .harness/milestones.md "## M51zzz" Evidence). T1 restarted the server once onto 7e4a41c (includes audit fixes M51zzt-M51zzx) and launched the six-job driver (server/scripts/m51-live-jobs.ts, all six jobs, run one at a time through the server's one-job queue) detached into .harness/evidence/M51zzz/try1/; its pid is in try1/driver.pid and job ids appear in try1/live-run.log as "<job>: job <id> asked for". Expected run: roughly 45-120 minutes total.
- Precedent watcher: .harness/evidence/M51zzi/try8/watch.py (M51zzi try 8's six-job watcher; read it, do not modify it) and its output .harness/evidence/M51zzi/try8/watch.log (read only). Copy it to .harness/evidence/M51zzz/try1/watch.py and point it at .harness/evidence/M51zzz/try1/ (its scratch file must live there, never under .harness/evidence/M51zzi/). Keep each foreground command under 9 minutes (the Bash cap is 10 minutes): run the watcher with a budget of about 540 s, then run it again, repeatedly, until the driver process has exited and live-run.exit exists. Never background-poll; never use shell `sleep N` or shell while/until loops (a repository hook refuses them; python time.sleep inside the script is fine).
- The 15-minute rule: a job may be stopped early ONLY once it is *stuck* or it shows no new event for 15 minutes (900 s). Normally the server marks a job stuck itself and the driver moves on; do nothing in that case. If a job shows no new event for >= 900 s while not terminal, you may stop it once through the server API (find the stop endpoint in server/src routes, read only), recording the exact time, job id, last event and age in watch.log BEFORE acting. Never stop a job otherwise.
- Job 03 (03-ts-greet-hi-impossible) is expected to end stuck; that is correct. Pass mark for this try (judged later, not by you): at least 4 of the 5 possible jobs ready for sign-off.
- New in this run (audit fixes, server code 7e4a41c): new step definitions are checked for five known traps before the red gate and a trap goes back to the model with a plain-words reason (FR88; trap 4, module-level state without a Before reset, is expected to cost most TypeScript jobs one attempt - the owner chose to run as is; just log it); a locked-check send-back keeps an owner-allowed library-step replacement; TypeScript jobs get the same-scenario stop; a library-step request the server refuses by itself costs no attempt; fuller failure output; the driver now rejects a proposal flagged with review_objection once per job with the reviewer's reasons (that is the scripted owner, not you - log it). The driver also ENDS THE TRY AT ONCE when a job is still live at its 75-min per-job limit (records try_failed, exits 1) - if that happens the job it gave up on may still be live holding the one-job queue: record its state in watch.log and leave it alone (do NOT answer, cancel, stop or throw it away; no owner OK covers clearing the queue); say so in your return.
- Earlier failure history, for context only: .harness/evidence/M51zzi/try1/ to try8/diagnosis.md (read only if needed).
- If you approach your own context or turn limits before the driver exits, return CONTINUE with a handoff note naming the last watch.log line; a fresh watcher resumes.

Do:
1. Watch until the driver exits (pgrep -fl m51-live-jobs empty and try1/live-run.exit exists), appending timestamped lines to .harness/evidence/M51zzz/try1/watch.log: every new event per job (kind, time, short message) and a state line per check (job, state, waiting_for, events, last event, age_s, driver alive). At each job's terminal state, write a line `JOB <spec> <id> FINAL <state> at <time>`.
2. When the driver has exited, append to watch.log a closing block: live-run.exit value, and for each of the six jobs from try1/results.json: spec, id, final state, wall time, model calls, send-backs (proposal_rejected / sent-back events) and plan attempts (count of plan events), as the driver recorded them (and from the job's events if results.json lacks a field — say which).
3. Write nothing else. Do not run branch checks (a later task does).

Do NOT sign off, approve, answer, cancel, throw away or delete any job; do NOT restart the server, Ollama or the driver; do NOT start any new job. Only the early-stop rule above permits a stop.

Relevant Requirements: AC85 (.harness/requirements.md); M51zzz-AC2 (.harness/milestones.md "## M51zzz").

Acceptance Criteria:
- try1/watch.log is timestamped, covers launch to driver exit, has one `JOB ... FINAL ...` line per job that started, and ends with the closing block.
- Any early stop is recorded with its justification before it happened; none without one.

Relevant Files:
- .harness/evidence/M51zzi/try8/watch.py, .harness/evidence/M51zzi/try8/watch.log (read only); .harness/evidence/M51zzz/try1/{driver.pid,live-run.log,results.json} (read only).

Files Allowed To Change:
- .harness/evidence/M51zzz/try1/watch.log, .harness/evidence/M51zzz/try1/watch.py (optional copy), .harness/evidence/M51zzz/try1/.watch-seen* (watcher scratch).

Constraints:
- Read-only toward source, tests, config, git. No git commit, stash, push. Never print the token. Do not run any test suite.
- If you approach your own context or turn limits before the driver exits, return CONTINUE with a handoff note naming the last watch.log line; a fresh watcher resumes.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzz/try1 && test -s live-run.exit && ! pgrep -f m51-live-jobs && test "$(grep -c "^.* JOB .* FINAL " watch.log)" -ge 1 && tail -20 watch.log'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must list, per job: spec, id, final state, wall time, model calls, send-backs, plan attempts; plus live-run.exit, and any early stop made.
