TASK M63zzx-T2 — make server/scripts/e2e-runner-failures.test.ts pass by fixing its stub fixtures only

Tier: Mid (sonnet). Routing: tier=Mid model=sonnet reason_code=ORDINARY_IMPLEMENTATION detail="cause known (.harness/evidence/M63zzx/causes.md); fixture rewrite with a clear oracle"

Goal:
All 8 tests in server/scripts/e2e-runner-failures.test.ts pass (M63zk-AC1 stuck job, M63zk-AC1 stopped job, M63zk-AC2 stall, M63zk-AC2 refused route, plan guard M63zk-AC2 among them), with no expect(...) line changed or removed.

Cause (read .harness/evidence/M63zzx/causes.md first): commit 9872f3f3 (M63zzr T3) made main() run with checkMenu: true (server/src/index.ts mainJobsOptions). With the menu on, server/src/jobs/checkMenu.ts:~662 rejects `then: [{new_step}]` checks, and the job-proposal call's reply shape became `feature,scenarios,not_checked`. This file's stub model still answers with new_step checks (checkFor/ANN) and the old `feature,scenarios` key, so the feature pauses before any job exists. scripts/e2e-stub-model.ts was updated for the menu in that commit (MENU_CHECK etc.) — follow its pattern. The "stopped job" test also holds its job on a `kind.startsWith("files")` model call that a menu job never makes, so it times out at 120 s, which kills the shared test server and cascades into stall/refused route/plan guard; pick a hold point a menu job actually reaches (look at which model-call kinds a menu job makes, e.g. in e2e-stub-model.ts / server/src/jobs).

Relevant Requirements: FR168 (3), AC167 (e); milestone M63zzx-AC2, AC3, AC4.

Acceptance Criteria:
- `cd server && bun test scripts/e2e-runner-failures.test.ts` → 0 fail (record pass count and time).
- `git diff 3893f3d3 -- server/scripts/e2e-runner-failures.test.ts | grep -E '^[-+].*expect\('` prints nothing: no expect line added, changed or removed. Only stub/fixture code (stub model replies, hold points, helper constants) changes.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/scripts/e2e-runner-failures.test.ts
- server/scripts/e2e-stub-model.ts (pattern only)
- server/src/jobs/checkMenu.ts, server/src/index.ts (read only)
- .harness/evidence/M63zzx/causes.md

Files Allowed To Change:
- server/scripts/e2e-runner-failures.test.ts (fixture/stub code only, no expect line)

Constraints:
- Follow existing repository patterns. Do not change production code. Do not weaken tests: no expect line changed, removed, skipped, or test made .skip/.todo; do not raise timeouts to paper over a hang.
- If passing truly requires changing an expect line, STOP and return BLOCKED naming the exact line(s) and why.
- Run tests in the foreground only; never background; never the whole suite. Never contact 127.0.0.1:7789 and never start the fix-loop driver. Another worker is concurrently editing server/scripts/e2e-runner.test.ts — do not touch it. Do not touch the untracked server/scripts/e2e-runner-package.test.ts. Do not commit, stash, checkout or reset.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-failures.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
