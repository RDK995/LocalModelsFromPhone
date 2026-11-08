TASK M63zzx-T3 — make server/scripts/e2e-runner.test.ts pass without changing any expect line, or prove it cannot

Tier: Mid (sonnet). Routing: tier=Mid model=sonnet reason_code=ORDINARY_IMPLEMENTATION detail="cause known (.harness/evidence/M63zzx/causes.md); fixture rewrite with a clear oracle; one open question about FR131 assertions"

Goal:
All 8 tests in server/scripts/e2e-runner.test.ts pass ("M63zj-AC1/AC2/AC3 from the command line" and "M63zj-AC3 run folder report" among them) with no expect(...) line changed or removed.

Cause (read .harness/evidence/M63zzx/causes.md first): commit 9872f3f3 (M63zzr T3) made main() run with checkMenu: true. The menu rejects `then: [{new_step}]` checks and the proposal reply shape became `feature,scenarios,not_checked`. This file's stub model still answers the old way. scripts/e2e-stub-model.ts shows the menu pattern (MENU_CHECK). The diagnosis worker tried the plain menu-stub rewrite: 7 pass, 1 fail — the command-line test's assertions for two approvals (~:169) and the last approved proposal n=2 named "Shout loudly at Ann" (~:181-182) fail, because those were produced by the FR131 send-back after step-definition exhaustion, and a menu job has no step definitions.

What to try, in order, to keep those expect lines unchanged:
 (b) Make the stub model drive a second proposal through a path the menu job still has — e.g. the FR130 scenario-review send-back (server/src/jobs/jobs.ts ~:397-405) or any other send-back a menu job can reach — so the job is approved twice and the second approved proposal is n=2 "Shout loudly at Ann".
 (c) Look for an existing seam (env var, option, config) by which the TEST's server setup can run that test with the check menu off, without any production code change. Only use it if it already exists.
If neither works, return BLOCKED (not FAIL) with: the exact expect lines (file:line, verbatim) that cannot hold, why, what you tried for (b) and (c), and leave the file with the best fixture-only version that passes every other test (report its counts).

Relevant Requirements: FR168 (3), AC167 (e); milestone M63zzx-AC1, AC3, AC4.

Acceptance Criteria:
- `cd server && bun test scripts/e2e-runner.test.ts` → 0 fail (record pass count).
- `git diff 3893f3d3 -- server/scripts/e2e-runner.test.ts | grep -E '^[-+].*expect\('` prints nothing.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/scripts/e2e-runner.test.ts
- server/scripts/e2e-stub-model.ts (pattern only)
- server/src/jobs/checkMenu.ts, server/src/jobs/jobs.ts, server/src/index.ts (read only)
- .harness/evidence/M63zzx/causes.md

Files Allowed To Change:
- server/scripts/e2e-runner.test.ts (fixture/stub code only, no expect line)

Constraints:
- Follow existing repository patterns. Do not change production code. Do not weaken tests: no expect line changed, removed, skipped or made .skip/.todo.
- Run tests in the foreground only; never background; never the whole suite. Never contact 127.0.0.1:7789 and never start the fix-loop driver. Another worker is concurrently editing server/scripts/e2e-runner-failures.test.ts — do not touch it. Do not touch the untracked server/scripts/e2e-runner-package.test.ts. Do not commit, stash, checkout or reset.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
