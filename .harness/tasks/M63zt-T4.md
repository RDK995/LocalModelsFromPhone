TASK M63zt-T4 — (re-run, after M63zu sign-in fix and M63zv phone updates) Start the loop driver once, for real, at the build of M63zr; record that it runs in the background and its first step started; post-check the real server and git refs

Routing: tier Mid, model sonnet, reason_code NOT_LOW_RISK, detail: starts a real, unattended background process whose sessions run without permission prompts; a second start, wrong options or a touched real server are expensive and hard to undo.

Goal:
Start the M63zs loop driver exactly once with its documented command, so that its first job is building milestone M63zr, with no owner OK asked; then record evidence that the driver is running in the background and that its first step (the build session for M63zr) has started; then check the real server was not restarted, nothing was pushed and main is unchanged. Do not wait for the build to finish.

Relevant Requirements:
.harness/milestones.md section "## M63zt" criteria M63zt-AC2 and M63zt-AC3 (AC139, FR141 (2), (7)). .harness/e2e/routine.md lines 10-40 (commands, files the driver writes under .harness/evidence/e2e/driver/). Pre-check already taken: .harness/evidence/M63zt/rerun/precheck.md (read it first; it holds the real server pid/start time and the git refs to compare against; if its last line is not `Pre-check: OK to start`, STOP and return FAIL without starting anything).

Acceptance Criteria:
- Immediately before starting, re-run `pgrep -fl e2e-driver` and `pgrep -fl e2e-runner` (both empty) and `git -C /Users/ryankenny/Projects/CodingHarnessv2 branch --show-current` (m63zt-driver-rerun, not main). If any differ, do not start; return FAIL.
- Start it exactly ONCE, in the foreground of your shell (the command itself detaches and exits), with exactly:
  `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts start --round 2 --start-at build --milestone M63zr --feature e2e-front-end-screen`
  (--round 2: Run 3 was Round 2; the driver adds 1 when M63zr is DONE, so Run 4 is Round 3 — see e2e-driver-core.ts around line 213.) Record its exit status and printed line (expected `driver started: pid <n>`). Do NOT use nohup, &, or a backgrounded tool call: the start command does the detaching. If it fails, record the output and return FAIL; do not start it a second time.
- Your shell having exited, record in `.harness/evidence/M63zt/rerun/start.md` (each with exact command, exit status, trimmed output, and UTC time):
  1. The start command, exit status and printed line.
  2. `bun run scripts/e2e-driver.ts status` (from server/): running, pid, current step (expected the build step for M63zr).
  3. `ps -o pid=,ppid=,lstart=,command= -p <driver pid>` — the driver process alive; its parent (1 / launchd, or not your shell) showing it outlived the starting shell; and `pgrep -fl caffeinate` showing `caffeinate -i -s -w <driver pid>`.
  4. `cat .harness/evidence/e2e/driver/current-step.json` and `tail -n 20 .harness/evidence/e2e/driver/driver.log`.
  5. `tail -n 10 .harness/evidence/e2e/driver/commands.log` — the line that started the build session (label, pid, command line; prompts are shown only by length) and `ps -o pid=,lstart=,command= -p <that session pid>` showing the session process alive.
  6. A second look at least 2 minutes after the start (separate commands; if foreground `sleep` is refused, spend the time on the other reads and re-check): status still running, the session pid still alive OR, if it has exited, what driver.log says about it (record verbatim; this tells whether a headless session could sign in with the driver's limited environment — an M63zs follow-up). Do NOT intervene either way.
  7. Post-check: real server pid and `lstart` from `lsof -nP -iTCP:7789 -sTCP:LISTEN` and `ps -o pid=,lstart= -p <pid>` — identical to precheck.md; `git rev-parse main origin/main` identical to precheck.md; `git for-each-ref refs/remotes --format='%(refname) %(objectname)'` identical to precheck.md; `grep -c -i 'push' .harness/evidence/e2e/driver/commands.log` and, if non-zero, the matching lines (expected: only deny-rule text, never a `git push` command); `grep -c '7789' .harness/evidence/e2e/driver/commands.log` with matching lines (expected: only the runner's --real-url, which has not run yet, so likely 0).
- Final line of start.md: `Start: driver running pid <n>, first step build M63zr started <UTC time>, session pid <m>` or `Start: NOT OK: <reason>`.

Relevant Files:
- .harness/evidence/M63zt/rerun/precheck.md (read first)
- .harness/e2e/routine.md (lines 10-40)
- server/scripts/e2e-driver.ts (header lines 1-30, start/status), server/scripts/e2e-driver-core.ts (around line 200-215)
- .harness/evidence/e2e/driver/ (files the driver writes; read only)

Files Allowed To Change:
- .harness/evidence/M63zt/rerun/start.md (new)
(The driver itself will write under .harness/evidence/e2e/driver/ and its build session will change .harness/ files, server/ files and branches — that is the driver's work, not yours; do not touch, revert or commit any of it.)

Constraints:
- Start the driver once only. Never run `e2e-driver.ts stop`, never kill or signal the driver, its caffeinate or its sessions.
- Never restart, stop or signal the real server (127.0.0.1:7789); send it nothing (no request is needed for this task).
- Do not touch the test server (no start/stop/restart/move-aside). Do not run the runner.
- Do not git commit, stash, checkout, fetch, pull, push, merge or reset. The build session may switch branches or commit while you look; that is expected — just record what you see.
- Do not edit .harness/milestones.md, .harness/state.json or any code.
- No shell while/until loops; no background tool calls; never write the token anywhere.
- Leave the untracked reports/ and research_notes/ files alone.
- Do not ask the owner anything.

Tests:
No test suite. Validation: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts status` (running, build step), `ps -o pid=,ppid=,lstart=,command= -p <driver pid>`, `ps -o pid=,lstart= -p <real server pid>` against precheck.md, `git rev-parse main origin/main` against precheck.md, and the commands.log lines cited in start.md.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Re-run notes (2026-11-07, after M63zu and M63zv):
- Since M63zu, `start` first runs the same sign-in check as `e2e-driver.ts check` (server/scripts/e2e-driver.ts header lines 16-18) and refuses to start when it fails (terminal message, phone alert, no driver.pid). If it refuses, record the printed message verbatim in start.md, end with `Start: NOT OK: <reason>`, and return FAIL. Do not run it again, do not run `check` separately to retry, and do not change the environment.
- The previous attempt's files under .harness/evidence/e2e/driver/ (outcome.json kind failed-twice, steps/0001-0004) are history; the driver may overwrite or append to them. Record what you see; do not delete or move them first. If `start` refuses because of them, record and return FAIL.
- Never copy the owner's alert topic or phone details (in ~/.config/harness-e2e/alert.json) into start.md or your return; if a log line you quote contains one, replace it with <redacted>.
- The previous attempt's evidence (.harness/evidence/M63zt/precheck.md, start.md) is history: do not edit it.
- Pre-start process check, refined after T3 (precheck.md): `pgrep -fl e2e-driver` also matches leftover zsh tool-wrapper shells whose command text merely mentions "e2e-driver" (T3 saw pids 30717 and 30721, parent 1488). For the "nothing running" check use instead: `pgrep -fl 'e2e-driver.ts run'` (empty), `pgrep -fl 'e2e-runner.ts'` (empty, apart from the same kind of wrapper shell, which you identify with `ps -o pid=,ppid=,command= -p <pid>` and record), `bun run scripts/e2e-driver.ts status` (not running), and no `.harness/evidence/e2e/driver/driver.pid`. A wrapper shell is not a driver; record it and carry on. Do not kill or signal it.
