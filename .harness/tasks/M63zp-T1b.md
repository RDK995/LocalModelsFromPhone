TASK M63zp-T1b — move-aside also moves the project's step library

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a small, isolated extension of an existing function, with a stated input and output, settled by a focused test.

Goal:
`moveAside` in server/scripts/test-server.ts must also move the project's step library, `<home>/jobs/step-library/<project>.json`, into the dated folder as `<dated>/step-library/<project>.json`. Nothing is deleted. Found by M63zp-T3: run 1 of the dry run writes that file. The move-aside leaves it in place, so the re-run's fresh project inherits run 1's library, and the stub's scenario proposal is rejected because it "matches the library step". That rejection makes the second run fail. A failed feature's re-run is not clean while this file survives (FR137 as amended, AC137).

Relevant Requirements:
FR137 as amended 2026-11-06 (re-run of a failed feature: the failed run's leftovers moved aside, not deleted), AC137, milestone criterion M63zp-AC3.

Acceptance Criteria:
- If `<home>/jobs/step-library/<project>.json` exists, moveAside renames it to `<dated>/step-library/<project>.json`. Another project's step-library file is left in place, byte-identical.
- The "moved" result's `moved` object gains `stepLibrary: boolean`, and the existing fields are unchanged. The CLI `moved:` line adds `, step library` inside its parentheses when one was moved. For example: `moved: <folder> (entry, folder, 1 features, 1 jobs, 1 worktrees, step library)`. The text before ` (` is unchanged, because a caller parses the folder from it.
- A project whose only leftover is its step-library file is "moved", not "nothing_to_move".
- The step-library folder must not be picked up as a job: the jobs scan already reads only `jobs/*.json` files. Keep it so.
- Refusal cases (live pid, bad name, isolation guard, existing dated folder) still move nothing, including the step library.
- Add tests to server/scripts/test-server-move-aside.test.ts with the prefix `M63zp-AC3:`:
  - the step library is moved with its contents intact, and the other project's step library stays byte-identical;
  - `stepLibrary` is false when there is none;
  - a step-library-only project is "moved";
  - the step library is unchanged when move-aside refuses because of a live pid;
  - the CLI line includes `step library`.
  Existing assertions in that file may be extended for the new field only where a `toEqual` on the `moved` object needs `stepLibrary` added. That file is new in this milestone (M63zp-T1), not a pre-existing test. Do not edit server/scripts/test-server.test.ts.

Relevant Files:
- server/scripts/test-server.ts (moveAside, filesOfProject, the move-aside CLI branch)
- server/scripts/test-server-move-aside.test.ts
- The server's step-library path: grep `step-library` in server/src (read only), to confirm the file name is `<project>.json` under `<jobs dir>/step-library/`

Files Allowed To Change:
- server/scripts/test-server.ts
- server/scripts/test-server-move-aside.test.ts

Constraints:
- Follow existing patterns. Do not change start/stop/restart/status.
- No dependencies. Do not weaken tests. Do not commit. Never use git stash or reset.
- server/scripts/e2e-dry-run.ts and server/scripts/e2e-dry-run-clean-rerun.test.ts hold another task's uncommitted work. Do not touch them.
- Never run the full suite, and never run anything in the background.

Tests:
cd server && bun test scripts/test-server-move-aside.test.ts scripts/test-server.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
