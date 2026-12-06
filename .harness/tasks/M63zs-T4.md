TASK M63zs-T4 — Driver command: real steps, background start, stop, status, keep-awake

Routing: tier Mid, model sonnet, reason_code NOT_EASILY_VERIFIED, detail: process lifecycle (detached start, caffeinate, stop of a running child) is checked by process facts rather than a pure assertion.

Depends on (already committed on this branch): server/scripts/e2e-driver-core.ts (T2: runLoop, DriverSteps, RoundLogSink), server/scripts/e2e-driver-sessions.ts (T3: sessionCommand, expectedOutputs, refuseMain, SESSION_TIME_LIMITS_MS), server/scripts/e2e-alert.ts (T1: sendAlert). Read them; do not change their exported behaviour.

Note (2026-11-07): server/scripts/e2e-alert.ts is being switched from Messages to ntfy by task T1c in parallel with this task. `sendAlert(text, opts)` keeps its signature and `opts.toFile` file transport; call only those. Do not edit e2e-alert.ts or its test, and never make a real alert send — tests and any manual run use `--alert-to-file`.

Goal:
`server/scripts/e2e-driver.ts`: the one command that starts the loop driver in the background, stops it, and reports its status, wiring the core loop to real step implementations: the runner and test-server control done by the driver itself, judgement steps as fresh `claude` processes from T3, the round log through the existing helper, and the alert through T1.

Relevant Requirements:
.harness/requirements.md FR141 (1668-1698), FR137 (1572-1609), FR134-FR136 (1540-1571). .harness/e2e/routine.md (commands for the runner, test server, move-aside and round log are in Fixed facts, (1), (5) and the Round log format).

Acceptance Criteria:
- `cd server && bun run scripts/e2e-driver.ts start [options]` launches `bun run scripts/e2e-driver.ts run [same options]` as a detached child (own process group, stdio to `<stateDir>/driver.log`, unref'd), writes `<stateDir>/driver.pid`, prints `driver started: pid <n>` and exits 0 at once; refuses (exit 1) when a driver from the pid file is still alive. The child keeps running after the starting shell exits.
- `run`: starts `caffeinate -i -s -w <own pid>` (keeps the Mac awake while the driver lives; record its pid in driver.log), builds DriverSteps and calls `runLoop`, writes `<stateDir>/outcome.json` (DriverOutcome) at the end, removes driver.pid, exits 0.
- `stop`: writes `<stateDir>/stop-request`, sends SIGTERM to the driver pid; the driver sets stopRequested, terminates its current child step's process group (SIGTERM, then SIGKILL after 20 s), the core then ends with "stop-requested" (round log ended, alert sent), and exits. `stop` waits up to 60 s for the pid to exit (a bounded program loop, not a shell loop), prints `driver stopped` and exits 0; exit 1 if it is still alive. Commits and the round log are left in place.
- `status` prints running/not running with pid, current step (from `<stateDir>/current-step.json`, written by the driver at each step start) and exits 0.
- Options (all with defaults for the real loop): `--state-dir` (default `.harness/evidence/e2e/driver`), `--round-log` (default `.harness/evidence/e2e/round-log.md`), `--features` (default `.harness/e2e/test-features.json`), `--evidence-dir` (default `.harness/evidence/e2e`), `--claude-bin` (default `~/.local/bin/claude`), `--runner-cmd`, `--test-server-cmd` (defaults: `bun run scripts/e2e-runner.ts` and `bun run scripts/test-server.ts` from server/), `--alert-to-file <path>` (use T1's file transport instead of the phone), `--round <n>`, `--start-at build --milestone <id> --feature <name>`, `--real-url` (default `http://127.0.0.1:7789`; passed to the runner only for its read-only busy check; `--no-real-url` omits it entirely).
- Real steps: run = test-server status (start if not running), runner spawned with the routine (1).4 arguments (token FILES only, never token values), waited with a 3 h limit, exit 0 pass / 1 fail / other or time limit = not finished; run id = the new folder under evidence-dir; code commit = `git rev-parse HEAD` before; realServerBusy from the run's report. diagnose/plan-fix/build/review = spawn `sessionCommand(...)` with its time limit (killed at the limit = not finished, non-zero exit = not finished, any `expectedOutputs` missing = not finished "no result"); diagnose reads diagnosis.json; plan-fix reads fix-plan.json (milestone null + stop -> treat as the FR137 assertions stop: finished, and the core must stop — map it to `fixProposed`-style stop by returning milestone undefined with reason; coordinate with the core's interface: if the core has no such path, return `finished: true, milestone: undefined` and document; the orchestrator will check); build/review read the milestone's `status` from `.harness/state.json` after the session. restart = test-server stop, status (must be not running), move-aside `--project <feature>` when asked (record the printed `moved: `/`nothing to move: ` line), start, status. branchCheck = `git rev-parse --abbrev-ref HEAD` through `refuseMain`. Round log sink = the existing helper module server/scripts/e2e-round-log.ts (import its functions; add new exported functions there only if needed for `addRun`/`step`/`end`, without changing any existing function's behaviour or any existing test).
- Every child process the driver starts, and its command line (with no token), is appended to `<stateDir>/commands.log` with its pid, so a practice run can show each judgement step was its own fresh process.
- Tests `server/scripts/e2e-driver.test.ts` (red first), using tiny fake executables written to a temp dir (fake claude that writes the expected outputs or exits 1 or sleeps past a short limit; fake runner that makes a run folder and exits 0/1; fake test-server): each real step's finished/not-finished mapping (crash, no result, time limit made short); start -> status running -> stop -> not running with outcome.json kind "stop-requested" and the round log ended; start refused when already running; commands.log lists one fresh pid per judgement step; with `--no-real-url` no command line contains 7789.

Relevant Files:
- server/scripts/e2e-driver-core.ts, server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-alert.ts (dependencies)
- server/scripts/e2e-round-log.ts, server/scripts/e2e-round-log.test.ts, server/scripts/e2e-round-log-standing-ok.test.ts
- server/scripts/test-server.ts (detached child + pid file pattern), server/scripts/e2e-runner.ts, server/scripts/e2e-dry-run.ts

Files Allowed To Change:
- server/scripts/e2e-driver.ts (new)
- server/scripts/e2e-driver.test.ts (new)
- server/scripts/e2e-round-log.ts (additions only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; existing tests' assertions unchanged. Red, green, refactor.
- Do NOT start the real driver (no `start` without fakes), do not start any live runner, do not start a real `claude` session, never contact 127.0.0.1:7789, and leave the running test server (port 7799) alone — tests use fakes only.
- Never push; never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`; that is your shell commands only.
- Tests must not leave background processes behind (kill what they start in afterEach).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
