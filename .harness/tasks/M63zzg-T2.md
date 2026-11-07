TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - wiring an existing writer into two driver steps with driver tests; ordinary implementation.

Goal:
The fix-loop driver regenerates the run table after every run step and every diagnose step, finished or not, and a table failure is one driver.log line that never changes the step result or stops the loop. Also add one line to the routine naming the table. Red → Green → Refactor.

Relevant Requirements:
FR153 (4), (5), (6) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines ~2052-2058; read FR153 from line 2027 in full). AC151 (e).

Acceptance Criteria:
- M63zzg-AC4: A driver test (runDriver / createSteps with a fake runner and fake claude, as the existing server/scripts/e2e-driver.test.ts tests) shows run-table.md is written after a run step and refreshed after a diagnose step, and that an unreadable or unwritable table path gives one driver.log line while the loop carries on with the same step results; or, if that wiring would change an existing assertion, the wiring is left out, routine.md says to run the script after each run and diagnosis, and Evidence names the assertion (AC151 (e), FR153 (4)).
- M63zzg-AC5 (part): .harness/e2e/routine.md has one line naming .harness/evidence/e2e/run-table.md and how it is made (`cd server && bun run scripts/e2e-run-table.ts`, refreshed by the driver after every run and diagnosis). No existing expect line in any test changes.
Name new tests so their titles contain "M63zzg-AC4".

Design:
- The writer exists: `writeRunTable(evidenceDir, roundLogPath, outPath?)` in server/scripts/e2e-run-table.ts (default out `<evidenceDir>/run-table.md`; throws on failure). Do not change e2e-run-table.ts.
- In server/scripts/e2e-driver.ts `createSteps` (run at ~line 300-341, diagnose at ~344-366), call it with cfg.evidenceDir and cfg.roundLogPath after the step body completes, on every return path (finished or not) — e.g. wrap the step body so the refresh runs in a `finally`-style path, or call a small helper before each return. Wrap the call in try/catch; on failure write exactly one line to driver.log (the driver process's stdout is driver.log — see how runDriver logs at ~line 572-600; follow the existing logging pattern available inside createSteps, adding an optional injectable log/table-path hook to StepsConfig only if needed for the test) such as `run table not written: <message>`; never rethrow, never change the returned StepResult.
- If an optional StepsConfig field is needed to point the table at an unwritable path in tests (e.g. `runTablePath?: string`), add it as optional so existing callers and tests compile unchanged.
- FIRST check (before writing code) whether the wiring would change any existing assertion in e2e-driver.test.ts, e2e-dry-run.test.ts, e2e-round-log.test.ts or the other e2e-driver-*.test.ts files (recon flagged e2e-driver.test.ts ~line 147, 391, 592-593, 627-628, 731-743, which assert on calls, driver.log and steps/ contents, and any readdir of the evidence dir). Writing run-table.md into evidenceDir adds a file there: check every test that lists that folder. If an existing assertion WOULD have to change, do not change it: leave the driver wiring out, add the routine.md line saying to run the script after each run and diagnosis, and report the exact test name and line in Unresolved Issues.
- routine.md: one line only, e.g. in "Where its files live" / near line 40 where the round log is named. Change nothing else in routine.md.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-driver.ts
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-driver.test.ts
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-run-table.ts (read only)
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-driver-core.ts (StepResult, runLoop; read only unless strictly needed)
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/routine.md

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver.test.ts (additions only)
- .harness/e2e/routine.md (one added line)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour: the runner, run folders, round log and its format, every driver step and stop rule, phone alerts stay as they are.
- No existing expect line may change or be removed. Do not weaken tests. No new dependencies.
- Another worker edits server/scripts/e2e-run-table.test.ts concurrently; do not touch it. server/scripts/e2e-runner-package.test.ts is someone else's uncommitted file; do not touch it. Do not touch .harness/evidence/ (others' uncommitted files) or any other .harness file.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never push.
- Never touch the owner's server (127.0.0.1:7789) or launchctl. Do not start the real fix-loop driver (tests with fakes only).
- Focused tests only; no full server suite; no background commands, no sleep/poll loops. Never copy tokens into any file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts && bun test scripts/e2e-dry-run.test.ts && bun test scripts/e2e-round-log.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
