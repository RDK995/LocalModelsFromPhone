# M51zzb full suite summary (run 2)

HEAD: ea6a384add6db0486c8b567af00b93ebee2c997d (branch m51zzb-phone-sent-back-note)

Re-run after fix commit ea6a384 (M51zzb T4: plain-words rule ignores quoted text; review-bench counts a plain-words refusal as caught). The first run (run 1, HEAD 82fb1eb) is kept unchanged in .harness/evidence/M51zzb/.

Server file list: .harness/evidence/M51zzb/run2/server-suite-files.txt (127 files, rebuilt fresh at HEAD; identical to run 1's list; none under a worktree, fixture or tmp directory)

Command template for each group (run from server/, foreground, Bash timeout 600000, perl alarm 570):
`perl -e 'alarm shift; exec @ARGV' 570 bun test <group files> 2>&1 | tee ../.harness/evidence/M51zzb/run2/server-group-NN.log >/dev/null; exit ${PIPESTATUS[0]}`
(Group 01 sent tee's stdout to the terminal; groups 02-16 sent it to /dev/null. The log files are identical in content either way.)

GROUP 01 (files 1-8, 8 files): bun test <8 files> -> pass 153 fail 0, exit 0, 158 s
GROUP 02 (files 9-16, 8 files): bun test <8 files> -> pass 159 fail 0, exit 0, 8 s
GROUP 03 (files 17-24, 8 files): bun test <8 files> -> pass 55 fail 0, exit 0, 4 s
GROUP 04 (files 25-32, 8 files): bun test <8 files> -> pass 59 fail 0, exit 0, 36 s
GROUP 05 (files 33-40, 8 files): bun test <8 files> -> pass 48 fail 0, exit 0, 155 s
GROUP 06 (files 41-48, 8 files): bun test <8 files> -> pass 43 fail 0, exit 0, 166 s
GROUP 07 (files 49-56, 8 files): bun test <8 files> -> pass 59 fail 0, exit 0, 115 s
GROUP 08 (files 57-64, 8 files): bun test <8 files> -> pass 59 fail 0, exit 0, 41 s
GROUP 09 (files 65-72, 8 files): bun test <8 files> -> pass 69 fail 0, exit 0, 204 s
GROUP 10 (files 73-80, 8 files): bun test <8 files> -> pass 41 fail 0, exit 0, 80 s
GROUP 11 (files 81-88, 8 files): bun test <8 files> -> pass 42 fail 0, exit 0, 121 s
GROUP 12 (files 89-96, 8 files): bun test <8 files> -> pass 44 fail 0, exit 0, 92 s
GROUP 13 (files 97-104, 8 files): bun test <8 files> -> pass 92 fail 0, exit 0, 6 s
GROUP 14 (files 105-112, 8 files): bun test <8 files> -> pass 198 fail 0, exit 0, 24 s
GROUP 15 (files 113-120, 8 files): bun test <8 files> -> pass 114 fail 0, exit 0, 14 s
GROUP 16 (files 121-127, 7 files): bun test <7 files> -> pass 183 fail 0, exit 0, 1 s

Server totals: 1418 tests across 127 files in 16 groups; pass 1418, fail 0. Server elapsed (sum of group wall times): about 1225 s.
Re-runs: none (no group had a failure).

Note against run 1: group 01 is now 153 pass 0 fail (run 1: 151 pass 2 fail, the two failures were scripts/m51-live-jobs.test.ts and scripts/review-bench.test.ts). Group 14 now reports 198 tests (run 1: 193); no source or test file was changed by this task, so the difference is recorded as observed and not explained here.

Mobile: bun test (mobile/, full) -> pass 1028 fail 0, exit 0, 3 s, 65 files (mobile-suite.log)

Typecheck server: bun run typecheck (server/) -> exit 0, 2 s (typecheck-server.log)
Typecheck mobile: bun run typecheck (mobile/) -> exit 0, 2 s (typecheck-mobile.log)

Overall: every test passed. Server 1418/1418 across 127 files (16 groups, no re-runs), mobile 1028/1028 across 65 files, both typechecks exit 0.
