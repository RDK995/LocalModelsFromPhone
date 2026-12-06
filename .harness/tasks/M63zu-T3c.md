TASK M63zu-T3c — tests for signInCheck's out-of-usage and failed branches and its commands.log line

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "tests written from assertions stated here against committed code".

Goal:
T3 (committed) added signInCheck in server/scripts/e2e-driver.ts (~lines 393-425) and the `check` command. Its verifier found three behaviours with no test. Add tests for them; change no production code unless a test exposes a real defect (then stop and report instead of fixing).

Relevant Requirements:
FR142 (1)-(2), AC140; milestone M63zu-AC2, AC3.

Acceptance Criteria (tests added in server/scripts/e2e-driver.test.ts beside the existing `check` tests in the "start, status, stop" describe, using the same fakeClaude/--claude-bin pattern; or calling the exported signInCheck directly with claudeBin set to a fake):
- Out of usage: a fake printing `{"type":"result","is_error":true,"result":"Claude AI usage limit reached|1767225600"}` (or whatever usage-limit form classifySessionAnswer in server/scripts/e2e-driver-sessions.ts recognises — read it and use a form it classifies as out-of-usage) and exiting 1 -> signInCheck returns ok false, kind "out-of-usage", message containing "out of usage"; `check` exits 1 and prints that message.
- Failed: (a) a fake that prints nothing and exits 3 -> kind "failed" with a non-empty message; (b) a claudeBin path that does not exist -> kind "failed", no throw; (c) a fake that sleeps longer than a small timeoutMs passed to signInCheck (e.g. timeoutMs 500, fake sleeps 5) -> kind "failed". Keep the test fast; make sure the sleeping fake is killed.
- commands.log: after a `check` run with a fake whose environment would include USER, the commands.log line written for the check contains "--max-turns 1" and does not contain "USER=", "HOME=", "PATH=" or the full prompt text ("Reply with the single word ok").
- No existing test or expect line changes.

Relevant Files:
- server/scripts/e2e-driver.ts (read only), server/scripts/e2e-driver-sessions.ts (read only)
- server/scripts/e2e-driver.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver.test.ts

Constraints:
- Do not weaken tests; no existing expect line may change. No new dependencies.
- Never run a real `claude`; never contact 127.0.0.1:7789; never push, commit, stash or touch main.
- Foreground only; these files only; no full suite. Kill any leftover e2e-driver or fake processes and say so.

Tests:
cd server && bun test scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
