# M51zzb full suite summary

HEAD: 82fb1eb41e82653467c32153fc888f8aa5df8b3a (branch m51zzb-phone-sent-back-note)

Server file list: .harness/evidence/M51zzb/server-suite-files.txt (127 files, none under a worktree, fixture or tmp directory)

Command template for each group (run from server/, foreground, Bash timeout 600000):
`perl -e 'alarm shift; exec @ARGV' 570 bun test <group files> 2>&1 | tee ../.harness/evidence/M51zzb/server-group-NN.log; exit ${PIPESTATUS[0]}`

GROUP 01 (files 1-8, 8 files): bun test <8 files> -> pass 151 fail 2, exit 1, 159 s
GROUP 02 (files 9-16, 8 files): bun test <8 files> -> pass 159 fail 0, exit 0, 8 s
GROUP 03 (files 17-24, 8 files): bun test <8 files> -> pass 55 fail 0, exit 0, 4 s
GROUP 04 (files 25-32, 8 files): bun test <8 files> -> pass 59 fail 0, exit 0, 38 s
GROUP 05 (files 33-40, 8 files): bun test <8 files> -> pass 48 fail 0, exit 0, 154 s
GROUP 06 (files 41-48, 8 files): bun test <8 files> -> pass 43 fail 0, exit 0, 167 s
GROUP 07 (files 49-56, 8 files): bun test <8 files> -> pass 59 fail 0, exit 0, 115 s
GROUP 08 (files 57-64, 8 files): bun test <8 files> -> pass 59 fail 0, exit 0, 41 s
GROUP 09 (files 65-72, 8 files): bun test <8 files> -> pass 69 fail 0, exit 0, 205 s
GROUP 10 (files 73-80, 8 files): bun test <8 files> -> pass 41 fail 0, exit 0, 79 s
GROUP 11 (files 81-88, 8 files): bun test <8 files> -> pass 42 fail 0, exit 0, 120 s
GROUP 12 (files 89-96, 8 files): bun test <8 files> -> pass 44 fail 0, exit 0, 92 s
GROUP 13 (files 97-104, 8 files): bun test <8 files> -> pass 92 fail 0, exit 0, 6 s
GROUP 14 (files 105-112, 8 files): bun test <8 files> -> pass 193 fail 0, exit 0, 24 s
GROUP 15 (files 113-120, 8 files): bun test <8 files> -> pass 114 fail 0, exit 0, 14 s
GROUP 16 (files 121-127, 7 files): bun test <7 files> -> pass 183 fail 0, exit 0, 1 s

Failing tests in GROUP 01 (grouped run, logs server-group-01.log):
- scripts/m51-live-jobs.test.ts: "M51 live-jobs driver > rejects a proposal whose quoted expected value is a file path, with a note, then approves the real one" (expected "rejected", received "approved", scripts/m51-live-jobs.test.ts:225)
- scripts/review-bench.test.ts: "held-out fixtures > good variants pass lint/typecheck untouched and the red gate; bad variants reach the reviews they are meant for" (expected >= 1, received 0 at bad/h01-py-shout; ~60 s)

Re-runs (each file alone, once, same wrapper):
- scripts/m51-live-jobs.test.ts -> server-rerun-m51-live-jobs.test.log: pass 16 fail 1, exit 1, 51 s. Same test fails again.
- scripts/review-bench.test.ts -> server-rerun-review-bench.test.log: pass 10 fail 1, exit 1, 69 s. Same test fails again.

Server totals (grouped run, including the 2 failures above): 1413 tests across 127 files in 16 groups; pass 1411, fail 2.
Server totals after re-runs: the two failing tests failed on both attempts. No other file failed.
Server elapsed (sum of group wall times, excluding re-runs): about 1227 s.

Mobile: bun test (mobile/, full) -> pass 1028 fail 0, exit 0, 3 s, 65 files (mobile-suite.log)

Typecheck server: bun run typecheck -> exit 0 (typecheck-server.log)
Typecheck mobile: bun run typecheck -> exit 0 (typecheck-mobile.log)

Overall: NOT every test passed. Server has 2 failing tests (scripts/m51-live-jobs.test.ts and scripts/review-bench.test.ts, both failing on the grouped run and on the solo re-run). Mobile suite and both typechecks passed.
