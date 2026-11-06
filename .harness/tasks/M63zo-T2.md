TASK M63zo-T2 — record Run 2 in the round log, plus the AC2 run-folder check and the AC4 real-server check

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one log entry from a fixed format with every value given here, plus two read-only checks with stated expected values".

Goal:
1. Append a `## Run 2` entry to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/round-log.md, after the Run 1 entry, in the exact field order of Run 1 (see the format at the end of .harness/e2e/routine.md, section "Round log format"). Values:
   - Round: 1
   - Feature: e2e-front-end-screen
   - Run id: 2026-11-06T19-20-38-600Z-2soc4u
   - Run folder: .harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/
   - Code commit: a9ba35fdf62094585c0500aee7c3a46ba8f9c928 (includes M63zn's FR139 change, 56a978af and 8fe6b99a)
   - Result: fail
   - Runner's reason: copy exactly the text after "FAIL e2e-front-end-screen: " in .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T192038Z.txt (expected: POST /v1/projects was refused with 409: A project named "e2e-front-end-screen" already exists.) followed by " (stopped at the project step after 0.1 s; no feature, job or model call: the test copy still held Run 1's project)"
   - Diagnosis: .harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/diagnosis.md
   - Question to owner (word for word): -
   - Owner's answer (word for word): -
   - Question 2 to owner (word for word): -
   - Owner's answer 2 (word for word): -
   - Fix milestone: -
   - Date: 2026-11-06T19:20:38Z (UTC)
   - Loop ended (last entry only): -
   Do not change the Run 1 entry or the header.
2. AC2 check (read-only): list the run folder; record which of report.md, feature.json, jobs/, requests.jsonl, git-log.txt, runner.log, real-server.jsonl, diagnosis.md are present (feature.json is expected absent and jobs/ empty, because no feature was made).
3. AC4 check (read-only, no HTTP requests at all): real server pid now and start time — `launchctl list | grep com.harness.server` and `ps -o lstart= -p 54255`; expected pid 54255, start "Thu  5 Nov 22:13:12 2026" (unchanged from .harness/evidence/M63zo/precheck-and-launch.md). Count lines and methods in the run folder's real-server.jsonl (python3 or jq; every line must have method GET) and grep runner.log for any non-GET method.
4. Write the results of 2 and 3 to .harness/evidence/M63zo/run2-check.md (sections: Run folder contents; Real server unchanged; Requests to the real server).

Acceptance Criteria:
- round-log.md has a Run 2 entry with the values above, in Run 1's field order; Run 1 and header byte-unchanged (`git diff` shows additions only).
- run2-check.md exists with the three sections and the observed values.
- Real server pid 54255 and start time unchanged; real-server.jsonl all GET.

Files Allowed To Change:
- .harness/evidence/e2e/round-log.md (append only)
- .harness/evidence/M63zo/run2-check.md (new)

Constraints:
- No HTTP requests to any server; do not start, stop or restart anything; never read token files.
- Do not run git commit, git add or git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --numstat -- .harness/evidence/e2e/round-log.md && grep -n '^## Run' .harness/evidence/e2e/round-log.md && sed -n '/^## Run 2/,$p' .harness/evidence/e2e/round-log.md && ps -o lstart= -p 54255 && python3 -c "import json;L=[json.loads(l) for l in open('.harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/real-server.jsonl')];print(len(L),set(x.get('method') for x in L))"
(Expected: numstat deletions 0; Run 1 and Run 2 headings; pid 54255 alive with the start time above; methods {'GET'}.)

Return:
- Summary, Files changed, Tests run, Test result, Unresolved issues
