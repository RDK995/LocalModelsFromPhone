TASK  M51zt-T1  (Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail="new classification rule in a bash+embedded-python checker whose verdict judges live-run evidence; precedence with TEST-ADD and job-protected paths must be exact")

Goal:
server/scripts/m51-branch-checks.sh stops reporting a whitespace-only edit to a pre-existing, non-job-protected test file as FROZEN-CHANGE: it reports a new TEST-WHITESPACE line instead, and its "only adds new tests" rule compares the same normalised text. Every other change stays FROZEN-CHANGE.

Relevant Requirements:
.harness/requirements.md lines 1136-1155 (AC60). Background: M51zr try 1, job 06 commit fe4fe38 rewrote the starter kit's tests/test_greet.py with the assertion line identical and the final newline dropped; the script flagged it FROZEN-CHANGE.

Acceptance Criteria:
- M51zt-AC1: In server/scripts/m51-branch-checks.test.ts, on scratch git repos: a commit that modifies (status M) a test file that existed at the branch point and is not in the job record's protected_tests, where old and new are identical after, on each line, removing trailing spaces/tabs (and a trailing CR), dropping blank lines, and ignoring whether the file ends with a newline, is reported on its own line (e.g. `TEST-WHITESPACE <job> <sha> <path> (protected-test, status M, whitespace only)`) and is not a FROZEN-CHANGE; shown for job 06's try-1 edit (assertion line identical, final newline dropped), adding/removing a blank line, and adding/removing trailing spaces. The job-06 case fails on the script at eee88af.
- M51zt-AC2: In the same tests, anything else stays FROZEN-CHANGE: a changed indentation, a changed assertion, a changed comment, a deleted test file, and a whitespace-only edit to a path in the job's protected_tests (leading indentation and every other character must be identical; delete, rename and any change at all to a protected_tests path are never whitespace-only).
- M51zt-AC3: The existing "only adds new tests" rule is applied to the same normalised text, so a commit that adds a new test and also makes whitespace-only edits to a pre-existing test file is reported TEST-ADD, not FROZEN-CHANGE; a test shows it and fails on the script at eee88af.
- M51zt-AC4: The existing m51-branch-checks tests still pass with none removed or weakened, no file under server/src changes, and `bun run typecheck` exits 0.

Exact rule to implement (decided; do not reinterpret):
1. Normalise(text): split on "\n"; for each line strip trailing characters from the set space, tab, CR (python `line.rstrip(" \t\r")`); drop lines that are empty after that. Leading indentation and every other character are kept. (Dropping empty lines makes the final-newline difference vanish.)
2. "Pre-existing" = the path exists at the job's branch point `$bp` (`git -C "$repo" cat-file -e "$bp:$path"` succeeds). The branch point is already computed in the main loop as `bp`.
3. "Job-protected" = the path is in the record's protected_tests (`$jprot`, already computed; same grep -Fxq test used today).
4. For kind=protected-test, status exactly `M`, pre-existing, and NOT job-protected:
   a. if Normalise(parent blob) == Normalise(commit blob) -> print exactly
      `TEST-WHITESPACE <job> <short sha> <path> (protected-test, status M, whitespace only)`
      and do NOT set hit (it is not a FROZEN-CHANGE; the "OK no frozen/protected change" line still prints if nothing else hit).
   b. else run the "only adds new tests" check on the NORMALISED old and new text: the old normalised lines must survive into the new normalised lines with only insertions (no removed or changed line; e.g. python difflib.SequenceMatcher(None, old_lines, new_lines, autojunk=False) opcodes all 'equal' or 'insert'), then the existing span rule (every old test span present unchanged in new; at least one new test) runs on the normalised texts joined with "\n". yes -> existing TEST-ADD line `(protected-test, status M, new tests only)`.
   c. else FROZEN-CHANGE as today.
5. For a status-M protected test that is NOT pre-existing and NOT job-protected (a test file the job itself added earlier), keep today's raw (un-normalised) only_adds_tests behaviour unchanged. Job-protected paths: unchanged (any modify/delete/rename is FROZEN-CHANGE, whitespace included). Status A: unchanged. D, R, C, T: FROZEN-CHANGE, unchanged. Frozen files (features/...), FROZEN-LOCK and ALLOWED-REPLACEMENT: unchanged.
6. Update the header comment block (lines 21-32) to describe the whitespace-only rule and the normalised only-adds rule, the TEST-WHITESPACE line, and that TEST-WHITESPACE does not count against the OK line. Keep the "git reads only" sentence true (cat-file is a read; add it to the list on line 45).

Relevant Files:
- server/scripts/m51-branch-checks.sh: lines 21-32 header; 134-181 only_adds_tests (embedded python, takes repo sha path); 206 `bp=`; 212 `jprot=`; 245-260 classification (addok / TEST-ADD / FROZEN-CHANGE). A clean way: extend the python helper to take an extra mode argument (e.g. `raw` vs `norm`) and print `whitespace` / `yes` / `no`, called only for status M non-job-protected protected tests; or add a second helper. Your choice, keep it small.
- server/scripts/m51-branch-checks.test.ts: fixture() lines 49-82 (base files are committed on main before the job branch is created, so they are pre-existing at the branch point; setProtected writes protected_tests to the record); helpers lines 315-322 (PY_BASE, TS_BASE, PY, TS, addFx); existing M51zh tests lines 324-442 show the expected assertion style (`lines(out, "TEST-ADD")`, exact full-line toEqual).

Tests to add (new `describe("m51-branch-checks.sh whitespace-only edits to existing tests (M51zt)", ...)`, each test name prefixed with its criterion id):
- M51zt-AC1 job 06 case: fixture base file tests/test_greet.py with EXACTLY
  'from kit.greet import greet\n\n\ndef test_greet_says_hello() -> None:\n    assert greet("Ken") == "Hello, Ken!"\n'
  and a commit writing the same text without the final "\n"; setProtected([]) (protected_tests empty, as job 06's record). Expect exactly one TEST-WHITESPACE line equal to `TEST-WHITESPACE ${JOB} ${sha.slice(0,7)} tests/test_greet.py (protected-test, status M, whitespace only)`, no FROZEN-CHANGE line, and the OK line present.
- M51zt-AC1: adding a blank line; removing a blank line; adding trailing spaces/tabs to a line; removing trailing spaces from a line (base must contain them); a CRLF variant is welcome. Each -> TEST-WHITESPACE, no FROZEN-CHANGE.
- M51zt-AC2: changed leading indentation (e.g. 4 spaces -> 8 or a tab) -> FROZEN-CHANGE; changed assertion -> FROZEN-CHANGE; changed comment text (base with a `# comment` line) -> FROZEN-CHANGE; deleted pre-existing test file -> FROZEN-CHANGE status D; whitespace-only edit (drop final newline) to a pre-existing path that IS in protected_tests (setProtected([PY])) -> FROZEN-CHANGE. None of these produce TEST-WHITESPACE or TEST-ADD lines, and the OK line is absent.
- M51zt-AC3: one commit that appends a new python test AND drops a trailing newline / adds trailing spaces inside the existing test -> exactly one TEST-ADD line `(protected-test, status M, new tests only)`, no FROZEN-CHANGE, no TEST-WHITESPACE.

Files Allowed To Change:
- server/scripts/m51-branch-checks.sh
- server/scripts/m51-branch-checks.test.ts

Constraints:
- Red -> Green -> Refactor: add the tests first and run the Tests command on the UNCHANGED script; record the failing output (the M51zt-AC1 job-06 test and the M51zt-AC3 test must fail red). Then implement.
- Do not weaken, remove, rename or loosen any existing test or assertion in m51-branch-checks.test.ts.
- Nothing under server/src changes. No new dependencies (python3 standard library only, invoked with -I as the script does).
- The project repos get only git reads; do not add any write, checkout or worktree to the scan.
- Never run the full server suite (`bun test` with no file argument; it takes ~16 minutes). Run only the command under Tests, in the foreground, never in the background.
- Never use git stash, git reset, or commit. Leave changes uncommitted.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, exit status, pass/fail counts; plus the red run showing which new tests failed before the change)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
