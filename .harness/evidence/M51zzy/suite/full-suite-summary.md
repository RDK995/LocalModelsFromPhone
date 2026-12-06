# M51zzy T3 end-of-batch validation (AC79-AC83, AC84)

HEAD: 87d7a7907b269deefdbf14f892418cf999714d30

Server test files: 159 (src/ and scripts/ only; no tests/ root; bun discovery has no other test patterns in server/). Groups 00-19 hold 156 non-red-gate files (8 per group, last group 4); group 20 holds the 3 jobsRedGate*.test.ts files.

## Per-group table (server `bun test`, foreground, one group per call)

Pass counts are derived as Ran total minus fails from each group's log.

| Group | Files | Tests | Fail | Exit | Seconds |
|---|---|---|---|---|---|
| 00 | 8 | 158 | 2 | 1 | 151 |
| 01 | 8 | 159 | 0 | 0 | 8 |
| 02 | 8 | 55 | 0 | 0 | 4 |
| 03 | 8 | 59 | 0 | 0 | 35 |
| 04 | 8 | 37 | 1 | 1 | 146 |
| 05 | 8 | 56 | 0 | 0 | 158 |
| 06 | 8 | 37 | 0 | 0 | 249 |
| 07 | 8 | 53 | 1 | 1 | 112 |
| 08 | 8 | 44 | 1 | 1 | 92 |
| 09 | 8 | 51 | 0 | 0 | 18 |
| 10 | 8 | 53 | 0 | 0 | 89 |
| 11 | 8 | 36 | 1 | 1 | 125 |
| 12 | 8 | 42 | 0 | 0 | 142 |
| 13 | 8 | 46 | 0 | 0 | 115 |
| 14 | 8 | 43 | 0 | 0 | 97 |
| 15 | 8 | 82 | 0 | 0 | 6 |
| 16 | 8 | 135 | 0 | 0 | 11 |
| 17 | 8 | 168 | 0 | 0 | 23 |
| 18 | 8 | 187 | 0 | 0 | 4 |
| 19 | 4 | 82 | 0 | 0 | 0 |
| 20 (red gate) | 3 | 42 | 0 | 0 | 151 |

Totals across the grouped run: 1625 tests, 6 fail, 1619 pass, 159 files, 21 groups. Every group finished well under the 560 s alarm; no exit 142.

## Failing tests and solo re-runs (one file alone, once)

| File | Failing test(s) | Group run | Solo re-run |
|---|---|---|---|
| scripts/m51s-check-proof.test.ts | M51s check proof > runs a TypeScript job both ways through the real checks and writes verdicts and reasons into the output dir only | exit 1 (group 00) | exit 1 (retry-01) |
| scripts/review-bench.test.ts | held-out fixtures > good variants pass lint/typecheck untouched and the red gate; bad variants reach the reviews they are meant for | exit 1 (group 00) | exit 1 (retry-02) |
| src/http/jobsChecks.test.ts | task checks > M40a-AC2: the failing unit test's assertion text reaches the next worker request without foreign stack frames | exit 1 (group 04) | exit 1 (retry-03) |
| src/http/jobsMislabelReplay02.test.ts | M51zza-AC1: sent back to the proposer on the second red-gate run, with the scenario named and the red-gate output | exit 1 (group 07) | exit 1 (retry-04) |
| src/http/jobsPlanReplay01.test.ts | M51zz-AC3: a third plan attempt follows the two recorded plans, and its request names keeps_working with the coverage rule | exit 1 (group 08) | exit 1 (retry-05) |
| src/http/jobsSettledLabelsReplay02.test.ts | M51zzm-AC4: the rewrite after the first send-back, labelled new by the proposer, is offered and approved as keeps_working | exit 1 (group 11) | exit 1 (retry-06) |

All six failures reproduce on the solo re-run. Nothing was fixed (task constraint). Logs: group-00/04/07/08/11.log and retry-01..06-*.log.

## Typechecks

| Check | Exit | Log |
|---|---|---|
| server `bun run typecheck` (tsc --noEmit) | 0 | typecheck-server.log |
| mobile `bun run typecheck` (tsc --noEmit) | 0 | typecheck-mobile.log |

## Mobile suite

`bun test` in mobile/: exit 0; 1033 pass / 0 fail; 15431 expect() calls; 65 files; 2.85 s. Log: mobile-test.log.

## Reconciliation

Union of group-files-00..20.txt (sorted, "./" prefix stripped) diffed against server-suite-files.txt: identical (159 lines). Duplicate entries across groups: 0.

## Result

FAIL. Not every group exits 0: groups 00, 04, 07, 08 and 11 exit 1 with 6 failing tests in total, all reproduced on solo re-run. Reconciliation identical, both typechecks exit 0, mobile suite 0 fail.
