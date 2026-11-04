# M63zh-T4 handoff (turn budget reached, validation incomplete)

Last completed step: server group G3b1 finished; G3b2 was started and timed out (killed by PID, no bun processes left running).

## Scratchpad (group lists, not in repo)
Dir: /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/0cb59d62-1b5b-4bc6-9b36-47bca512e608/scratchpad
- http.txt: 188 server/src/http test files, sorted by basename (LC_ALL=C)
- hchunk_a (47), hchunk_b (47), hchunk_c (47), hchunk_d (47): quarters of http.txt
- other.txt: 64 non-http files (server/src/jobs 44, server/src/* others, scripts 6, fixtures 1). Paths start with `server/`; strip that prefix before passing to bun (cwd is server/).
- g2a.txt (24), g2b.txt (23): halves of hchunk_b
- g3a.txt (24), g3b.txt (23): halves of hchunk_c; g3b1.txt (12) = first 12 of g3b; g3b2.txt (11) = remaining 11, NOT YET PASSED (timed out at 600 s)
- Run pattern that works: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bash -c "bun test \$(cat $S/<list>) > <evidence log> 2>&1; echo EXIT=\$?"` (foreground, timeout 600000). Note the 600 s limit has been hit with 23-47 file groups; use groups of ~12 files or fewer.

## Completed validation
- Server set: .harness/evidence/M63zh-T4-server-files.txt = 252 files (188 http, 64 other). bunfig.toml: `[test] preload = ["./test-preload.ts"]`, no root change. Mobile has no bunfig.toml. The set includes server/fixtures/greeting-kits/typescript/src/greet.test.ts (a fixture file that plain bun test discovers). No *_test/*.spec/*_spec files exist.
- server typecheck: EXIT=0. Log: .harness/evidence/M63zh-T4-server-typecheck.log
- G1 (hchunk_a, 47 files): EXIT=0, 286 pass, 0 fail, 47 files, 274.92 s. Log: .harness/evidence/M63zh-T4-server-G1.log
- G2a (24 files): EXIT=1, 138 pass, 1 fail, 139 tests across 24 files, 296.04 s. Log: .harness/evidence/M63zh-T4-server-G2a.log
  - FAIL: "served job actions (FR127) > a stuck job with a work space but no frozen checks offers throw away but not send back" (jobActionsServed.test.ts:205, expected worktree not null, got null)
- G2b (23 files): EXIT=1, 116 pass, 11 fail, 1 error (unhandled ECONNRESET in jobsLibraryStepRefusedByCode.test.ts), 127 tests across 23 files, 333.07 s. Log: .harness/evidence/M63zh-T4-server-G2b.log
  - FAILS (grep -n '^(fail)' on the log for full verbatim names): jobsJobModel "(a)" and "(d)"; "send-back and throw-away start the next job only with FR6 confirmation (M46 cycle 1) > (f)/(g)/(h)"; "no reply is cut without FR6 ... (M46 cycle 2) > (i)/(j)/(k)"; jobsLibraryStepReplacement "M51zl-AC2", "M51zl-AC1 (FR79)", "M51zl-AC1 (Then lint)" (received "attempt 1: reply rejected - The proposal needs a non-empty \"feature\" title.")
- G3a (24 files): EXIT=0, 132 pass, 0 fail, 132 tests across 24 files, 436.11 s. Log: .harness/evidence/M63zh-T4-server-G3a.log
- G3b1 (12 files, g3b1.txt): EXIT=1, 99 pass, 3 fail, 102 tests across 12 files, 401.75 s. Log: .harness/evidence/M63zh-T4-server-G3b1.log
  - FAILS: "one job at a time, in approval order (FR65, FR62) > M42-AC1/AC2: start at once: three approved jobs run one at a time in approval order; a running job cannot be cancelled" (90139 ms); "one job at a time, in approval order (FR65, FR62) > M42-AC1: run on my word: nothing starts until Run queue, then the queue runs to its end" (90040 ms); "job scenario proposals > AC4: the project folder is untouched from asking through approval" (146 ms)
- Aborted partial logs (killed, kept for the record, not counted): M63zh-T4-server-G2-aborted-partial.log (47 files), M63zh-T4-server-G3-aborted-partial.log, M63zh-T4-server-G3b-aborted-partial.log, M63zh-T4-server-G3b2-aborted-partial.log. Those files must be deleted or left out of the summary; they are not counted.

## Remaining steps (exact)
1. Run g3b2.txt in smaller pieces (e.g. first 6 lines, then the rest), each foreground with the timeout. Log names: M63zh-T4-server-G3b2a.log / G3b2b.log. Then stop and summarize.
2. Run hchunk_d (G4, 47 files) in pieces of <=12 files (write lists with split -l 12 into the scratchpad; ~4 pieces).
3. Run other.txt (G5, 64 files, strip `server/` prefix) in pieces of <=12 files (~6 pieces).
4. Confirm total file count across all groups = 252 with no duplicates (`cat` all group lists, sort, uniq -d should be empty; compare to .harness/evidence/M63zh-T4-server-files.txt).
5. mobile typecheck: `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck` -> .harness/evidence/M63zh-T4-mobile-typecheck.log
6. mobile tests: `cd .../mobile && bun test > .harness/evidence/M63zh-T4-mobile.log 2>&1; echo EXIT=$?`
7. Write .harness/evidence/M63zh-T4-summary.md (command, exit, pass/fail/skip/todo, file count, duration per group; server totals as sum of groups; verbatim failing test names). Delete or mark the aborted-partial logs in the summary as not counted.

## Working tree
Only new untracked files under .harness/evidence/ (M63zh-T4-*) and this handoff file. No source or test file changed. No commit made. The human's untracked reports/ and research_notes/ are untouched.

## Open issues to carry
- Server suite currently has failing tests (listed above). Do not fix; do not retry-until-green. Report verbatim.
- The 600 s foreground limit was hit for 23-47 file groups; 12-file groups took ~400 s, so keep groups at or below 12 files.
