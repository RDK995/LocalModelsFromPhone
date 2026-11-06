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

Addendum 2 (orchestrator, continuation 3; this attempt routed Mid/sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "two Cheap runs lost their test process to backgrounding; worker continuations exhausted, so this is the escalation rung"):
- Typecheck is DONE: .harness/evidence/M63zl-T7-typecheck.log, exit 0. Do not rerun it.
- Group 0 is DONE: file list .harness/evidence/M63zl-T7-groups/group-0.txt (24 files), log .harness/evidence/M63zl-T7-group-0.log, "358 pass / 0 fail / Ran 358 tests across 24 files [217.65s]". Do not rerun it.
- Groups 1-15 remain. Their file lists are .harness/evidence/M63zl-T7-groups/group-<n>.txt (16 files each, group 15 has 12). The full list (260 files) is .harness/evidence/M63zl-T7-groups/all-files.txt; group-0..group-15 together equal it with no duplicates (checked by the orchestrator; re-check it yourself with sort/diff and record the result in the summary).
- FIRST run `pgrep -fl "bun test"`. If any bun test process is running, do NOT start a group; return CONTINUE saying so.
- Run each group as its OWN Bash tool call, in the FOREGROUND, and pass the Bash tool's `timeout` parameter explicitly as 600000 (ms). The Bash tool's default timeout is 120000 ms and that default is what moved earlier groups to the background. Never set run_in_background. Never poll with sleep/while/until loops (refused by policy).
- Command shape for group n (run from server/):
  cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test $(cat ../.harness/evidence/M63zl-T7-groups/group-<n>.txt) > ../.harness/evidence/M63zl-T7-group-<n>.log 2>&1; echo "EXIT $?" | tee -a ../.harness/evidence/M63zl-T7-group-<n>.log; tail -6 ../.harness/evidence/M63zl-T7-group-<n>.log
- Run groups strictly one after another; never two at once.
- If a group does not return within the call (backgrounded or timed out), do not start another group: return CONTINUE naming the group, and write a handoff to .harness/evidence/M63zl-T7-handoff.md.
- After all groups: write .harness/evidence/M63zl-T7-summary.log (typecheck exit 0; 260 files; per group: files, pass, fail, exit; totals including group 0; union check result).
- Files Allowed To Change now also includes .harness/evidence/M63zl-T7-groups/ (read only in practice) and .harness/evidence/M63zl-T7-handoff.md.
- Tests for the verifier: the verifier re-checks the logs, the union, and reruns at most two groups of its choice (each with explicit 600000 ms timeout), not the whole suite.

Addendum 3 (orchestrator, continuation 3, after the stray loop finished):
- Groups 0-4 are DONE and accepted pending verification: logs .harness/evidence/M63zl-T7-group-0..4.log (358, 108, 84, 109, 73 pass; 0 fail each). Do not rerun them.
- CORRECTION to Addendum 2: the shell moves ANY Bash call to the background after 180 s, whatever its `timeout` parameter. Groups of 16 files took up to 212 s. So the remaining groups 5-15 are each split into halves of 8 files: .harness/evidence/M63zl-T7-groups/group-<n>a.txt and group-<n>b.txt (n = 5..15; 15b has 4 files). Together the halves equal group-5..15 exactly (orchestrator checked).
- Run each half as its own foreground Bash call (timeout 600000 still passed), writing .harness/evidence/M63zl-T7-group-<n><a|b>.log with the same command shape as Addendum 2 (append "EXIT $?" to the log). 22 calls, strictly one after another.
- If a call is nevertheless moved to the background: do NOT start the next half. Wait for that test process to end with `caffeinate -w <bun pid>` (find the pid with pgrep -fl "bun test"); this is a blocking wait, not a poll. If that wait is itself backgrounded, return CONTINUE with a handoff naming the half still running and its pid.
- Then write .harness/evidence/M63zl-T7-summary.log covering groups 0-4 and halves 5a..15b, plus the typecheck and union results.
