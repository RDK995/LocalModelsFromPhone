# M51zzd full suite summary (T2, batch end)

HEAD: 5eca8161bb5f3184959ba9a5ddc4a64cb9642c73 (branch m51zzd-unpassable-step-params)

No source or test file was changed by this task. Only files in .harness/evidence/M51zzd/ were written.

Method: same as M51zzb run2 (see .harness/evidence/M51zzb/run2/full-suite-summary.md). Each server group is one foreground call from server/, under the perl 570-second alarm wrapper, with output written to the group log and the exit status appended as `EXIT=`. No command was backgrounded.

## Focused subsets (AC4)

Command (run from server/, foreground):
`perl -e 'alarm shift; exec @ARGV' 570 bun test $(ls src/http/jobsRedGate*.test.ts src/http/jobsStepDefinitionReview*.test.ts src/jobs/redGate*.test.ts) src/jobs/scenarios.test.ts scripts/m51-live-jobs.test.ts scripts/review-bench.test.ts src/http/jobsStepParameterReplay01.test.ts src/jobs/stepParameters.test.ts src/jobs/stepDefinitions.test.ts; echo EXIT=$?`

Files run (13 in total: 7 from the `ls` globs plus 6 named files):
- src/http/jobsRedGate.test.ts, jobsRedGateLabels.test.ts, jobsRedGatePython.test.ts
- src/http/jobsStepDefinitionReview.test.ts, jobsStepDefinitionReviewPython.test.ts
- src/jobs/redGate.test.ts, redGatePython.test.ts
- scripts/m51-live-jobs.test.ts, scripts/review-bench.test.ts
- src/http/jobsStepParameterReplay01.test.ts, src/jobs/scenarios.test.ts, src/jobs/stepParameters.test.ts, src/jobs/stepDefinitions.test.ts

Result: 229 pass, 0 fail, 1355 expect() calls, across 13 files. EXIT=0 (357 s).
Log: .harness/evidence/M51zzd/focused-subsets.log

## Typecheck

- `cd server && bun run typecheck` (tsc --noEmit) → EXIT=0. Log: typecheck-server.log
- `cd mobile && bun run typecheck` (tsc --noEmit) → EXIT=0. Log: typecheck-mobile.log

## Full server suite (AC5)

File list: server-suite-files.txt. Built with `find . -path ./node_modules -prune -o` for *.test.ts/tsx/js/mjs/jsx under server/, sorted. Result: 129 files. This is 2 more than M51zzb run2 (127). The two extra are src/http/jobsStepParameterReplay01.test.ts and src/jobs/stepParameters.test.ts, both added since M51zzb. No file path is under a worktree, fixture or tmp directory.

Groups: 17 groups. Groups 01-16 each hold 8 files (lines 1-128 of the list). Group 17 holds the last file (line 129). Every file is in exactly one group.

Command template per group (run from server/, foreground):
`perl -e 'alarm shift; exec @ARGV' 570 bun test $(sed -n 'A,Bp' .harness/evidence/M51zzd/server-suite-files.txt)`, output to server-group-NN.log, then `EXIT=$?` appended.

| Group | Files (list lines) | Pass | Fail | Exit | Wall time (bun) |
|---|---|---|---|---|---|
| 01 | 1-8 | 153 | 0 | 0 | 157 s |
| 02 | 9-16 | 159 | 0 | 0 | 8 s |
| 03 | 17-24 | 55 | 0 | 0 | 4 s |
| 04 | 25-32 | 59 | 0 | 0 | 35 s |
| 05 | 33-40 | 48 | 0 | 0 | 154 s |
| 06 | 41-48 | 43 | 0 | 0 | 165 s |
| 07 | 49-56 | 59 | 0 | 0 | 114 s |
| 08 | 57-64 | 59 | 0 | 0 | 40 s |
| 09 | 65-72 | 69 | 0 | 0 | 203 s |
| 10 | 73-80 | 41 | 0 | 0 | 79 s |
| 11 | 81-88 | 44 | 0 | 0 | 120 s |
| 12 | 89-96 | 43 | 0 | 0 | 97 s |
| 13 | 97-104 | 82 | 0 | 0 | 6 s |
| 14 | 105-112 | 143 | 0 | 0 | 24 s |
| 15 | 113-120 | 146 | 0 | 0 | 13 s |
| 16 | 121-128 | 190 | 0 | 0 | 2 s |
| 17 | 129 | 35 | 0 | 0 | 0.16 s |

Server totals: 1428 pass, 0 fail, across 129 files in 17 groups. Every group exit status is 0. No group was killed by the alarm and no group was re-run.

Per-group counts differ from M51zzb run2 in some groups. Group 12 is 43 here against 44 there, group 13 is 82 against 92, group 14 is 143 against 198, and group 16 is 190 against 183. Those groups hold the same files in the same order, apart from the two added files. The per-group totals are therefore not a like-for-like comparison and I have not explained the differences. The totals are the figures to rely on.

Note on an aborted attempt: my first group 01 call used a relative path for the file list. The `sed` read failed, so `bun test` ran with no file arguments and was killed by the alarm (EXIT=142, about 570 s). Its log is kept at aborted/server-group-01-bad-path-attempt.log and is not counted. Group 01 was re-run with an absolute path, and the re-run is the one recorded above (server-group-01.log).

## Mobile full suite (AC5)

- `cd mobile && perl -e 'alarm shift; exec @ARGV' 570 bun test` → 1028 pass, 0 fail, 65 files, EXIT=0 (2.9 s). Log: mobile-suite.log

## Overall

- Focused subsets: 229 pass, 0 fail, 13 files, EXIT=0.
- Typecheck: server EXIT=0, mobile EXIT=0.
- Server full suite: 1428 pass, 0 fail, 129 files, 17 groups, all EXIT=0.
- Mobile full suite: 1028 pass, 0 fail, 65 files, EXIT=0.
- Every test passed.
