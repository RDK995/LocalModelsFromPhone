TASK M63zm-T2 — record the finished live run (Run 1) in the round log and check the owner's real server was untouched

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "write one log file from a fixed format using facts already on disk, plus two read-only checks with stated expected values".

Goal:
The live runner launched in M63zm-T1 has ended (exit status file written). Record its result as Run 1 in the real round log, confirm the run folder holds what AC2 lists, and check AC4 (real server not restarted, GET only). Build nothing, start nothing, restart nothing.

Facts already established (do not re-derive, but do confirm by reading):
- Exit status file: .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.exit (contains 1 = fail)
- Stdout: .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.txt (one-line result beginning "FAIL e2e-front-end-screen")
- Run folder: .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/ (run id = that folder name)
- Code commit the test server ran: 114a16c9d654f6cdef65ef6d3ad4d2aea3bed99b (git rev-parse HEAD at launch, 2026-11-06T14:44:04Z; test server pid 44395 restarted on it at 14:43:50). NOTE: the report.md in the run folder says "Code commit: 3af9e9ea..." because the runner read HEAD when it ended, after the launch commit 3af9e9ea (which changed only .harness/ files). Record 114a16c9... as the round log's Code commit and add that explanation as a parenthetical on the same line.
- Owner's real server: com.harness.server, pid 54255, started 2026-11-05 22:13:12 local time (recorded before the run).

Relevant Requirements:
- .harness/e2e/routine.md: section "(1) Run one test feature" steps 6-7, and section "Round log format" (lines ~205-242). Read both. Follow the format exactly.
- M63zm-AC2: the run folder holds the report, the feature and job records, the request log and the test project's git log, and the round log records the round.
- M63zm-AC4: the real server was not restarted (pid and start time unchanged) and the runner's log shows it was sent GET requests only.

Acceptance Criteria:
1. .harness/evidence/e2e/round-log.md is created (it does not exist yet) holding the routine's header verbatim, then one entry "## Run 1" with every field of the entry format in the format's order: Round 0; Feature e2e-front-end-screen; Run id 2026-11-06T15-22-31-796Z-a5dmro; Run folder; Code commit (as above, with the parenthetical); Result fail; Runner's reason = the stdout's one-line result text after "FAIL e2e-front-end-screen (feature ...): " copied exactly; Diagnosis, Question to owner, Owner's answer, Question 2, Owner's answer 2, Fix milestone, Loop ended all "-"; Date 2026-11-06T14:44:04Z to 2026-11-06T15:22:31Z (UTC). Do not include the "(written after the run)" annotations from the format template.
2. Write .harness/evidence/M63zm/run1-check.md recording, with the exact command and its output for each:
   a. `cat` of the .exit file and of the stdout .txt file.
   b. `ls -la` of the run folder and of its jobs/ folder, and a line for each AC2 item saying which file satisfies it: report (report.md), feature record (feature.json), job records (jobs/*.json), request log (requests.jsonl), test project's git log (git-log.txt). Missing item = say MISSING.
   c. `ps -o pid=,lstart= -p 54255` (expect the pid present and start time Thu Nov 5 22:13:12 2026) and `launchctl list | grep com.harness.server` (expect pid 54255). State UNCHANGED or CHANGED.
   d. The set of HTTP methods in the run folder's real-server.jsonl and its line count, e.g. a short python3 or jq one-liner that reads every line as JSON and prints the distinct values of the method field (find the field name by reading the first line). Also grep runner.log for any non-GET method. State GET-ONLY or NOT GET-ONLY.
   e. Check no runner is still running: `ps -p 44457,44459` (expect neither present).
3. No token value appears in any file you write (tokens live in ~/.phone-models*/token; never read or print those files).

Relevant Files:
- .harness/e2e/routine.md
- .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.{exit,txt}
- .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/ (report.md, feature.json, jobs/, requests.jsonl is ~4.6 MB: do not cat it, only ls/wc it, git-log.txt, runner.log, real-server.jsonl)
- .harness/evidence/M63zm/precheck-and-launch.md (the before values, for comparison)

Files Allowed To Change:
- .harness/evidence/e2e/round-log.md (new)
- .harness/evidence/M63zm/run1-check.md (new)

Constraints:
- Read-only toward both servers: send no HTTP request to either server at all (the checks above use ps/launchctl and files only). Do not start, stop or restart anything. Do not run the runner or test-server.ts.
- Do not edit anything in the run folder or stdout folder. Do not touch .harness/milestones.md or .harness/state.json.
- Do not run git commit, git add or git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && cat .harness/evidence/e2e/round-log.md && grep -c '^## Run ' .harness/evidence/e2e/round-log.md && ps -o pid=,lstart= -p 54255 && python3 -c "import json,sys;print(sorted({json.dumps(json.loads(l).get('method')) for l in open('.harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/real-server.jsonl') if l.strip()}))" && ls .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/report.md .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/feature.json .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/requests.jsonl .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/git-log.txt .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/jobs/*.json
(Expected: the round log prints with header and one "## Run 1" entry; count 1; pid 54255 with start Thu Nov 5 22:13:12 2026; methods list contains only "GET" — if the method field has another name, report it and the verifier will adapt; all five ls paths exist.)

Return:
- Summary, Files changed, Tests run, Test result, the AC4 verdicts (UNCHANGED/CHANGED, GET-ONLY/NOT), any AC2 item MISSING, Unresolved issues
