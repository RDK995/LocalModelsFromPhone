TASK — M51zzb T2: end-of-batch full server suite in foreground groups, plus the full mobile suite

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run fixed commands and record their output; no code change.

Goal:
Run the whole server `bun test` once, split into foreground groups each well under the 10-minute shell limit, run the whole mobile `bun test` once, run both typechecks, and save the exact commands, per-group pass/fail counts, elapsed times and exit statuses under .harness/evidence/M51zzb/. Change no source or test file.

Relevant Requirements:
Owner instruction 2026-10-18 (focused subsets per milestone; the full suite once at the end of the batch). AC65 ("the full suite once at the end of the batch").

Acceptance Criteria:
- M51zzb-AC3: the full server `bun test` runs once, in foreground groups each under the 10-minute shell limit (never backgrounded), with every test passing, and the full mobile test suite passes; the group commands, counts and exit statuses are saved under .harness/evidence/M51zzb/.

How (follow exactly):
1. File list. From /Users/ryankenny/Projects/CodingHarnessv2/server run
   `find . \( -name node_modules -o -name .git \) -prune -o -type f \( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.js' -o -name '*.spec.ts' -o -name '*_test.ts' \) -print | sort > ../.harness/evidence/M51zzb/server-suite-files.txt`
   (create the directory first). Expect about 127 files. Also note in the log whether any file is under a worktree/fixture/tmp directory that `bun test` itself would not pick up; do not drop any file, just note it.
2. Groups of at most 8 files, taken in order from that list (lines 1-8, 9-16, ...). Earlier runs took ~150 s per 15 files, but some files (src/http/jobsRecord.test.ts, src/http/jobsSignOffApprove.test.ts) are slow; if any group gets near 9 minutes, use smaller groups for the rest.
3. For each group, ONE separate foreground Bash call (Bash tool timeout 600000), from server/:
   `perl -e 'alarm shift; exec @ARGV' 570 bun test <the group's files> 2>&1 | tee ../.harness/evidence/M51zzb/server-group-<NN>.log; echo "exit ${PIPESTATUS[0]}"`
   (if PIPESTATUS is unavailable in the shell, use `bash -c '...'` or write the exit status to a file — the exit status of `bun test`, not of tee, is what must be recorded). Record wall time (e.g. `date +%s` before and after). Never background, never poll, never chain two groups in one call.
4. If a group has failures: re-run ONLY each failing file alone, once, same wrapper, log as server-rerun-<file-basename>.log, and record both results. Do NOT edit any code or test to make it pass. Report the failures plainly.
5. Mobile: from /Users/ryankenny/Projects/CodingHarnessv2/mobile, `perl -e 'alarm shift; exec @ARGV' 570 bun test 2>&1 | tee ../.harness/evidence/M51zzb/mobile-suite.log` with its exit status.
6. Typechecks: `cd server && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck` and the same in mobile/; record exit statuses.
7. Write .harness/evidence/M51zzb/full-suite-summary.md: the git HEAD sha (`git rev-parse HEAD`) the run was made on, and for each group a line `GROUP NN (files a-b, n files): <command> -> pass P fail F, exit E, S s`; then server totals (pass, fail, files, groups), any re-runs, the mobile line (pass, fail, exit), the two typecheck exit statuses, and an `Overall:` line stating plainly whether every test passed.

Relevant Files:
- server/package.json, mobile/package.json (test script is `bun test`)
- .harness/evidence/M51zo/server-suite.log (an earlier grouped run, for format only)

Files Allowed To Change:
- .harness/evidence/M51zzb/ (new files only)

Constraints:
- Change no source, test, config or lockfile. No git stash, no commit, no live action, do not restart any service.
- Every command in the FOREGROUND; `timeout` is not installed, use the perl alarm wrapper.
- Do not read huge logs back into your context; use `tail`/`grep` for the bun summary lines (` pass`, ` fail`, `Ran N tests`).

Tests:
The commands above. The verifier will check the summary against the group logs and may re-run one group.

Return:
- Summary
- Files changed
- Tests run (each group command, pass/fail counts, exit status, seconds)
- Test result (server totals, mobile totals, typechecks)
- Unresolved issues (any failing test, by file and test name)
