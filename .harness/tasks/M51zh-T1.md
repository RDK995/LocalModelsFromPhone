TASK  M51zh-T1 — the branch-check script reports a commit that only adds new tests to an existing test file (or adds a new test file) as an allowed test addition, and still reports a changed, removed or newly-entered existing test, and any change to a job-protected test, as FROZEN-CHANGE

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "bash + inline python3 classification of a per-file diff (test spans in old vs new file) with fixture-repo tests through the script's own command line; one script and its test, but the span rule has edge cases (decorators, indented bodies, TS callbacks) that make it more than mechanical".

Goal:
Owner ruling (2026-10-18, "Adding is fine"): adding new tests to a test file that already existed is allowed; changing or removing an existing test still is not. Run 7 job 05's commit 6b3fd18 only appended 8 lines (two new tests) to tests/test_greet.py and the script wrongly printed `FROZEN-CHANGE ... tests/test_greet.py (protected-test, status M)`.

1. server/scripts/m51-branch-checks.sh (158 lines). In the per-commit loop (l.116-144), for a path classified `protected-test` (is_protected, l.86-88), replace the blanket FROZEN-CHANGE with this rule:
   a. Status `A` (new test file added by the commit) and the path is NOT the subject of rule (d): allowed. Print `TEST-ADD <job> <short sha> <path> (protected-test, status A)` and do NOT set `hit`.
   b. Status `M` where the commit's change to that file only adds new tests: allowed. Print `TEST-ADD <job> <short sha> <path> (protected-test, status M, new tests only)` and do NOT set `hit`. "Only adds new tests" means ALL of:
      - the file's diff against the commit's parent (`git -C "$repo" diff -U0 "$sha^" "$sha" -- "$path"`, or compare the two blobs `git show "$sha^:$path"` / `git show "$sha:$path"`) has no removed or changed line (no `-` line in the diff body);
      - every test that exists in the old version is present in the new version with exactly the same text over its whole span (so no line was added inside an existing test's body, and nothing was inserted between its decorators and its def). A test span:
        * Python: a line matching `^(\s*)(async\s+)?def\s+test\w*\s*\(` (indent k), together with the `@...` decorator lines directly above it at the same indent k, through the last non-blank line before the next non-blank line whose indent is <= k (or EOF). Identify tests by (name, occurrence index).
        * TypeScript/JavaScript: a line matching `^(\s*)(test|it)(\.\w+)?\s*\(` (indent k) through the first later line whose indent is exactly k and that starts with `}` or `)` (the closing `});` / `})`), or EOF. Identify tests by (the line's text, occurrence index).
      - at least one new test span exists in the new version that was not in the old version (adding only an import or a helper with no new test is NOT a test addition — treat it as FROZEN-CHANGE).
      Lines added outside every test span (e.g. an import, a blank line, a helper) are allowed when the above holds.
      Implement the comparison as a python3 -I helper (the script's existing style, see lock_info/final_checks) that reads the two blob texts (pass them via temp files under the existing scratch convention or via `git show` inside python with subprocess — your choice, but no shell interpolation of file content) and prints a yes/no.
   c. Any other status (`D`, `R*`, `C*`, `T`), or `M` that fails (b): FROZEN-CHANGE exactly as today (`FROZEN-CHANGE <job> <s> <path> (protected-test, status <st>)`, sets `hit`).
   d. A path listed in the job record's `protected_tests` array (`$RECORDS/<job>.json`, entries `{ "path": "...", "sha256": "..." }`, filled by the server under FR67 — server/src/jobs/jobs.ts:1957-1959, jobStore.ts:153-154) is a test the job created and made protected: ANY modify/delete/rename of it is FROZEN-CHANGE even if it only adds tests. Its initial add (status A) is allowed per (a). A missing record or missing/empty `protected_tests` means no path is job-protected.
   e. Renames (`R`) report both paths as today; keep that behaviour (both FROZEN-CHANGE for protected-test).
   Frozen files (`is_frozen`: features/*.feature, features/steps/*<ext>) are completely unchanged: FROZEN-LOCK / FROZEN-CHANGE exactly as today. The `OK no frozen/protected change <job>` line still prints only when the job has no FROZEN-CHANGE line (TEST-ADD lines do not prevent it). The re-run section (M51zg), BEFORE/AFTER tree status and everything else are unchanged. The project repo still gets only git reads (`show`/`diff` of committed objects are reads; add them to the header's list).
   Update the header comment (l.1-23): describe the TEST-ADD rule and the protected_tests rule as built; the line "Every other added frozen/protected file, and every modify/delete/rename, is FROZEN-CHANGE" must be rewritten truthfully.
2. server/scripts/m51-branch-checks.test.ts (266 lines, bun:test; fixture repos via the helpers git()/commitFiles()/fixture() l.18-77, script run via `bash SCRIPT results.json` with KEN_CODE_PROJECTS; records under `<dir of results.json>/records/<job>.json`). ADD a new `describe("m51-branch-checks.sh test additions (M51zh)")`. Existing helpers may be extended (e.g. an optional `protected_tests` in the record, a base commit containing an existing test file), but existing tests and their assertions must stay unchanged and passing.

Relevant Requirements:
FR67 (protected tests: the job's own new unit tests, after failing first), FR69 (no frozen or protected file changed, deleted or newly skipped) in .harness/requirements.md l.606-644. Milestone M51zh in .harness/milestones.md (search "## M51zh").

Acceptance Criteria:
- M51zh-AC1: In the script's tests on fixture repositories, a task commit that only appends new test functions to a test file that existed at the job's base commit (Python `def test_...` and TypeScript `test(...)`) is reported as an allowed test addition and not as FROZEN-CHANGE, and a task commit that adds a new test file is not reported as FROZEN-CHANGE.
- M51zh-AC2: In the same tests, a commit that changes a line of an existing test, removes an existing test, or adds a line inside an existing test's body is reported as FROZEN-CHANGE protected-test; a change to a frozen `.feature` or step-definition file, or to a test the job created and made protected, is still FROZEN-CHANGE.
- M51zh-AC4: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Tests to add (name each with its AC id, e.g. `test("M51zh-AC1: ...")`). Base commit on main contains an existing test file; the job branch adds commits:
- AC1 python: tests/test_greet.py exists on main with `def test_a():` (2-line body); a branch commit appends a blank line plus `def test_b():` with a body (optionally plus an import line at the top of the file — include one variant with an added import) -> output has `TEST-ADD <job> <sha> tests/test_greet.py (protected-test, status M, new tests only)`, no `FROZEN-CHANGE` line for that path, and `OK no frozen/protected change <job>`.
- AC1 typescript: src/greet.test.ts exists on main with `test("a", () => {` ... `});`; a branch commit appends a second `test("b", () => { ... });` -> TEST-ADD ... status M, no FROZEN-CHANGE, OK line.
- AC1 new file: a branch commit adds tests/test_new.py (and/or src/new.test.ts) -> `TEST-ADD ... (protected-test, status A)`, no FROZEN-CHANGE, OK line.
- AC2 changed line: a branch commit edits a line inside test_a's body -> `FROZEN-CHANGE <job> <sha> tests/test_greet.py (protected-test, status M)` and no OK line.
- AC2 removed test: a branch commit deletes test_a (and maybe adds test_b) -> FROZEN-CHANGE.
- AC2 line added inside body: a branch commit inserts a new line inside test_a's body (pure insertion, no `-` line in the diff) -> FROZEN-CHANGE. Also a TS variant: a line inserted inside the existing `test("a", ...)` callback -> FROZEN-CHANGE.
- AC2 skip decorator: inserting `@pytest.mark.skip` directly above an existing `def test_a` -> FROZEN-CHANGE (newly skipped, FR69).
- AC2 job-protected test: the record's `protected_tests` lists tests/test_job.py; one commit adds it (TEST-ADD, status A), a later commit appends a new test to it -> FROZEN-CHANGE for that later commit.
- AC2 frozen unchanged: a modified features/x.feature (or features/steps file) on the branch is still FROZEN-CHANGE (the existing "a modified frozen file is FROZEN-CHANGE" test l.155-166 may already cover this; if so, reference it in your return and add one only if needed).
- An import-only addition (no new test) to an existing test file -> FROZEN-CHANGE.

Relevant Files:
- server/scripts/m51-branch-checks.sh (whole script)
- server/scripts/m51-branch-checks.test.ts (helpers l.18-87, existing tests l.89-266)
- server/src/jobs/taskGuards.ts l.80-110 (isTestFile, protected test guard — for naming conventions only)
- .harness/evidence/M51/run7/records/05-py-greet-shout.json (real record shape incl. `protected_tests`; READ ONLY)

Files Allowed To Change:
- server/scripts/m51-branch-checks.sh
- server/scripts/m51-branch-checks.test.ts (ADD tests; extend helpers without changing existing tests' behaviour or assertions)
- .harness/evidence/M51zh-T1-worker.log (your log)

Constraints:
- Follow the script's existing style (bash, `set -u`, python3 -I one-liners/heredocs for parsing). No new dependencies.
- Do not weaken, delete or loosen any existing test or assertion. If an existing test fails, do not edit it — report it under Unresolved issues and return FAIL.
- Do not touch anything under ~/Projects/ken-code or ~/.phone-models, and do not run the script against real projects or run 7 records; fixtures only. No server, no model call.
- Do not use git stash; do not commit (the orchestrator commits). Do not change files under .harness/ except your worker log.
- Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck && bun test

The full `bun test` takes about 16 minutes, over the 10-minute per-command limit. Run the focused file and typecheck first. Then run the full suite as FOREGROUND groups of explicit test files (enumerate with `cd server && find . -path ./node_modules -prune -o \( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.js' \) -print | sort`, split into about 7 groups of ~16 files, each `bun test <files...>` run in the foreground with a Bash timeout under 10 minutes), never in the background. Append each group's file list, output tail and exit status to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zh-T1-worker.log, and confirm the groups together cover every enumerated file exactly once.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
