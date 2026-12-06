TASK M63zt-T3 — Read-only pre-check before the driver's second real start (re-run, after M63zu and M63zv)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: read-only commands with stated outputs; nothing is started, stopped or changed.
Re-run note: the previous attempt's .harness/evidence/M63zt/precheck.md is history; do not edit it. Never copy anything from ~/.config/harness-e2e/alert.json.

Goal:
Record, in one evidence file, the state of the Mac before the loop driver is started for real: no runner and no driver running, the test server's status, and the owner's real server's pid and start time (read with ps/lsof, and at most GET requests to it). Change nothing.

Relevant Requirements:
.harness/milestones.md section "## M63zt" criterion M63zt-AC1 (AC139, FR134). Routine: .harness/e2e/routine.md lines 10-40 ("Who runs this: the driver") and its section (4)/(5) wording on the real server (grep "127.0.0.1:7789" / "real server").

Acceptance Criteria:
- `.harness/evidence/M63zt/rerun/precheck.md` exists and records, each with the exact command, its exit status and its output (trimmed to the relevant lines), and the UTC time the check was taken (`date -u +%Y-%m-%dT%H:%M:%SZ`):
  1. No runner running: `pgrep -fl e2e-runner` (expected: no output, exit 1).
  2. No driver running: `pgrep -fl e2e-driver` (expected: no output, exit 1) AND `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts status` (expected: "not running" plus the last outcome, which is from the M63zs practice/earlier runs if any). Also whether `.harness/evidence/e2e/driver/driver.pid` exists (`ls -la .harness/evidence/e2e/driver/`).
  3. Test server status: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status` (record running/not running, pid if any). Do NOT run start, stop, restart or move-aside.
  4. Real server (com.harness.server on 127.0.0.1:7789): its pid from `lsof -nP -iTCP:7789 -sTCP:LISTEN` and its start time from `ps -o pid=,lstart=,command= -p <pid>`. Optionally one GET to a read-only endpoint the runner's busy check already uses (find it in server/scripts/e2e-runner.ts by grepping "real" / "busy"), with the token read from ~/.phone-models/token inline (`-H "Authorization: Bearer $(cat ~/.phone-models/token)"`); record only the HTTP status and a count of jobs by status if it is a jobs listing — never the token, never a full response body.
  5. Git: `git -C /Users/ryankenny/Projects/CodingHarnessv2 branch --show-current` (expected m63zt-driver-rerun), `git rev-parse HEAD main origin/main`, and `git for-each-ref refs/remotes --format='%(refname) %(objectname)'` (the remote-tracking refs, to compare after the start). Do NOT run git fetch, pull or push.
  6. The Claude CLI the driver uses exists: `~/.local/bin/claude --version` (do NOT start a session or send a prompt).
- A final line in the file: `Pre-check: OK to start` if 1 and 2 show nothing running and the branch is not main/master; otherwise `Pre-check: NOT OK: <reason>`.
- No other file is created or changed; nothing is started, stopped, restarted or committed.

Relevant Files:
- .harness/e2e/routine.md (lines 10-40)
- server/scripts/e2e-driver.ts (header comment lines 1-30: status command)
- server/scripts/test-server.ts (header comment: status command)
- server/scripts/e2e-runner.ts (the real server's read-only busy check)

Files Allowed To Change:
- .harness/evidence/M63zt/rerun/precheck.md (new)

Constraints:
- Read-only. Never send the real server (127.0.0.1:7789) anything but GET. Never restart, stop or signal it.
- Do not start, stop or restart the test server; do not start the driver or the runner.
- Never write the token anywhere (file, log, output you paste).
- No shell while/until loops (the project's hook forbids them). No background commands.
- Do not git commit, stash, fetch, push or checkout.
- Leave the untracked reports/ and research_notes/ files alone.

Tests:
No test suite. Validation is re-running the read-only commands 1, 2, 4 and 5 above and checking they agree with the file (pids and start time identical; nothing running).

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
