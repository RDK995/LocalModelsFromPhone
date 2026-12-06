TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "append one name to a constant, the one owner-OK'd list assertion, new tests whose assertions this packet states, and commit-ready fixtures".

Goal:
"jest" becomes a bun:test name (FR203 (2)): append "jest" to BUN_TEST_NAMES in server/src/jobs/redCrash.ts, so the existing red-step machinery (addMissingBunTestImports, the @jest/globals move, brokenRunnerNameOnly) treats `jest` like the other names.

Relevant Requirements:
- FR203 (2) and (5): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3822-3865. AC202 (d), (f): lines 5518-5526.
- Milestone M63zzzzg, criterion M63zzzzg-AC1 (.harness/milestones.md, section "## M63zzzzg").

What to build:
1. server/src/jobs/redCrash.ts lines 27-38: append "jest" as the last element of BUN_TEST_NAMES (11 names). Nothing else in redCrash.ts should need to change; if it does (e.g. a regex hard-codes the names), make the smallest change and say why.
2. The ONE owner-approved existing assertion change: server/src/jobs/redCrash.test.ts lines 181-192, the `expect(BUN_TEST_NAMES).toEqual([...])` list: append `"jest",` after `"spyOn",`. Owner's OK recorded 2026-11-11 ("Yes, 10 to 11 (Recommended)"). No other line of redCrash.test.ts and no other existing test file may change.
3. New test file server/src/jobs/redCrashJest.test.ts (bun:test; follow redCrash.test.ts style; read how addMissingBunTestImports and brokenRunnerNameOnly are called there). Tests:
   a. A red test source that calls `jest.spyOn(console, "log")` (and uses describe/it/expect) and imports only `{ describe, it, expect } from "bun:test"` comes out of addMissingBunTestImports with `jest` in its bun:test import, and the result reports `jest` among the added names.
   b. A source with `import { jest } from "@jest/globals";` (plus a bun:test import or none, as the existing @jest/globals tests do) comes out with jest moved into the bun:test import and no @jest/globals import left.
   c. brokenRunnerNameOnly on a bun test output whose only failure line is `ReferenceError: jest is not defined` returns non-null, the same way the existing tests do for another name (copy the output shape of an existing case, e.g. for `describe` or `mock`, and change only the name).
   d. A source that already imports jest from bun:test is unchanged (no duplicate).
   Red first: run the new file before step 1 and record that a-c fail; then make step 1 and see them pass.
4. These four untracked fixture files exist already and must stay byte-identical (they are committed with this task; do not edit them): server/fixtures/plan-replies/replies/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__plan-1.json, ...__split-1.json, server/fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a1.json, ...__t0-a4.json. The plan replay and red replay below read them; if either replay fails because of them, report it (do not edit known-wrong.json or the fixtures) and return FAIL with the output.

Relevant Files:
- server/src/jobs/redCrash.ts
- server/src/jobs/redCrash.test.ts (only lines 181-192)
- server/src/jobs/redCrashJest.test.ts (new)

Files Allowed To Change:
- server/src/jobs/redCrash.ts
- server/src/jobs/redCrash.test.ts (only the BUN_TEST_NAMES list at 181-192: append "jest")
- server/src/jobs/redCrashJest.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests: apart from the one list append above, no existing expect line changes; if any other existing test breaks, stop and return FAIL with the output (do not edit it).
- No git commands that change the repository (no add, commit, stash, checkout, reset, restore, clean). Other people's uncommitted/untracked files (.harness/evidence/, reports/, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) are not yours; leave them alone.
- Another worker is editing .harness/milestones.md at the same time; do not touch .harness/.
- Never contact 127.0.0.1:7789, never use launchctl, never start/restart any server, never copy tokens anywhere. Run every command once in the foreground; no sleep/poll loops; never background a test. No full test suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redCrashJest.test.ts src/jobs/redCrash.test.ts src/jobs/redContent.test.ts && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the red run's failing output, briefly)
- Test result (pass/fail counts per command)
- Unresolved issues
