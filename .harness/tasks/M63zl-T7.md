TASK M63zl-T7 — end-of-batch server typecheck and full server suite in foreground groups (M63zl-AC4, AC135 part)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run existing typecheck and the full existing suite in file groups and record counts; no source change".

Goal:
Prove the batch leaves the server green: run the server typecheck and EVERY server test file, in foreground groups, and record per-group and total pass/fail counts.

Acceptance Criteria:
- M63zl-AC4: `cd server && bun run typecheck` and the full server `bun test` suite (in foreground groups) pass with counts recorded.

How:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck` — record exit status.
- List every test file bun would run in server/ (e.g. `find . -name '*.test.ts' -not -path './node_modules/*' | sort`); record the count. Split into groups so each group's `bun test <files...>` finishes well under 8 minutes (the full suite is ~16 minutes; use at least 4 groups, more if one runs long). Run each group as its own FOREGROUND Bash command with a 600000 ms timeout. NEVER run anything in the background. If a group times out, split it smaller and rerun that group.
- Every test file must be in exactly one group; show that the union of the groups equals the full list.
- Save each group's full output to .harness/evidence/M63zl-T7-group-<n>.log and a summary (typecheck exit, file count, per-group files/pass/fail/exit, totals) to .harness/evidence/M63zl-T7-summary.log.

Files Allowed To Change:
- .harness/evidence/M63zl-T7-*.log (new)

Constraints:
- Do NOT edit any source or test file. If a test fails, do not fix it: rerun that one file alone once to see whether it is flaky, record both outputs, and return FAIL naming the test(s) and the failure text verbatim.
- NEVER contact 127.0.0.1:7789, never read ~/.phone-models/token, never restart com.harness.server.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test <each group of files, in the foreground, as above>

Return:
- Summary, Files changed, Tests run, Test result
- Typecheck exit status; test file count; per group: files, pass, fail, exit status; totals
- Any failure verbatim; Unresolved issues

Addendum (orchestrator, after attempt 1 CONTINUE):
- The shell moves any command running past ~180 s to the background, and sleep/poll loops are blocked. So every group must finish in under ~150 s: use groups of about 20-25 files (11-13 groups), each its own foreground Bash call. If a group is backgrounded anyway, split it smaller and rerun; do not poll it.
- First check whether bun pid 98872 (attempt 1's group 0) is still running (`ps -p 98872`); if it is, report that and stop with CONTINUE rather than running tests alongside it. Its log .harness/evidence/M63zl-T7-group-0.log is discarded: overwrite it with your own group runs.
- Check bun's test discovery patterns (bunfig.toml, *.spec.ts, *_test.ts) so the file list is truly the whole suite.
- Write any handoff to .harness/evidence/M63zl-T7-handoff.md, not under .harness/tasks/.
