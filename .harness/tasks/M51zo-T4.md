TASK — M51zo T4

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run the full server suite as explicit foreground groups and record results; no code change; clear oracle (exit statuses)".

Goal:
Run the end-of-batch full server check (M51zo-AC4) and record evidence. This task changes NO source or test file. If anything fails, report FAIL with the failing test names and output; do not fix anything.

Acceptance Criteria:
- M51zo-AC4: End of batch (owner instruction 2026-10-18): the full server suite `cd server && bun test && bun run typecheck` passes with no test removed or weakened against 97111b1, run as foreground groups of explicit test files, each under the 10-minute shell cap; this is the deferred full-suite check for M51zi-M51zo. This is the re-run after T3 fixed the two timeouts found by T2 (.harness/evidence/M51zo/server-suite.log); write to server-suite-rerun.log, server-suite-files-rerun.txt and server-tests-vs-97111b1-rerun.log instead of the T2 file names, and leave the T2 files untouched.

Steps:
1. Enumerate: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && find . -path ./node_modules -prune -o \( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.js' \) -print | sort` (expect about 120 files). Save the list to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zo/server-suite-files-rerun.txt.
2. Split into about 12 groups of ~10 files (T2 group 5 of 15 files took 561 s, too close to the cap) (consecutive in sorted order). Run each group in the FOREGROUND as `bun test <explicit files...>` from server/, with a Bash tool timeout of 590000 ms. Never run in the background. If a group times out, split it in half and re-run those halves (record that).
3. For each group append to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zo/server-suite-rerun.log: the group number, its file list, the last ~15 lines of output (the pass/fail summary), and the exit status. Then confirm the groups together cover every enumerated file exactly once (write the check and its result to the log), and record total pass / fail counts.
4. Run `cd server && bun run typecheck`; append command and exit status to the log.
5. Weakening check against 97111b1: run `git -C /Users/ryankenny/Projects/CodingHarnessv2 diff --stat 97111b1 HEAD -- server` and `git diff --diff-filter=D --name-only 97111b1 HEAD -- server` (deleted files), and `git diff 97111b1 HEAD -- 'server/**/*.test.ts' | grep -E '^-\s*(it|test|describe)\(|\.skip|\.todo|^\+.*\.(skip|only)\('` ; write all outputs to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zo/server-tests-vs-97111b1-rerun.log. Report any removed test, deleted test file, or added skip/only. (A removed `it(` line that reappears renamed/moved elsewhere in the diff is not a removal — note it with both locations.)

Files Allowed To Change:
- .harness/evidence/M51zo/server-suite-files-rerun.txt (new)
- .harness/evidence/M51zo/server-suite-rerun.log (new)
- .harness/evidence/M51zo/server-tests-vs-97111b1-rerun.log (new)

Constraints:
- No source or test changes. No git stash, no commits.
- Never run tests in the background; never run the plain `bun test` with no file arguments (it exceeds the 10-minute cap).
- Shell hook rejects any command text containing the word "while" and a standalone `sleep`.
- Do not touch ~/Projects/ken-code, the live server, or restart anything.

Tests:
The grouped `bun test <files>` runs and `cd server && bun run typecheck` as above.

Return:
- Summary
- Files changed
- Tests run (each group command's file count and exit status)
- Test result (total pass/fail; typecheck exit; weakening check findings)
- Unresolved issues
