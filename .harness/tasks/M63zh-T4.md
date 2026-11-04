TASK M63zh-T4 — end of batch: server and mobile typecheck and full suites, with counts recorded

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run fixed commands and record their output; no source change.

Goal:
Run, once, the batch-closing validation (AC131 / M63zh-AC4) and record the exact counts: server typecheck, the full server `bun test` suite in foreground groups, mobile typecheck, the full mobile `bun test` suite. Change NO source or test file. If anything fails, record it exactly and report it — do not fix it.

Relevant Requirements:
AC131 (.harness/requirements.md, search "**AC131**"); M63zh-AC4 in .harness/milestones.md.

Acceptance Criteria:
1. `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck` — exit status and output recorded.
2. Full server suite, in FOREGROUND groups, each group's command under 10 minutes (the whole suite takes ~16 minutes, over the 10-minute shell limit). NEVER run anything in the background (no `&`, no run_in_background, no nohup) and never poll. Build the groups so their union is exactly the set of test files a plain `bun test` in server/ would run:
   - First list that set: every `*.test.ts` / `*.test.tsx` under server/ excluding node_modules (check server/bunfig.toml, if present, for a test root or preload that changes the set, and say what you found). Write the sorted list to .harness/evidence/M63zh-T4-server-files.txt with its count.
   - Partition it into groups by path: e.g. G1 = server/src/http files a-f, G2 = http g-m, G3 = http n-z, G4 = everything else (server/src/jobs, the other server/src dirs, server/src/*.test.ts, server/scripts, server/fixtures). Choose the cut letters so each group is roughly a quarter of the http files; if a group hits the shell timeout, split that group in two and re-run only it.
   - Run each group as `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test <its files...>` with the Bash timeout set to 600000 ms, one group per Bash call, saving each group's full output to .harness/evidence/M63zh-T4-server-G<n>.log (pipe through `tee`; record the exit status of bun, e.g. `set -o pipefail`).
   - Confirm the files counted across groups equal the listed set (no file missing, none twice).
3. `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck` — exit status and output recorded.
4. `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test` — the full mobile suite (it is fast; one run), output saved to .harness/evidence/M63zh-T4-mobile.log.
5. Write .harness/evidence/M63zh-T4-summary.md: for each command/group — the command, exit status, pass / fail / skip / todo counts, test-file count and duration as bun printed them; totals for the server suite (sum of groups); and the names of any failing tests verbatim.

Relevant Files:
- server/package.json, mobile/package.json (scripts: "test": "bun test", "typecheck": "tsc --noEmit")
- server/bunfig.toml, mobile/bunfig.toml (if present)

Files Allowed To Change:
- .harness/evidence/M63zh-T4-* (new files only)

Constraints:
- Change no file outside .harness/evidence/. Do not edit, skip or retry-until-green any test. A failing test is reported, not fixed.
- Never touch the live Mac: no server restart, no requests to the running server on this machine (the tests start their own in-process servers), never touch ~/.phone-models. Do not start Expo. Do not use git stash. Do not commit.
- Foreground only, every command.

Tests:
The commands in Acceptance Criteria 1-4 are the validation.

Return:
- Summary (the counts table)
- Files changed
- Tests run
- Test result (PASS only if every command exited 0)
- Unresolved issues (every failing test, verbatim)
