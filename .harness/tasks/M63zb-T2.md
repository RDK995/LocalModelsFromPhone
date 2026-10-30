TASK  (M63zb T2 — routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run the batch's typechecks and full suites and save their output; no source change)

Goal:
Run the end-of-batch checks (AC126) on the current tree and save each command's full output as
evidence logs. Change no source or test file.

Relevant Requirements:
- AC126: server typecheck and the full server suite, and mobile typecheck and the full mobile
  suite, pass with counts recorded.

Acceptance Criteria:
- M63zb-AC2 (suite part): `cd server && bun run typecheck`, the full server `bun test` suite,
  `cd mobile && bun run typecheck` and the full mobile `bun test` suite all pass, with pass/fail
  counts recorded.

Relevant Files:
- server/package.json, mobile/package.json

Files Allowed To Change:
- .harness/evidence/M63zb/ (new log files only): server-typecheck.log, server-suite-group-NN.log,
  server-suite-files.txt, mobile-typecheck.log, mobile-suite.log

Constraints:
- The full server suite takes ~16 minutes, over the 10-minute shell limit. Run it in FOREGROUND
  groups of about 19 test files each (list: `cd server && find . -name '*.test.ts' -not -path '*/node_modules/*' | sort`,
  save that list to server-suite-files.txt; there are ~242 files). Run each group as
  `cd server && bun test <files...> 2>&1 | tee ../.harness/evidence/M63zb/server-suite-group-NN.log`
  with a Bash timeout of 600000 ms. NEVER run anything in the background. If a group times out,
  split it in half and rerun the halves. Every file in the list must be in exactly one group.
- Do not edit any source or test file, even if something fails. If anything fails, report the
  failing file, test name and output and return FAIL — do not fix it.
- Do not commit.

Tests:
cd server && bun run typecheck; full server suite in foreground ~19-file groups (as above);
cd mobile && bun run typecheck && bun test

Return:
- Summary: for each command, exit status and counts (pass / fail / files); server totals summed over groups and the number of groups
- Files changed (the log files)
- Tests run
- Test result
- Unresolved issues
