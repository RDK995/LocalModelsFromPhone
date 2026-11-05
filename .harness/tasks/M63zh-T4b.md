TASK M63zh-T4b — end of batch: run the last 40 server test files (G5c-G5f) and finish the T4 summary

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run fixed commands and record their output; no source change. Split from M63zh-T4 after its two continuations (T4 covered 211 of 252 files plus mobile).

Goal:
Run the four remaining server groups once each and add their rows and the server totals to .harness/evidence/M63zh-T4-summary.md. Change NO source or test file. Failing tests are recorded verbatim, never fixed or retried.

Relevant Requirements:
AC131 (.harness/requirements.md, search "**AC131**"); M63zh-AC4 in .harness/milestones.md.

Acceptance Criteria:
1. Before each group, `pgrep -fl "bun test"` shows nothing (if something is running, stop and report it; do not kill anything you did not start).
2. Each group runs ONCE, FOREGROUND, one per Bash call, Bash timeout 600000 ms, never background/nohup/&, never poll:
   `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bash -c "bun test \$(cat ../.harness/evidence/M63zh-T4-lists/<list>) > ../.harness/evidence/M63zh-T4-server-<G>.log 2>&1; echo EXIT=\$?"`
   with (list -> G): g5_2 -> G5c (12 files), g5_3 -> G5d (12), g5_4 -> G5e (12), g5_5 -> G5f (4). Paths in the lists are relative to server/.
   If a group does not finish in time, kill only the processes it started, rename its log to ...-<G>-aborted-partial.log, split that list into halves (write them under .harness/evidence/M63zh-T4-lists/), and run each half once.
3. Update .harness/evidence/M63zh-T4-summary.md: one row per new group (command, exit status, pass / fail / skip / todo, file count, duration as bun printed them), every failing test verbatim with its file and group, and server totals = sum over all counted groups. Keep jobsRestart.test.ts listed as not completed (it is handled by a separate task). Do not change any existing row.

Relevant Files:
- .harness/evidence/M63zh-T4-summary.md, .harness/evidence/M63zh-T4-lists/g5_2..g5_5

Files Allowed To Change:
- .harness/evidence/M63zh-T4-* (new logs, new list files, and the summary)

Constraints:
- Change no file outside .harness/evidence/. Do not edit, skip or retry any test. Do not commit. Do not use git stash.
- Never touch the live Mac: no server restart, no requests to the running server on this machine; never touch ~/.phone-models; do not start Expo.
- Do not touch reports/ or research_notes/.

Tests:
The four group commands in Acceptance Criterion 2 are the validation.

Return:
- Counts table for G5c-G5f and the new server totals
- Files changed
- Result (PASS only if every group exited 0; otherwise FAIL with every failing test verbatim)
