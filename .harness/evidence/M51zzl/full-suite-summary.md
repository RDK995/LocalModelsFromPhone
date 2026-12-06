# M51zzl full server suite summary

HEAD: 9abd480940b4b03d7b5308ee82740c5c6e63019d
Command per group: cd server && perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat group-files-NN) > group-NN.log 2>&1 (foreground, one call per group)

| Group | Files | Pass | Fail | Exit | Seconds |
|---|---|---|---|---|---|
| 00 | 8 | 155 | 0 | 0 | 157.37s |
| 01 | 8 | 159 | 0 | 0 | 8.07s |
| 02 | 8 | 55 | 0 | 0 | 3.70s |
| 03 | 8 | 59 | 0 | 0 | 38.01s |
| 04 | 8 | 48 | 0 | 0 | 153.60s |
| 05 | 8 | 43 | 0 | 0 | 165.33s |
| 06 | 8 | 59 | 0 | 0 | 113.55s |
| 07 | 8 | 59 | 0 | 0 | 40.54s |
| 08 | 8 | 69 | 0 | 0 | 203.47s |
| 09 | 8 | 56 | 0 | 0 | 91.22s |
| 10 | 8 | 42 | 0 | 0 | 136.07s |
| 11 | 8 | 49 | 0 | 0 | 127.78s |
| 12 | 8 | 88 | 0 | 0 | 12.24s |
| 13 | 8 | 90 | 0 | 0 | 900.00ms |
| 14 | 8 | 176 | 0 | 0 | 33.77s |
| 15 | 8 | 172 | 0 | 0 | 4.72s |
| 16 | 4 | 82 | 0 | 0 | 180.00ms |

**Totals:** 17 groups, 132 files, 1461 pass, 0 fail, all exits 0, 2369.4 s summed group time (wall clock larger)

**Typecheck:** cd server && bun run typecheck → exit 0 (typecheck.log)

**File reconciliation:** server-suite-files.txt (132 files) equals sorted union of group-files-00..16 (132 lines, 132 unique); diff empty.

**Mobile suite:** not run (no mobile files changed in batch).

**Failures:** none; single-file re-run not needed.
