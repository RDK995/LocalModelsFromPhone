TASK M63zs-C4b — Cycle 2 correction N1 test gap: planFix's rejection of an empty or whitespace-only stop is asserted directly

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: test-only addition from assertions stated here, beside existing direct planFix tests.

Context: task M63zs-C4 (packet /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zs-C4.md, finding N1 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zs-cycle2.md) changed planFix in server/scripts/e2e-driver.ts so a stop is accepted only when `typeof j.stop === "string" && j.stop.trim() !== ""`; otherwise it returns `{ finished: false, reason: "no result: fix-plan.json is not valid" }`. Its verifier found no test feeding a whitespace-only stop and no test asserting that reason string. server/scripts/e2e-driver.test.ts already has direct planFix tests ("planFix reads the milestone from fix-plan.json", and the one with stop "would change a test", ~line 231): follow their setup exactly.

Acceptance Criteria:
- New test(s) in e2e-driver.test.ts call planFix directly (same setup as the existing planFix tests) with fix-plan.json `{"milestone": null, "stop": ""}` and with `{"milestone": null, "stop": "   "}`, and assert each result is `finished: false` with reason exactly "no result: fix-plan.json is not valid" (and no `stop` field).
- No production code changes. No existing test or assertion is changed, weakened or deleted; additions only.
- All commands under Tests exit 0 with 0 fail.

Files Allowed To Change:
- server/scripts/e2e-driver.test.ts

Constraints:
- Never send a real alert. Never read ~/.config/harness-e2e/alert.json. Never contact 127.0.0.1:7789. Never write any ntfy topic or phone number.
- Run only the commands under Tests, in the foreground (never background a test run).
- The project PreToolUse hook rejects any Bash command containing the shell loop keywords (the words spelled w-h-i-l-e and u-n-t-i-l), even inside quotes; use the Edit tool for file changes.
- Do not commit. Never push. Never `git stash`. Never `git add -A`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-alert.ts scripts/e2e-alert.test.ts scripts/e2e-driver-core.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
