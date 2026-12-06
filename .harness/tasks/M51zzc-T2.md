TASK M51zzc-T2 — wait (bounded) for the six-job driver started by M51zzc-T1 to finish, then the read-only close-out: closure snapshot, branch checks over every job branch, record findings, into .harness/evidence/M51zzc/

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION, detail "bounded wait on a live run plus read-only evidence extraction across six job records and the branch-check script (same as M51-T49 step 4 + M51-T50)".

Context:
- M51zzc-T1 restarted com.harness.server once and launched server/scripts/m51-live-jobs.ts ONCE, detached, writing to .harness/evidence/M51zzc/ (live-run.log; live-run.exit appears when the driver ends; driver.pid; launch.log). M51zs took about 44 minutes, M51zy about 49; with the new third plan attempt and up to 2 send-backs per job it may take longer.
- This is M51zy repeated (which repeated M51zs). Primary precedent: .harness/tasks/M51zy-T2.md and its artifacts .harness/evidence/M51zy/{wait.log,closure.md,branch-checks.log,record-calls.log,record-findings.md} — produce the same artifacts in .harness/evidence/M51zzc/. Older precedents: .harness/tasks/M51-T49.md (step 4 only) and .harness/tasks/M51-T50.md (closure, branch checks, record findings). Format references: .harness/evidence/M51/run9/{closure.md,branch-checks.log,record-findings.md,results.md}.
- Jobs: 01-ts-farewell, 02-ts-greet-title, 03-ts-greet-hi-impossible (expected to end stuck), 04-py-farewell, 05-py-greet-shout, 06-py-greet-default.
- New since M51zy (code on this branch): M51zz gives the planner up to 3 plan attempts (MAX_PLAN_ATTEMPTS); M51zza sends a job back to the scenario proposer when the red gate shows a scenario mislabelled twice in a row (at most 2 send-backs), and the rewritten proposal goes back to waiting for approval, which the driver approves. AC66 requires recording, per job, how many plan attempts and how many send-backs it used. Find the event kinds / record fields that mark a plan attempt and a send-back in server/src/jobs/ (read only; grep MAX_PLAN_ATTEMPTS and the send-back code) and quote the file:line you relied on.
- The branch-check script server/scripts/m51-branch-checks.sh now also reports TEST-WHITESPACE (AC60, M51zt): a whitespace-only edit to a pre-existing, non-protected test is NOT a protected-file change. Quote what the script prints; do not interpret beyond quoting.

Do:
1. Wait, bounded. Never start the driver. Never a shell while/until loop (a hook refuses those). Each wait is ONE foreground command no longer than 9 minutes, e.g.
   `python3 -c "import os,time,sys
p='/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzc/live-run.exit'
for _ in range(53):
    if os.path.exists(p) and open(p).read().strip(): print('EXIT',open(p).read().strip()); sys.exit(0)
    time.sleep(10)
print('STILL RUNNING')"` (Bash timeout 600000).
   Between waits, append one line to .harness/evidence/M51zzc/wait.log: UTC time, `pgrep -fl m51-live-jobs` output, the last 3 lines of live-run.log. Use at most 8 such waits in this invocation. If the driver is still running after them, write .harness/tasks/M51zzc-T2.handoff.md (what you saw, that the driver must never be started again, and that a continuation resumes at step 1) and return CONTINUE with that path.
   If `pgrep` shows no driver AND live-run.exit is missing/empty, the driver died: record it in closure.md (step 2) and continue with the steps below on whatever exists.
2. Closure (read-only), .harness/evidence/M51zzc/closure.md: (a) `pgrep -fl m51-live-jobs` (must be empty; if not, STOP and return FAIL without touching it); (b) live-run.exit content; (c) which jobs are in results.json and which records/ files exist; (d) last 15 lines of live-run.log verbatim; (e) authenticated GET /v1/jobs (bearer ~/.phone-models/token, curl --max-time 30, never print the token) saved as .harness/evidence/M51zzc/server-jobs-at-close.json; count per state; every M51zzc job id with its state; whether any job holds the one-job queue per server/src/jobs/jobQueue.ts holdsQueue (quote the line). Only GET requests.
3. From the repo root, FOREGROUND, Bash timeout 600000, run once: `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zzc/results.json > .harness/evidence/M51zzc/branch-checks.log 2>&1; echo $? > .harness/evidence/M51zzc/branch-checks.exit`. If it fails, record the failure — do not edit the script.
4. Branch commits (read-only) for every job branch in results.md: `git -C ~/Projects/ken-code/m51-ts log --oneline main..<branch>` (01, 02, 03) and `git -C ~/Projects/ken-code/m51-py log --oneline main..<branch>` (04, 05, 06); whether 03 ended stuck with a branch. Also state explicitly whether job 01-ts-farewell reached ready_for_sign_off (recorded, not required).
5. Model-call completeness: for each records/<job>.json, count model calls with non-empty request and reply against results.json model_calls; write to .harness/evidence/M51zzc/record-calls.log.
6. .harness/evidence/M51zzc/record-findings.md: one `## ` section per job (six), each quoting verbatim with its JSON key (and additionally (e) plan attempts and (f) send-backs, each with the event kinds/fields counted and the count): (a) FR78 check-review calls or "none in record"; (b) FR79 lint/typecheck runs (events step_file_checks and checks[] lint/typecheck) or "none in record"; (c) library_step_requests with decision, or "none"; (d) final state; if stuck, stuck.reason, stuck.failing_check, last stage reached. Closing table: job | final state | plan attempts | send-backs | wall_s | model calls | library-step requests | stuck at | stuck reason (short quote) | branch commits | every CHECK / CHECK-FAIL line if ready_for_sign_off | frozen/protected verdict line (OK / FROZEN-CHANGE / TEST-ADD / TEST-WHITESPACE / ALLOWED-REPLACEMENT lines verbatim).

Do NOT: start the driver, restart com.harness.server or Ollama, make any non-GET API call (sign off, send back, throw away, delete, answer, cancel, stop), edit any code, spec, script or earlier evidence (including results.json, results.md, records/, live-run.* written by the driver). A job that failed is a result to record, not something to retry.

Relevant Requirements: AC66, AC64, AC59, AC52, AC60, FR84 (.harness/requirements.md); M51zzc-AC2, M51zzc-AC3, M51zzc-AC4.

Acceptance Criteria:
- M51zzc-AC2: live-run.exit, results.json, results.md and records/<job>.json for each of the six jobs exist; results cover final_state, wall_s, model_calls, branch per job; record-calls.log shows the counts.
- M51zzc-AC3 / AC4 (evidence only, the orchestrator judges the bar): branch-checks.log and branch-checks.exit exist; a line per job with a branch, every re-run CHECK line with exit status for each ready_for_sign_off job, and a frozen/protected verdict line per job.
- closure.md covers (a)-(e); record-findings.md has six job sections (with plan attempts and send-backs) and the closing table.
- `git status --porcelain -- .harness/evidence ':!.harness/evidence/M51zzc'` is empty.

Files Allowed To Change:
- .harness/evidence/M51zzc/{wait.log,closure.md,server-jobs-at-close.json,branch-checks.log,branch-checks.exit,record-calls.log,record-findings.md} (new); .harness/tasks/M51zzc-T2.handoff.md (new, only if CONTINUE).

Constraints: read-only otherwise. No git commit, stash, push. Never print the token. Do not run the server test suite.

Tests:
test -s /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzc/live-run.exit && cat /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzc/live-run.exit
cd /Users/ryankenny/Projects/CodingHarnessv2 && bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zzc/results.json; echo exit=$?
python3 -c "import json;r=json.load(open('/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzc/results.json'));print([(j['job'],j['final_state'],j['wall_s'],j['model_calls'],j['branch']) for j in r['jobs']])"

Return: PASS / FAIL / CONTINUE (with handoff path); Summary; Files changed; Tests run; Test result (exit statuses); results.md verbatim; closure.md verbatim; branch-checks.log verbatim; the closing table verbatim; record-calls.log verbatim; Unresolved issues.
