# M51zzp full server suite (batch M51zzp, AC4)

HEAD: 11c62eab295bff972b60e37cab2ee26bf22046a1
Command per group (cd server first, one foreground call per group):
`perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzp/group-files-NN) > ../.harness/evidence/M51zzp/group-NN.log 2>&1`

Group lists: group-files-00 .. group-files-16 copied from M51zzo; group-files-17 holds the three M51zzo files plus two files created since (server/src/http/jobsProposalRoundHistory.test.ts, jobsProposalReplayM51zzp.test.ts).

| Group | Files | Pass | Fail | Skip | Exit | Seconds |
|---|---|---|---|---|---|---|
| 00 | 8 | 155 | 0 | 0 | 0 | 157 |
| 01 | 8 | 159 | 0 | 0 | 0 | 8 |
| 02 | 8 | 55 | 0 | 0 | 0 | 3 |
| 03 | 8 | 59 | 0 | 0 | 0 | 34 |
| 04 | 8 | 48 | 0 | 0 | 0 | 152 |
| 05 | 8 | 43 | 0 | 0 | 0 | 164 |
| 06 | 8 | 59 | 0 | 0 | 0 | 114 |
| 07 | 8 | 59 | 0 | 0 | 0 | 39 |
| 08 | 8 | 69 | 0 | 0 | 0 | 202 |
| 09 | 8 | 56 | 0 | 0 | 0 | 90 |
| 10 | 8 | 42 | 0 | 0 | 0 | 135 |
| 11 | 8 | 49 | 0 | 0 | 0 | 126 |
| 12 | 8 | 88 | 0 | 0 | 0 | 11 |
| 13 | 8 | 90 | 0 | 0 | 0 | 0 |
| 14 | 8 | 180 | 0 | 0 | 0 | 33 |
| 15 | 8 | 180 | 0 | 0 | 0 | 4 |
| 16 | 6 | 90 | 0 | 0 | 0 | 43 |
| 17 | 5 | 16 | 0 | 0 | 0 | 44 |

**Totals:** 18 groups, 139 files, 1497 pass, 0 fail, 0 skip, all group exits 0.

Compared with M51zzo (1487 pass over 137 files): +10 pass over +2 files = +6 in group 17 (two new files, 16 vs 10 pass) and +4 in group 14 (176 to 180 pass); group 15 unchanged at 180.

**Typecheck:** `cd server && bun run typecheck` (tsc --noEmit) → exit 0 (typecheck.log).

**File reconciliation:** `find . -name '*.test.ts' -not -path '*/node_modules/*'` run from server/ gives 139 files. Sorted concatenation of group-files-00..17 (139 lines, 139 unique) is identical (diff empty).

**Mobile suite:** `git diff --name-only c8cf08226248c8ae6352cf6a4917f688cb0d239f HEAD -- mobile/` is empty (0 files). Mobile suite not run.

**Failures:** none.
