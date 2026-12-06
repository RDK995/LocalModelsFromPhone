# M51zzm full server suite (AC5)

HEAD: bfd916354d9e10449437e4ab5b14f4e516b163b0
Command per group (cd server first, one foreground call per group):
`perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat .harness/evidence/M51zzm/group-files-NN) > .harness/evidence/M51zzm/group-NN.log 2>&1`

Group lists: group-files-00 .. group-files-16 (M51zzl split reused; the two files created since M51zzl,
server/src/http/jobsSettledLabels.test.ts and server/src/http/jobsSettledLabelsReplay02.test.ts, added to group 16).

| Group | Files | Pass | Fail | Skip | Exit | Seconds |
|---|---|---|---|---|---|---|
| 00 | 8 | 155 | 0 | 0 | 0 | 157.78 |
| 01 | 8 | 159 | 0 | 0 | 0 | 8.07 |
| 02 | 8 | 55 | 0 | 0 | 0 | 3.68 |
| 03 | 8 | 59 | 0 | 0 | 0 | 34.99 |
| 04 | 8 | 48 | 0 | 0 | 0 | 153.99 |
| 05 | 8 | 43 | 0 | 0 | 0 | 165.26 |
| 06 | 8 | 59 | 0 | 0 | 0 | 113.62 |
| 07 | 8 | 59 | 0 | 0 | 0 | 40.81 |
| 08 | 8 | 69 | 0 | 0 | 0 | 202.51 |
| 09 | 8 | 56 | 0 | 0 | 0 | 90.99 |
| 10 | 8 | 42 | 0 | 0 | 0 | 136.41 |
| 11 | 8 | 49 | 0 | 0 | 0 | 127.55 |
| 12 | 8 | 88 | 0 | 0 | 0 | 12.20 |
| 13 | 8 | 90 | 0 | 0 | 0 | 0.89 |
| 14 | 8 | 176 | 0 | 0 | 0 | 33.77 |
| 15 | 8 | 172 | 0 | 0 | 0 | 4.87 |
| 16 | 6 | 90 | 0 | 0 | 0 | 43.45 |

**Totals:** 17 groups, 134 files, 1469 pass, 0 fail, 0 skip, all group exits 0. Summed group time about 1330.8 s (wall clock larger).
Compared with M51zzl (1461 pass over 132 files), the increase is +8 pass from the two new test files.

**Typecheck:** `cd server && bun run typecheck` (tsc --noEmit) → exit 0 (typecheck.log).

**File reconciliation:** `find . -name '*.test.ts' -not -path '*/node_modules/*'` run from server/ gives 134 files.
Sorted concatenation of group-files-00..16 (134 lines, 134 unique) is identical to that list (diff empty).
No `*_test.*` or `*.spec.*` files exist under server/, so the bun default patterns add nothing beyond *.test.ts.

**Mobile suite:** `git diff --name-only 6cc6b11691ea2c6b0694ad53e03094f3bb9d1898 HEAD -- mobile/` is empty (0 files). Mobile suite not run.

**Failures:** none.
