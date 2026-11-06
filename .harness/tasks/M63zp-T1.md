TASK M63zp-T1 — move-aside command for a failed feature's leftovers in the test server's home

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — file moves in a data folder with a safety refusal; ordinary implementation, not mechanical.

Goal:
Add a `move-aside` command to the test-server script that, with the test server stopped, moves one project's leftovers in the test server's home (its projects.json entry and project folder, its features, its jobs and their worktrees) aside to a dated folder inside the test home. Nothing is deleted. It refuses, moving nothing, while the test server is running.

Relevant Requirements:
FR137 as amended 2026-11-06 (.harness/requirements.md lines 1586-1605, the "Re-run of a failed feature" sentence), AC137 (line 2691), milestone criterion M63zp-AC3 (.harness/milestones.md, M63zp section).

Acceptance Criteria:
- New exported function in server/scripts/test-server.ts:
  `moveAside(opts: TestServerOptions & { project: string; now?: Date }): MoveAsideResult`
  (sync or async, your choice; export the `MoveAsideResult` type). Result is one of:
  - `{ status: "moved", folder: string, moved: { projectEntry: boolean; projectFolder: boolean; features: string[]; jobs: string[]; worktrees: string[] } }` (features/jobs/worktrees = the ids moved)
  - `{ status: "nothing_to_move", reason: string }` when the project has no entry, folder, feature or job in that home
  - `{ status: "refused", reason: string }`
- Refuses (status "refused", NOTHING moved or rewritten) when the test server is running: the home's server.pid names a process that is alive (`isAlive`), whatever it is — be conservative. Also refuse when the project argument is empty or contains `/`, `\\` or `..`, and when the home fails `assertIsolated` (the existing guard against the owner's real home).
- The dated folder is `<home>/moved-aside/<stamp>-<project>/` where `<stamp>` is the UTC ISO time of `now` (default `new Date()`) with `:` and `.` replaced by `-` (e.g. `2026-11-06T19-20-38-600Z`). If that folder already exists, refuse rather than overwrite.
- What moves (with `renameSync`, all inside the same home), and where to inside the dated folder:
  - the projects.json entry whose `name` equals the project → removed from projects.json (every other entry and every other top-level field, e.g. `projects_root`, kept unchanged and in order; written back as JSON with 2-space indent and a trailing newline, as the file is today) and written to `<dated>/projects.json-entry.json`;
  - the project folder: `<home>/projects/<project>` → `<dated>/projects/<project>` (only if it exists; never move a folder outside the home, even if the entry's `folder` points elsewhere — in that case leave it and say so in the reason/result);
  - every `<home>/features/*.json` whose parsed `project` field equals the project → `<dated>/features/<file>`;
  - every `<home>/jobs/*.json` whose parsed `project` field equals the project → `<dated>/jobs/<file>`;
  - for each moved job id, `<home>/worktrees/<jobId>` if it exists → `<dated>/worktrees/<jobId>`.
  An unreadable/unparseable features or jobs file is left in place (not moved, not deleted).
  Every other project, feature, job and worktree is left exactly as it was.
- Command line: `bun run scripts/test-server.ts move-aside --project <name> [--home <dir>] [--port <n>]` (from server/). Prints one line: `moved: <folder> (entry, folder, N features, N jobs, N worktrees)` and exits 0; `nothing to move: <reason>` exits 0; `refused: <reason>` exits 1. Update the script's usage line and header comment to list `move-aside`.
- New test file server/scripts/test-server-move-aside.test.ts (bun:test) with temp homes (mkdtemp; never the real ~/.phone-models-test) showing: (1) a home with two projects (two entries, two folders, a feature and a job each, a worktree for each job) — after move-aside of one, that project's entry/folder/feature/job/worktree are in the dated folder with contents intact, and the other project's entry, folder, feature, job and worktree are unchanged, projects.json still has `projects_root` and the other entry; (2) with server.pid naming a live process (use `process.pid` of the test itself), move-aside refuses and every file is unchanged (compare projects.json bytes and directory listings before/after); (3) nothing_to_move for an unknown project; (4) a bad project name (`../x`) is refused; (5) the CLI `move-aside --project ... --home <tmp>` exits 0 with the `moved:` line, and exits 1 with `refused:` while the pid file names a live process. Name the tests with the prefix `M63zp-AC3:`.

Relevant Files:
- server/scripts/test-server.ts (read in full; reuse testServerPaths, readPid, isAlive, assertIsolated, arg)
- server/scripts/test-server.test.ts (conventions only; do not edit)
- Data shapes seen in ~/.phone-models-test (read only, do not touch): projects.json = `{ "projects_root": "...", "projects": [ { "name", "folder", "language", "commands" } ] }`; features/<uuid>.json and jobs/<uuid>.json each have top-level `id` and `project` (the project name); a job has worktree folder `worktrees/<job id>`.

Files Allowed To Change:
- server/scripts/test-server.ts
- server/scripts/test-server-move-aside.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour (start/stop/restart/status unchanged).
- Do not introduce dependencies.
- Do not weaken tests; do not edit any existing test file.
- Never touch ~/.phone-models or ~/.phone-models-test; tests use temp folders only.
- Do not commit; never run git stash, reset, or checkout of other files.
- Never run the full server test suite and never run any command in the background. Run only the commands under Tests, in the foreground.

Tests:
cd server && bun test scripts/test-server-move-aside.test.ts scripts/test-server.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented moveAside, MoveAsideResult, the move-aside CLI branch, and server/scripts/test-server-move-aside.test.ts (7 tests). The Tests command exited 0 (14 pass, typecheck clean), and that code is still in the working tree. The verifier FAILED it on criterion coverage. Three criteria have no test: (a) the refusal when the home fails assertIsolated; (b) an entry whose `folder` points outside `<home>/projects/<project>` is left in place, with the note on the result and the CLI line; (c) an unparseable features/*.json file is left in place (only the jobs case is tested). Two more are only partly covered: (d) the other project's projects.json entry is not compared in full (and other top-level fields only check projects_root); (e) the other project's feature and job files are not byte-compared. The verifier also observed that isAlive() returns false on EPERM, so a live pid owned by another user would not block move-aside. The packet says to be conservative, so treat EPERM as alive for the move-aside refusal, without changing stop/start/status behaviour, and add a test if one is practical.
  This attempt: keep the existing implementation unless a test shows it is wrong. Add the missing tests (a)-(e) to server/scripts/test-server-move-aside.test.ts, and make the EPERM-conservative change if you agree it is right. Every criterion in the packet must have a test that exercises it.

Escalated: tier (Top, opus) — attempt 4
