TASK M63zs-C1 — Cycle 1 corrections F1, F2, F4, O1, O2, O3: the driver stops with the right reason and always alerts

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: several behaviour changes across the driver core and CLI with tests as oracle; no structural risk.

Context: read the findings F1, F2, F4, O1, O2 and O3 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zs-cycle1.md (each has Problem, Evidence and Suggested correction). The driver is server/scripts/e2e-driver-core.ts (runLoop, attempt(), StopKind, alertText, finish) and server/scripts/e2e-driver.ts (CLI, real steps, run(), makeRoundLogSink). Alert text is shown on the owner's phone: plain words, no jargon, ends with what the owner is asked to decide.

Goal / Acceptance Criteria:
- F1: in attempt(), when a step attempt returns not finished and deps.stopRequested() is true, throw StopSignal("stop-requested", ...) instead of retrying or counting a failure. New core test: stopRequested turns true during attempt 2's fn(); outcome kind is "stop-requested", one alert, with the stop-requested text.
- F2(a): new StopKind "fix-needs-test-change". When plan-fix's fix-plan.json says `{"milestone": null, "stop": <reason>}`, the driver's planFix step reports this stop (e.g. returns finished with a stop reason, or another shape you choose) and the core throws StopSignal("fix-needs-test-change", ...) without a second attempt. Its alertText says in plain words that the fix would need an existing test's checks changed, gives the clipped reason, and asks whether that should be allowed. Core test for the text and the stop; driver test (e2e-driver.test.ts, using the existing fake-step/fake-claude setup) showing a plan-fix stop reaches outcome kind "fix-needs-test-change", not "failed-twice". Remove the now-unneeded planStops not-finished mapping if it becomes dead.
- F2(b): reword the "real-server-busy" alertText: the failed run stalled because the owner's real server was busy at the time; ask when it should be re-run. It must no longer say that fixing needs a change to the real server. Core test asserting the new wording (and absence of "change to your real server").
- F4: in run()'s catch (driver-error path, e2e-driver.ts ~522-528), send one plain-words alert through the same sendAlert / --alert-to-file path (e.g. "The test loop stopped because of an unexpected problem in the driver itself. Last note: <clipped reason>. Can you take a look?") and try to end the round log; guard each so a failure there is logged, not thrown; outcome.json stays {kind: "driver-error", ...}. Driver test that forces an error (e.g. a features file that is not JSON, or --start-at build without --milestone) and checks the alert-file line and the driver-error outcome.
- O1: AlertDetail gets a `sessions` field; the session-limit text says "(<n> working sessions)" instead of "rounds so far". Test.
- O2: makeRoundLogSink uses the configured evidence folder (cfg.evidenceDir / the same runFolderOf logic as e2e-driver.ts:209-212) for the "Run folder" line instead of the hard-coded .harness/evidence/e2e/<runId>/. Test.
- O3: the FR138 pass streak resets to 1 when a pass's run.codeCommit differs from the previous pass's commit. Core test.
- If .harness/e2e/routine.md states any of these as a known gap or describes the old texts (e.g. (3).4 "plan-fix ... surface as failed-twice", the stops/alerts list, the real-server-busy wording), update those sentences to match. Do NOT change the "Entry (one per run):" code block or any field label the round-log helper parses.
- All commands under Tests exit 0 with 0 fail.

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-core.test.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver.test.ts
- .harness/e2e/routine.md

Constraints:
- Red, green, refactor: write or change the failing test first, then the code. Do not weaken, delete or loosen any existing assertion; an existing test may only change where this packet says its expected text changes.
- Never send a real alert (tests use --alert-to-file or an injected sender). Never read ~/.config/harness-e2e/alert.json. Never contact 127.0.0.1:7789. Never write any ntfy topic or phone number into the repo, logs or output.
- Do not run the whole server suite; run only the commands under Tests, in the foreground (never background a test run).
- The project PreToolUse hook rejects Bash commands containing the words `while` or `until`.
- Do not commit. Never push. Never `git stash`. Never `git add -A`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-alert.ts scripts/e2e-alert.test.ts scripts/e2e-driver-core.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.ts

Return:
- Summary (per finding: what changed and which test covers it)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status of each command)
- Unresolved issues
