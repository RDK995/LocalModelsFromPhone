TASK M63zi-T1b — add the missing stop/restart byte-identity assertions to the new launcher test

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a test written from an assertion this packet states, in a test file new in this milestone; no production code.

Goal:
`server/scripts/test-server.test.ts` (new in M63zi-T1, uncommitted) already snapshots the injected "real" job-model and coding-models files (sha256 and mtime) and asserts they are unchanged after `start` (around line 139-170). Add the same assertion after `restart` (test around line 173-185) and after `stop` (test around line 187-206), reusing the existing snapshot helper/variable. Also remove the unused variable `firstEndedAt` (around line 175) if it is unused, or use it in the "started after the old one ended" check — do not loosen that check.

Relevant Requirements:
FR134; M63zi-AC2 ("read and never written"), packet .harness/tasks/M63zi-T1.md criterion 1 ("preparing the home and starting/stopping the server leaves injected real job-model and coding-models files byte-identical (sha256) and unchanged in mtime").

Acceptance Criteria:
1. After `restart` and after `stop`, the test asserts the injected real job-model and coding-models files' sha256 and mtime equal the snapshot taken before start.
2. No existing assertion in the file is removed or weakened; no other file changes.
3. The tests below pass. (Red is not applicable: the behaviour already exists; say so in your Summary.)

Relevant Files:
- server/scripts/test-server.test.ts
- server/scripts/test-server.ts (read only)

Files Allowed To Change:
- server/scripts/test-server.test.ts

Constraints:
- Do not weaken tests. Do not change server/scripts/test-server.ts or anything else.
- Never send a request to 127.0.0.1:7789; never touch ~/.phone-models/.
- Do not use git stash / restore / reset / clean. Do not commit.
- Run only the focused tests below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/test-server.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
