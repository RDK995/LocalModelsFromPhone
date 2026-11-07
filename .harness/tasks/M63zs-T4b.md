TASK M63zs-T4b — Correction to T4: strict typecheck error in the driver test, two missing assertions

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one type error and two assertions found by the T4 verifier (.harness/evidence/M63zs-T4-verifier.log).

Context: T4 (server/scripts/e2e-driver.ts, e2e-driver.test.ts, additions to e2e-round-log.ts; uncommitted in the working tree) passes its tests (34 pass) but the strict tsc fails:
`scripts/e2e-driver.test.ts(43,8): error TS2367: This comparison appears to be unintentional because the types '"0" | "1" | "2"' and '"sleep"' have no overlap.` (inside fakeRunner: `exit ${mode === "sleep" ? 0 : mode}`).

Goal / Acceptance Criteria:
- Fix the type error in the test only: if any test calls fakeRunner with a sleeping mode, widen `mode`'s type to include "sleep" (and keep the branch); if none does, remove the dead branch. Do not change any assertion's meaning.
- In the existing lifecycle test ("start -> status running -> second start refused -> stop -> ..."), add assertions that the `stop` command printed `driver stopped` and exited 0 (it already runs; assert on its captured output/exit).
- In the same test, strengthen the caffeinate check: driver.log or commands.log shows the caffeinate command with the arguments `-i -s -w <driver pid>` (assert the pid equals the driver's pid from driver.pid/`driver started: pid <n>`). If the driver does not currently log the argument form, add it to the existing caffeinate log line in e2e-driver.ts (additions only, one line).
- No other change to e2e-driver.ts behaviour.

Files Allowed To Change:
- server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver.ts (only the caffeinate log line, if needed)

Constraints:
- Do not weaken tests. Do not run the real driver, a real runner or a real claude session; never contact 127.0.0.1:7789; leave port 7799 alone. Tests must leave no background processes.
- Never push; never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`, and forbids foreground sleep.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-round-log.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
