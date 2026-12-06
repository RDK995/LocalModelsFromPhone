TASK M63zp-T3 — the dry run's clean re-run case: run a feature, move its leftovers aside, run it again without a 409

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new option in an end-to-end script driving the test server, stub model and runner; ordinary implementation with a clear oracle.

Goal:
Add a `--clean-rerun` option to the dry-run script. With the stubbed model and a test server on a temp home, it runs the first test feature, stops the test server, runs the move-aside command for that feature's project, starts the test server again, and runs the same feature a second time. It exits 0 only when both runs pass, the second created its project without a 409, and the moved-aside folder is kept. The dry run without the option (one pass then one planted fail) is unchanged, and its existing test is not edited.

Relevant Requirements:
FR137 as amended 2026-11-06 (re-run of a failed feature), AC137 ("a dry run with the stubbed model shows a second run of the same feature creating its project without a 409 and the moved-aside folder kept"), milestone criterion M63zp-AC4.

Acceptance Criteria:
- server/scripts/e2e-dry-run.ts gains `--clean-rerun`. Without it, behaviour, output, default out dir and exit codes are byte-for-byte the same as today.
- With it (`cd server && bun run scripts/e2e-dry-run.ts --clean-rerun [--out-dir <dir>]`), default out dir `<repo root>/.harness/evidence/e2e/dry-run-clean-rerun/`:
  1. same setup as today (greeting kits, temp real home, stub model, test server via `start(opts)` on a free port and temp test home);
  2. run 1: the first feature of test-features.json, stub not planted, through the runner exactly as today; append its round-log entry (round 0);
  3. `stop(opts)`; then run the move-aside through its command line, as the routine runs it: spawn `bun run scripts/test-server.ts move-aside --project <feature name> --home <test home> --port <port>` (cwd server/), capture its exit code and printed line; it must exit 0 with a line starting `moved: `;
  4. `start(opts)` again; run 2: the same feature, stub not planted; append its round-log entry (round 1 — the move-aside is a setup-only fix, counted as a round);
  5. before cleanup, write `<out dir>/moved-aside.md` holding the move-aside's printed line and a sorted listing of every file and folder under the dated moved-aside folder, relative to it (it must include `projects.json-entry.json` and `projects/<feature name>`); also check that folder still exists at that point;
  6. export `cleanRerunVerdict(outcomes: ReadonlyArray<"pass" | "fail">, reasons: ReadonlyArray<string>, movedKept: boolean): string | null` — null only for exactly two outcomes both "pass", no reason containing "409", and movedKept true; otherwise a plain-words message starting `The clean re-run dry run did not go as planned: `. Exit 0 with a one-line success message naming the round log and moved-aside.md; else exit 1 with the message.
  The run folders go under the out dir like today; nothing is sent to the owner's real server (no --real-url).
- The move-aside command and its result shape come from task M63zp-T1, already in server/scripts/test-server.ts (`moveAside`, CLI `move-aside --project <name> [--home <dir>] [--port <n>]`, prints `moved: <folder> (...)`, folder is `<home>/moved-aside/<stamp>-<project>/` containing `projects.json-entry.json`, `projects/<name>/`, `features/`, `jobs/`, `worktrees/`). Read it; do not change it.
- New test file server/scripts/e2e-dry-run-clean-rerun.test.ts (bun:test): (a) unit test of cleanRerunVerdict (pass,pass + no 409 + kept → null; every other combination, a reason containing 409, and movedKept false → the message); (b) importing the script starts nothing; (c) spawns `scripts/e2e-dry-run.ts --clean-rerun --out-dir <tmp>` and checks: exit 0; two run folders; round-log.md has two entries for the same feature, both `- Result: pass`; neither run folder has real-server.jsonl; the second run's requests.jsonl shows its POST /v1/projects (inspect the record shape the runner writes — look at server/scripts/e2e-runner.ts) and no 409 anywhere in its requests or report; moved-aside.md lists `projects.json-entry.json` and `projects/<feature name>`. Give the spawning test a 600000 ms timeout. Name tests with the prefix `M63zp-AC4:`.

Relevant Files:
- server/scripts/e2e-dry-run.ts (read in full)
- server/scripts/e2e-dry-run.test.ts (conventions only; do NOT edit)
- server/scripts/test-server.ts (moveAside / move-aside, read only)
- server/scripts/e2e-runner.ts, server/scripts/e2e-stub-model.ts, server/scripts/e2e-round-log.ts (read only, as needed)
- server/src/jobs/createProject.ts:112-114 (the 409 when a project name already exists)

Files Allowed To Change:
- server/scripts/e2e-dry-run.ts
- server/scripts/e2e-dry-run-clean-rerun.test.ts (new)
- .harness/evidence/e2e/dry-run-clean-rerun/ (output of running the command itself once, see Tests)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; the default dry run must be unchanged.
- Do not introduce dependencies. Do not weaken tests; do not edit any existing test file.
- Never touch ~/.phone-models or ~/.phone-models-test or port 7789/7799 servers; everything runs on temp homes and free ports.
- Do not commit; never run git stash or reset.
- Never run the full server test suite and never run anything in the background. Run each command under Tests separately in the foreground, giving each Bash call a 600000 ms timeout.

Tests:
cd server && bun run typecheck
cd server && bun test scripts/e2e-dry-run-clean-rerun.test.ts
cd server && bun test scripts/e2e-dry-run.test.ts
cd server && bun run scripts/e2e-dry-run.ts --clean-rerun   (writes the evidence folder .harness/evidence/e2e/dry-run-clean-rerun/; report its exit code and last lines)

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts per command)
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): built `--clean-rerun`, `cleanRerunVerdict`, `mainCleanRerun`, moved-aside.md and server/scripts/e2e-dry-run-clean-rerun.test.ts. These are still on disk, uncommitted. Typecheck passed and the existing e2e-dry-run.test.ts gave 3 pass. The spawning clean-rerun test failed: run 2 got "The model gave no usable scenario proposal in 3 attempts", because each proposal "matches the library step". The cause, confirmed by the worker: move-aside left `<test home>/jobs/step-library/<project>.json` in place. That is a gap in T1, fixed by task M63zp-T1b. The worker returned BLOCKED, since it could not change test-server.ts, and it did not run the evidence command.
  The next attempt runs after T1b is accepted. Keep the attempt-3 work unless a test shows it is wrong, run all four Tests commands, and write the evidence folder with the default out dir.
- Update before attempt 3b (Mid, re-entry): M63zp-T1b is accepted (commit 08d61fc6). moveAside now also moves `<home>/jobs/step-library/<project>.json` to `<dated>/step-library/<project>.json`, and the CLI `moved:` line may end `, step library)`. Re-entry at Mid rather than a climb: attempt 3 stopped on a dependency gap outside its allowed files, not on a capability failure.
