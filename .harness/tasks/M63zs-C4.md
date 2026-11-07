TASK M63zs-C4 — Cycle 2 corrections N1 and O-a (code part): an empty plan-fix stop never starts a build; a driver error before the loop starts does not end an earlier loop's round log

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: input validation in planFix and the core's plan check, plus a guard on the driver-error path; driver and core tests are the oracle.

Context: read findings N1 and O-a in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zs-cycle2.md (Suggested correction in each). Code: server/scripts/e2e-driver.ts planFix (~lines 329-340) and run()'s catch block (~lines 523-541, endRoundLog on the error path); server/scripts/e2e-driver-core.ts body() (~lines 253-257: `if (plan.stop)`, then `plan.milestone ?? ""` passed to buildAndReview). server/scripts/e2e-round-log.ts endRoundLog appends to the last entry of the round log file.

Acceptance Criteria:
- N1 (driver): planFix accepts a stop only when `typeof j.stop === "string" && j.stop.trim() !== ""`; `{"milestone": null, "stop": ""}` and a whitespace-only stop return `{ finished: false, reason: "no result: fix-plan.json is not valid" }`. A non-empty stop and a non-empty milestone string keep their current results.
- N1 (core): the stop check is `plan.stop !== undefined` (throws fix-needs-test-change as now), and buildAndReview is never called with an empty or missing milestone: a plan result that is finished but has neither a non-empty milestone nor a stop is treated as the step not finishing (it counts toward failed-twice like any unfinished step). Choose the simplest consistent way and say which in the Summary.
- N1 tests: a driver test (e2e-driver.test.ts) where the fake plan-fix session writes `{"milestone": null, "stop": ""}` asserts no build session is spawned; a core test (e2e-driver-core.test.ts) for a plan result `{ finished: true }` with neither milestone nor stop asserts build is never called and the loop does not end as fix-needs-test-change.
- O-a: run()'s error path calls endRoundLog only once runLoop has started (e.g. a flag set when runLoop is entered or when the first step begins); a driver error before that (e.g. a features file that is not JSON, the existing F4 test) leaves the round log file byte-for-byte unchanged. Extend the existing F4 driver test (non-JSON features file) to assert the round log is unchanged (or not created). The driver-error alert is still sent once in that case.
- No existing assertion is weakened, deleted or loosened.
- All commands under Tests exit 0 with 0 fail.

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-core.test.ts

Constraints:
- Red, green, refactor: write the failing tests first, then the code.
- Never send a real alert (tests use --alert-to-file or an injected sender). Never read ~/.config/harness-e2e/alert.json. Never contact 127.0.0.1:7789. Never write any ntfy topic or phone number into the repo, logs or output.
- Do not run the whole server suite; run only the commands under Tests, in the foreground (never background a test run).
- The project PreToolUse hook rejects any Bash command containing the shell loop keywords (the words spelled w-h-i-l-e and u-n-t-i-l), even inside quotes or file text. Use the Write/Edit tools for file content containing them.
- Do not edit .harness/e2e/routine.md (another task owns it). Do not commit. Never push. Never `git stash`. Never `git add -A`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-alert.ts scripts/e2e-alert.test.ts scripts/e2e-driver-core.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
