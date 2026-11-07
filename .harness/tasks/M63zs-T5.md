TASK M63zs-T5 — Practice run with fake steps: four scenarios, evidence filed

Routing: tier Mid, model sonnet, reason_code NOT_EASILY_VERIFIED, detail: proof run of a background process lifecycle; evidence is process facts and logs.

Depends on (committed on this branch): server/scripts/e2e-driver.ts (T4: start|run|stop|status and its options), e2e-driver-core.ts (T2), e2e-driver-sessions.ts (T3), e2e-alert.ts (T1). Read them; do not change their behaviour except adding a `--practice` path if T4 did not provide one.

Goal:
A practice mode of the driver that uses fake steps (no real model, no live run, no real or test server) and a script that runs it through four planted scenarios from the driver's own documented `start`/`stop` commands, filing the evidence for M63zs-AC1, AC2, AC3 and AC5.

Acceptance Criteria:
- Fake executables under `server/scripts/fixtures/e2e-driver-practice/`: a fake `claude` (reads the prompt from its `-p` argument, decides what to write from the step and a scenario file, writes the expected outputs — diagnosis.md/diagnosis.json, fix-plan.json, or the milestone status in a PRACTICE state file the driver's build/review step reads — and logs its own pid and step), a fake runner (makes a run folder with a report, exits 0 pass / 1 fail per the scenario), a fake test-server control (start/stop/status/move-aside printing the real one's lines, touching nothing outside the practice folder). The driver must not need code changes to use them beyond its existing `--claude-bin`, `--runner-cmd`, `--test-server-cmd`, `--alert-to-file`, `--no-real-url`, `--state-dir`, `--round-log`, `--evidence-dir`, `--features` options (if a path such as the state.json the build step reads is not overridable, add an option to e2e-driver.ts, additions only).
- `server/scripts/e2e-driver-practice.ts` runs four scenarios, each in its own folder under `.harness/evidence/e2e/practice/<scenario>/` (state dir, round log, alerts file, commands.log, driver.log, outcome.json), each started as `sh -c 'bun run scripts/e2e-driver.ts start ...; exit 0'` so the starting shell exits at once:
  1. `full`: three practice features; run 1 pass -> run 2 fail -> diagnose -> plan-fix -> build (REVIEW) -> review (DONE) -> restart with move-aside -> re-run pass -> next pass -> next pass -> end condition, one alert.
  2. `no-fix`: first run fails, diagnosis has fix_proposed false -> stops, one alert with the plain-words reason.
  3. `failed-twice`: first run fails, the diagnose session crashes twice -> stops "failed-twice", one alert.
  4. `stop-command`: a step that runs long; while it runs, the script calls `bun run scripts/e2e-driver.ts stop ...`; the driver ends "stop-requested", round log ended and kept, one alert.
- For each scenario the script records into `.harness/evidence/e2e/practice/summary.md`: the starting shell's pid and that it had exited while the driver pid was still alive (kill -0 check), that a `caffeinate -i -s -w <driver pid>` process existed while it ran (from `ps`), the order of steps from the round log, the count of distinct judgement-step pids in commands.log against the count of judgement steps, the alert line(s), outcome.json kind, and a check that no command line in commands.log or the driver log contains `7789`. The script exits 0 only when all four scenarios match their expected outcome.
- Test `server/scripts/e2e-driver-practice.test.ts` (red first) runs the practice script against a temp output folder and asserts the four outcomes, step orders, one alert each, distinct pids, caffeinate seen, no 7789; must leave no background processes.
- Then run the practice script once for real into `.harness/evidence/e2e/practice/` and leave its output there (it is the milestone's evidence).

Relevant Files:
- server/scripts/e2e-driver.ts, e2e-driver-core.ts, e2e-driver-sessions.ts, e2e-alert.ts
- server/scripts/e2e-dry-run.ts (existing practice-style script, its out-dir handling)
- .harness/e2e/routine.md

Files Allowed To Change:
- server/scripts/fixtures/e2e-driver-practice/** (new)
- server/scripts/e2e-driver-practice.ts (new)
- server/scripts/e2e-driver-practice.test.ts (new)
- server/scripts/e2e-driver.ts (additions only: an override option if needed)
- .harness/evidence/e2e/practice/** (new, evidence)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. Red, green, refactor.
- No real `claude` session, no live runner, no contact with 127.0.0.1:7789, and do not touch the running test server on port 7799 or ~/.phone-models-test.
- Never push; never `git stash`. Do not commit.
- Alerts in the practice run go only to the scenario's alerts file via `--alert-to-file`. Never send a real alert (no ntfy request, no HTTP to any ntfy server), and never read or copy ~/.config/harness-e2e/alert.json; the owner's ntfy topic and alert address must appear in no file, log or evidence you write.
- Only stop/kill processes the practice run itself started (by pid you recorded). A pre-existing `caffeinate -i -t 300` process not started by this work must be left alone; do not `pkill caffeinate`.
- Run the test in the foreground (never background a test run). Give the bun test a timeout long enough for the four scenarios.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`; that is your shell commands only.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-practice.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
