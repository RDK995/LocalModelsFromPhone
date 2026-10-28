# M63l AC116 end-of-batch suite run (M63l-AC3 suite part)

- Date/time: 2026-10-28 17:04 GMT (run window started 16:28 GMT)
- Commit: abe31553f2f2a8016b7018f497396bb41cc3c9bf
- Worker log: .harness/evidence/M63l-T3-worker.log

## Command exit statuses
| # | Command | Exit | Result |
|---|---|---|---|
| 1 | cd server && bun run typecheck | 0 | tsc --noEmit clean |
| 2 | server full suite, 11 foreground groups (205 files) | 1 | 1 failing test, see below |
| 3 | cd mobile && bun run typecheck | 0 | tsc --noEmit clean |
| 4 | cd mobile && bun test | 0 | 1415 pass, 0 fail |

## Server full suite, per group (groups of 20 consecutive files from `find . -name '*.test.ts' -not -path '*/node_modules/*' | sort`)
Total test files: 205 (groups 00-09 have 20 files each, group 10 has 5).

| Group | First file | Last file | Files | Pass | Fail | Skip | Exit |
|---|---|---|---|---|---|---|---|
| 00 | ./fixtures/greeting-kits/typescript/src/greet.test.ts | ./src/http/deepResearchGate.test.ts | 20 | 334 | 0 | 0 | 0 |
| 01 | ./src/http/deepResearchModelCalls.test.ts | ./src/http/featurePause.test.ts | 20 | 117 | 0 | 0 | 0 |
| 02 | ./src/http/featurePlan.test.ts | ./src/http/jobsChatWaits.test.ts | 20 | 114 | 0 | 0 | 0 |
| 03 | ./src/http/jobsChecks.test.ts | ./src/http/jobsLockedCheckFixRound.test.ts | 20 | 116 | 1 | 0 | 1 |
| 04 | ./src/http/jobsLockedCheckLibraryStep.test.ts | ./src/http/jobsPlanThirdAttempt.test.ts | 20 | 111 | 0 | 0 | 0 |
| 05 | ./src/http/jobsProgressFields.test.ts | ./src/http/jobsScenarioLabels.test.ts | 20 | 150 | 0 | 0 | 0 |
| 06 | ./src/http/jobsScenarioReview.test.ts | ./src/http/jobsStepTrapsState.test.ts | 20 | 106 | 0 | 0 | 0 |
| 07 | ./src/http/jobsStop.test.ts | ./src/http/webFailure.test.ts | 20 | 154 | 0 | 0 | 0 |
| 08 | ./src/http/webQuiet.test.ts | ./src/jobs/libraryStepReplacement.test.ts | 20 | 158 | 0 | 0 | 0 |
| 09 | ./src/jobs/liveWords.test.ts | ./src/jobs/workerActions.test.ts | 20 | 361 | 0 | 0 | 0 |
| 10 | ./src/models/manager.test.ts | ./src/web/tools.test.ts | 5 | 140 | 0 | 0 | 0 |

## Failure and rerun
- Group 03 failed one test: `src/http/jobsLibraryStepApprove.test.ts`, test "M51zl-AC4: approve keeps the replacement on the job branch in the project's library step file; the starter kit files are unchanged".
  Cause in log: `ENOENT ... kits/typescript/features/steps/greet.steps.ts` (test reads `KITS/typescript/<LIB>` at line 207).
- Rerun alone: `bun test ./src/http/jobsLibraryStepApprove.test.ts` → exit 1; 3 pass, 1 fail, same test and same failure. Deterministic, not a flake.
- Not edited (per packet). Logged as unresolved; likely caused by the M63k kit change (kits now hold tools and config only).
- Known flake `src/http/featureRetrySkip.test.ts` is in group 02 and passed there; no rerun needed.
- Skip counts: none reported in any group (bun prints no skip line when 0).

## Totals
| Suite | Files | Tests | Pass | Fail | Skip | Exit |
|---|---|---|---|---|---|---|
| Server (full, 11 groups) | 205 | 1862 | 1861 | 1 | 0 | 1 |
| Mobile (full, one run) | 120 | 1415 | 1415 | 0 | 0 | 0 |

Note: the packet expected 116 mobile test files; `bun test` reported 120 files. Counted as reported by bun.

## Verbatim summary lines (last lines of each run)
```
group 00:  334 pass | Ran 334 tests across 20 files. [166.58s]
group 01:  117 pass | Ran 117 tests across 20 files. [88.61s]
group 02:  114 pass | Ran 114 tests across 20 files. [210.99s]
group 03:  116 pass | Ran 117 tests across 20 files. [345.47s]
group 04:  111 pass | Ran 111 tests across 20 files. [403.62s]
group 05:  150 pass | Ran 150 tests across 20 files. [253.08s]
group 06:  106 pass | Ran 106 tests across 20 files. [315.19s]
group 07:  154 pass | Ran 154 tests across 20 files. [228.55s]
group 08:  158 pass | Ran 158 tests across 20 files. [5.46s]
group 09:  361 pass | Ran 361 tests across 20 files. [37.40s]
group 10:  140 pass | Ran 140 tests across 5 files. [734.00ms]
group 03 rerun (jobsLibraryStepApprove.test.ts):  1 fail | Ran 4 tests across 1 file. [16.64s]
mobile test:  1415 pass | Ran 1415 tests across 120 files. [2.94s]
```

## T4 rerun after path fix

Fix: `server/src/http/jobsLibraryStepApprove.test.ts` only. Added `const GREETING_KITS = join(import.meta.dir, "../../fixtures/greeting-kits");` and the line-207 read of `LIB` now uses `GREETING_KITS` instead of `KITS`. Path-only; no expect, test name, timeout, or `KITS`/`kitHashes` change.

| Run | Command | Exit | Summary |
|---|---|---|---|
| File alone | `cd server && bun test src/http/jobsLibraryStepApprove.test.ts` | 0 | 4 pass, 0 fail, 26 expect() calls; log `.harness/evidence/M63l-T4-file.log` |
| Typecheck | `cd server && bun run typecheck` | 0 | tsc --noEmit clean; log `.harness/evidence/M63l-T4-typecheck.log` |
| Group 03 rerun | `bun test` on files 61-80 of the sorted list (`.harness/evidence/M63l-T4-group03-files.txt`) | 0 | 117 pass, 0 fail, 1174 expect() calls; `Ran 117 tests across 20 files. [346.80s]`; log `.harness/evidence/M63l-T4-group03.log` |

Group 03 in T3 was 116 pass / 1 fail / exit 1. The rerun replaces it with 117 pass / 0 fail / exit 0.

### Corrected server totals (T3 groups 00-10, group 03 replaced by the T4 rerun)

| Suite | Files | Tests | Pass | Fail | Skip | Exit |
|---|---|---|---|---|---|---|
| Server (full, 11 groups) | 205 | 1862 | 1862 | 0 | 0 | 0 |

Check: group sums 334+117+114+117+111+150+106+154+158+361+140 = 1862. Pass sum is 1862 with 0 fail. This is the T3 per-group run with group 03 replaced; the whole suite was not run again in one pass. Mobile results from T3 are unchanged.
