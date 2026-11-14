TASK M63zzzzzk-T2 — Restart the test server the driver's way, then start ONE live fresh run of e2e-front-end-screen through the e2e runner, detached

Routing: tier Mid, model sonnet, reason_code NOT_LOW_RISK, detail: restarts the test server and starts a real long-running (about 65 min) run; a second start, a resumed run, or any contact with the owner's real server is expensive.

Goal:
The test server on 127.0.0.1:7799 runs the current commit (restarted exactly as the driver's restartServer(feature, true) does), and exactly one fresh run of e2e-front-end-screen is started through the e2e runner as a detached process that survives this shell, writing its run folder under .harness/evidence/e2e/ and its exit code to a marker file when it finishes. You do NOT wait for the run to finish.

Relevant Requirements:
.harness/milestones.md "## M63zzzzzk", criterion M63zzzzzk-AC2 (FR226, AC225). Readiness record: .harness/evidence/M63zzzzzk/readiness.md (must end `Readiness: OK to run`; if it does not, stop and return FAIL).

Acceptance Criteria:
- Restart, from /Users/ryankenny/Projects/CodingHarnessv2/server, each step checked, in this order (mirrors server/scripts/e2e-driver.ts restartServer ~lines 384-400): `bun run scripts/test-server.ts stop`; `bun run scripts/test-server.ts status` (must start with "not running"); `bun run scripts/test-server.ts move-aside --project e2e-front-end-screen` (record its "moved: ..." or "nothing to move: ..." line); `bun run scripts/test-server.ts start`; `bun run scripts/test-server.ts status` (must start with "running"). Record each command, exit status and output, plus the new pid's `ps -o pid=,lstart=,command= -p <pid>`. If any step fails, stop and return FAIL with the output; do not retry more than once.
- Pick a run id in the runner's format: UTC time with ':' and '.' replaced by '-' plus '-' and 6 lowercase alphanumerics, e.g. `2026-11-14T10-05-13-161Z-ab12cd` (see newRunId in server/scripts/e2e-driver*.ts for the exact format and copy it). Let EV=/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence and FEAT=the driver's default featuresPath as an absolute path (grep featuresPath in server/scripts/e2e-driver.ts).
- Record `git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD` as the code commit immediately before the start.
- Start the runner ONCE, detached, from server/, with the same fresh-run arguments the driver uses (e2e-driver.ts ~lines 434-439) and NO --real-url / --real-token-file and NO --resume-from:
  `cd /Users/ryankenny/Projects/CodingHarnessv2/server && nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features "<FEAT>" --name e2e-front-end-screen --out-dir "<EV>/e2e/<RUNID>" > "<EV>/M63zzzzzk/runner-stdout.log" 2>&1; echo $? > "<EV>/M63zzzzzk/runner-exit"' > /dev/null 2>&1 &`
  The call itself must return within seconds (it must not wait for the run). Then confirm once, after a few seconds (a single `sleep 5` inside the same command is fine), with `pgrep -fl e2e-runner` that exactly one runner process exists, and that `<EV>/e2e/<RUNID>/` or runner-stdout.log has begun to appear.
- Write `/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzk/start.md` with: UTC times, each restart command/exit/output, the code commit, the run id, the full runner command line (no token values), the runner pid(s), the marker file paths (runner-stdout.log, runner-exit), and the owner's real server pid and `ps -o lstart=` read again via `lsof -nP -iTCP:7789 -sTCP:LISTEN` (must equal the readiness record's).
- Nothing else is started: never `e2e-driver.ts start`, never a second runner.

Relevant Files:
- server/scripts/e2e-driver.ts (restartServer ~384-400, run step ~403-470, TEST_URL line 72, newRunId, featuresPath default)
- server/scripts/test-server.ts (stop/status/move-aside/start)
- server/scripts/e2e-runner.ts (usage lines 6-22, 733)

Files Allowed To Change:
- .harness/evidence/M63zzzzzk/start.md (create)
- .harness/evidence/M63zzzzzk/runner-stdout.log, .harness/evidence/M63zzzzzk/runner-exit (written by the runner wrapper)
- .harness/evidence/e2e/<RUNID>/ (written by the runner)
- whatever test-server.ts itself writes under the test home (~/.phone-models-test) during stop/move-aside/start

Constraints:
- Never make any HTTP request to 127.0.0.1:7789; never stop/restart the process listening there. Never print or copy a token.
- Do not edit any source or test file. Do not commit. No git fetch/pull/push.
- Keep every shell call in the foreground and short (under ~60 s); the long run is only ever the detached nohup process. No polling loops.
- Package downloads by the run from the normal registry are allowed (owner standing OK).

Tests:
test -s /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzk/start.md && pgrep -fl e2e-runner && cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status

Return:
- Summary (include the run id, runner pid, code commit)
- Files changed
- Tests run
- Test result
- Unresolved issues
