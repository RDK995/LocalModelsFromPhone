TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — diagnosing why a test file hangs rather than failing needs reading the test helpers and the server's shutdown path; bounded to one test file, but the cause is not yet known, so not Cheap.

Goal:
The new API test file server/src/http/jobsLibraryStepRequest.test.ts (added by M51zk-T1) passes and exits promptly on the current code, but run against the milestone's baseline production code (commit 9c22a95, where the library-step routes and the pause do not exist) it does not fail promptly (the file sets long per-test limits, e.g. AC1 failed only at its 240000 ms limit with "job stayed stuck/null, wanted waiting_for_you/library_step"): `bun test src/http/jobsLibraryStepRequest.test.ts --timeout 20000` ran for over 7 minutes without exiting and had to be killed. A test that hangs instead of failing gives no clear red signal and can stall a validation run past the shell cap. Find why it hangs (an unbounded wait loop in a helper, an awaited request/promise that never settles, a server/fake-model handle or a paused job left open so the process cannot exit, cleanup in afterEach/afterAll not reached, etc.) and fix the TEST FILE so that, when the feature is missing, every test fails within its timeout and the process exits; with the feature present every test still passes as now.

Relevant Requirements:
- M51zk-AC5: focused server tests pass, with no test removed or weakened.

Acceptance Criteria:
- On the current tree: `cd server && bun test src/http/jobsLibraryStepRequest.test.ts` passes, same test count as before your change, and exits.
- Against baseline production code: in a scratch git worktree (`git worktree add <scratchpad path>/m51zk-t3-baseline 9c22a95`, run `bun install` there if needed, copy ONLY the test file in), `perl -e 'alarm 300; exec @ARGV' bun test src/http/jobsLibraryStepRequest.test.ts --timeout 20000` exits on its own (not by the alarm) with failures, well inside 300 seconds. Report the elapsed time and exit code. Remove the scratch worktree afterwards (`git worktree remove --force <path>`). Use the session scratchpad: /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/9307165d-9b66-45c4-be5f-d60ff61d438a/scratchpad
- No assertion is removed or loosened: every check each test makes today it still makes. Bounding a wait (a deadline that then fails the test with a clear message) and guaranteed cleanup (try/finally, afterEach closing servers/stopping jobs) are the expected kind of fix.

Relevant Files:
- server/src/http/jobsLibraryStepRequest.test.ts (the file to fix)
- server/src/http/jobsPackages.test.ts (existing pattern for waiting on a paused job and for cleanup)

Files Allowed To Change:
- server/src/http/jobsLibraryStepRequest.test.ts

Constraints:
- Do not change production code. Do not weaken tests. Follow existing test patterns.
- NEVER run the full `bun test` suite (owner instruction: ~16 min, over the 10-minute shell cap) and never background a test run. Always bound the baseline run: macOS has no `timeout`, so use `perl -e 'alarm 300; exec @ARGV' bun test ...`. Never git stash. Do not commit.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsLibraryStepRequest.test.ts && bun run typecheck
plus the baseline run described above.

Return:
- Summary (including the diagnosed cause of the hang)
- Files changed
- Tests run (exact commands)
- Test result (exit status, pass/fail counts, baseline elapsed time and exit code)
- Unresolved issues
