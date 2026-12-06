# M51zzo full server suite (batch M51zzn + M51zzo, AC3)

HEAD: 65400b99e109b5f6f12986eefcd4acb85b16d2b8
Command per group (cd server first, one foreground call per group):
`perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzo/group-files-NN) > ../.harness/evidence/M51zzo/group-NN.log 2>&1`

Group lists: group-files-00 .. group-files-16 reused from M51zzm; group-files-17 holds the three test files created since M51zzm
(server/src/http/jobsLintRuleShown.test.ts, jobsSplitNewTest.test.ts, jobsSplitReplay04.test.ts).

Note: groups 01 and 02 were issued in the same tool-call batch; they are recorded as separate foreground runs.

| Group | Files | Pass | Fail | Skip | Exit | Seconds |
|---|---|---|---|---|---|---|
| 00 | 8 | 155 | 0 | 0 | 0 | 157 |
| 01 | 8 | 159 | 0 | 0 | 0 | 8 |
| 02 | 8 | 55 | 0 | 0 | 0 | 4 |
| 03 | 8 | 59 | 0 | 0 | 0 | 35 |
| 04 | 8 | 48 | 0 | 0 | 0 | 153 |
| 05 | 8 | 43 | 0 | 0 | 0 | 164 |
| 06 | 8 | 59 | 0 | 0 | 0 | 113 |
| 07 | 8 | 59 | 0 | 0 | 0 | 41 |
| 08 | 8 | 69 | 0 | 0 | 0 | 201 |
| 09 | 8 | 56 | 0 | 0 | 0 | 92 |
| 10 | 8 | 42 | 0 | 0 | 0 | 136 |
| 11 | 8 | 49 | 0 | 0 | 0 | 129 |
| 12 | 8 | 88 | 0 | 0 | 0 | 12 |
| 13 | 8 | 90 | 0 | 0 | 0 | 1 |
| 14 | 8 | 176 | 0 | 0 | 0 | 34 |
| 15 | 8 | 180 | 0 | 0 | 0 | 5 |
| 16 | 6 | 90 | 0 | 0 | 0 | 43 |
| 17 | 3 | 10 | 0 | 0 | 0 | 44 |

**Totals:** 18 groups, 137 files, 1487 pass, 0 fail, 0 skip, all group exits 0.
Compared with M51zzm (1469 pass over 134 files): +18 pass, +3 files (the three new test files: +10 pass in group 17,
and +8 pass from added tests in group 15 for taskPlan.test.ts and trimOutput.test.ts edits in this batch).

**Typecheck:** `cd server && bun run typecheck` (tsc --noEmit) → exit 0 (typecheck.log).

**File reconciliation:** `find . -name '*.test.ts' -not -path '*/node_modules/*'` run from server/ gives 137 files.
Sorted concatenation of group-files-00..17 (137 lines, 137 unique) is identical to that list (diff empty).

**Mobile suite:** `git diff --name-only 411a71891d98d065b7128fb002c77322c3fbe216 HEAD -- mobile/` is empty (0 files). Mobile suite not run.

**Failures:** none.
