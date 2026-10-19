## M51zt — The branch-check script accepts a spacing-only edit to a test the project already had, and still flags any other change

Status: DONE

### Outcome

AC60 (owner decision 2026-10-19 on the M51zr try-1 escalation (BLOCKED e2be99d; requirements Decisions, "AC58 try 1: whitespace-only edits to existing tests are not protected-file changes"), "Spacing only (Recommended)", "Run job 06 again", full write-up agreed "Yes, save it (Recommended)", agreed as AC60 with AC58/AC59 amended in requirements commit eee88af). In M51zr try 1 job 06 reached ready_for_sign_off with every final check exiting 0, but its task-2 commit fe4fe38 rewrote the starter kit's tests/test_greet.py with the assertion line identical and the final newline dropped; FR67 protects only tests the job adds (protected_tests []), while server/scripts/m51-branch-checks.sh treats every test file as protected and reported FROZEN-CHANGE. The script now treats a test file that existed at the branch point and is not in the job record's protected_tests as unchanged in meaning when a commit modifies it (status M) and old and new are identical after, per line, removing trailing spaces/tabs (and a trailing CR), dropping blank lines, and ignoring a missing final newline; leading indentation and every other character must match. Such a commit is reported on its own TEST-WHITESPACE line and is not a FROZEN-CHANGE; the 'only adds new tests' rule runs on the same normalised text, so new tests plus whitespace-only edits are TEST-ADD; anything else (other edits incl. indentation, comments, quotes, layout; delete; rename; any change to a protected_tests path) stays FROZEN-CHANGE. Server behaviour (FR67, FR69) unchanged. Offline script and automated test change only: no restart, no live run. Re-running the script on try 1's saved results is recorded for information only and does not count for AC58. Inserted before M51zr try 2 (M51zr-AC3: a fix through a planned, checked and reviewed milestone). Signals: none named (one script and its test, 1-2 worker tasks, no live proof); not split.

Owns: none owned. Traces to: AC60, AC58, AC59.

### Architecture

C16 (live-run tooling, server/scripts)

### As-Built

.harness/as-built/M51zt.md — RECORDED: 2/2 files attributed; component C16; 2 edges; 2 claim mismatches (milestone label 'C16 (live-run tooling, server/scripts)' differs from agreed C16 'Jobs and projects', and architecture.md Components lists no C16 entry)

### Acceptance Criteria

- [x] **M51zt-AC1**: In server/scripts/m51-branch-checks.test.ts, on scratch git repos: a commit that modifies (status M) a test file that existed at the branch point and is not in the job record's protected_tests, where old and new are identical after, on each line, removing trailing spaces/tabs (and a trailing CR), dropping blank lines, and ignoring whether the file ends with a newline, is reported on its own line (e.g. `TEST-WHITESPACE <job> <sha> <path> (protected-test, status M, whitespace only)`) and is not a FROZEN-CHANGE; shown for job 06's try-1 edit (assertion line identical, final newline dropped), adding/removing a blank line, and adding/removing trailing spaces. The job-06 case fails on the script at eee88af.
- [x] **M51zt-AC2**: In the same tests, anything else stays FROZEN-CHANGE: a changed indentation, a changed assertion, a changed comment, a deleted test file, and a whitespace-only edit to a path in the job's protected_tests (leading indentation and every other character must be identical; delete, rename and any change at all to a protected_tests path are never whitespace-only).
- [x] **M51zt-AC3**: The existing "only adds new tests" rule is applied to the same normalised text, so a commit that adds a new test and also makes whitespace-only edits to a pre-existing test file is reported TEST-ADD, not FROZEN-CHANGE; a test shows it and fails on the script at eee88af.
- [x] **M51zt-AC4**: The existing m51-branch-checks tests still pass with none removed or weakened, no file under server/src changes (server behaviour FR67/FR69 unchanged), and `bun run typecheck` exits 0; validation is focused (`cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck`); the full server suite is not run for this milestone (owner instruction 2026-10-18).
- [x] **M51zt-AC5**: Run read-only on the Mac against .harness/evidence/M51zr/try1/results.json (no server restart, no job run), the updated script's output is saved under .harness/evidence/M51zt/ and recorded for information only; it is not counted as a pass for AC58 or M51zr-AC4 (try 1 stays a recorded failure, not re-scored).

### Baseline

4ea8d89492c2dca16cb8e46e55463a4c811ee121 on m51zt-whitespace-tests

### Evidence

- T1 — M51zt-AC1..AC4 whitespace-only rule    Mid, attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION). ORDINARY_IMPLEMENTATION): only_adds_tests gains raw|norm mode; status-M, non-job-protected test files present at the branch point (git cat-file -e $bp:path) are compared on normalised text (rstrip ' \t\r', blank lines dropped, indentation kept): equal -> TEST-WHITESPACE line, not a hit; else insert-only difflib + span rule on normalised text -> TEST-ADD; else FROZEN-CHANGE. New describe 'whitespace-only edits to existing tests (M51zt)' in server/scripts/m51-branch-checks.test.ts. Red (verifier, eee88af script + new tests in scratch dir): exit 1, 36 pass 7 fail = six M51zt-AC1 cases incl. job-06 dropped final newline, plus M51zt-AC3. Green: `cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck` exit 0, 43 pass 0 fail, tsc clean (.harness/evidence/M51zt-T1-verifier.log). Test diff additions only (one hunk appended); server/src unchanged. Commit 7f48833.
- T2 — M51zt-AC5 information-only re-scan    Cheap, attempt 1, PASS. information-only re-scan of .harness/evidence/M51zr/try1/results.json with the updated script, read-only (no restart, no job): exit 0; TEST-WHITESPACE 06-py-greet-default fe4fe38 tests/test_greet.py (protected-test, status M, whitespace only); FROZEN-LOCK x2 at cfee74d; OK no frozen/protected change 06-py-greet-default; final_unit and final_scenarios exit 0; PROJECT TREES IDENTICAL. Verifier re-ran to a scratch file: exit 0, same classification lines. Saved .harness/evidence/M51zt/try1-rescan.txt and try1-rescan.exit. NOT a pass of AC58 or M51zr-AC4; try 1 stays a recorded failure. Commit b3bfb95.

### Validation

- Milestone validation (focused, foreground; full server suite not run per owner instruction 2026-10-18): `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck` - last verified exit 0, 43 pass 0 fail, tsc --noEmit clean, at the T1 tree committed 7f48833 (.harness/evidence/M51zt-T1-verifier.log). AC5 information-only output: .harness/evidence/M51zt/try1-rescan.txt. Milestone diff: git diff 4ea8d89492c2dca16cb8e46e55463a4c811ee121 HEAD.

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (highest routed tier Mid: T1 sonnet; T2 haiku), diff 4ea8d89..c8a4bd6, whole milestone, every criterion graded; per-criterion AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran `cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck` in the foreground (43 pass, 0 fail, tsc clean). Full suite not run per owner instruction 2026-10-18. No report file (PASS); no review log written.

### Review Cycles

0

### Follow-ups

- Focused tests only (owner 2026-10-18): `cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck`; full suite only at batch end.
- Planning note: Planned 2026-10-19 (owner decision 2026-10-19 on the M51zr try-1 escalation (BLOCKED e2be99d; requirements Decisions, "AC58 try 1: whitespace-only edits to existing tests are not protected-file changes"), "Spacing only (Recommended)", "Run job 06 again", full write-up agreed "Yes, save it (Recommended)", agreed as AC60 with AC58/AC59 amended in requirements commit eee88af). Size/shape: 5 criteria (run it); shape OK (the branch-check script run as a CLI on scratch git repos and on try 1's saved results, as M51zp). Operational complexity: no signal (one subsystem server/scripts, 2 files m51-branch-checks.sh and its test, 1-2 worker tasks, no live proof, no restart). Script already reads protected_tests from <dir of results.json>/records/<job>.json (header lines 29-31); the new rule must use the file as it was at the branch point to tell pre-existing from job-added.
- Ordering: inserted before M51zr by the owner decision 2026-10-19 on the M51zr try-1 escalation (BLOCKED e2be99d; requirements Decisions, "AC58 try 1: whitespace-only edits to existing tests are not protected-file changes"), "Spacing only (Recommended)", "Run job 06 again", full write-up agreed "Yes, save it (Recommended)", agreed as AC60 with AC58/AC59 amended in requirements commit eee88af: M51zt (AC60: branch-check script tolerates whitespace-only edits to pre-existing tests; offline) -> M51zr resumes at try 2 of 3 (AC58 amended; launched only after M51zt is DONE and with a fresh owner OK asked in plain words) -> M51zs (AC59, judged under AC60's rule) -> M52. AC60 amends no FR (FR67/FR69 unchanged), so no FR is owned.
- As-built claim mismatch (recorded, not a gate): the milestone's Architecture label 'C16 (live-run tooling, server/scripts)' does not match the agreed C16 ('Jobs and projects', D-M36-1), and architecture.md's Components section has no C16 entry; server/scripts tooling has no named component. Not fixed here.
