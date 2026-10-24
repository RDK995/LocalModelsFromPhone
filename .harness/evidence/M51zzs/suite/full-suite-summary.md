# M51zzs end-of-batch server suite (T3)

HEAD: 94bf36264848c07ca041282decdde08c1c5edd94
Command shape: `cd server && perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzs/suite/group-files-NN)`, one foreground Bash call per group, run in the order 00 to 19.
Mobile suite: not run (no mobile files changed in M51zzs).

| Group | Files | Pass | Fail | Exit | Seconds |
|---|---|---|---|---|---|
| 00 | 2 (slow RedGate http tests) | 36 | 0 | 0 | 128.51 |
| 01 | 8 | 155 | 0 | 0 | 156.78 |
| 02 | 8 | 159 | 0 | 0 | 8.09 |
| 03 | 8 | 55 | 0 | 0 | 3.70 |
| 04 | 8 | 59 | 0 | 0 | 34.50 |
| 05 | 8 | 48 | 0 | 0 | 153.07 |
| 06 | 8 | 41 | 0 | 0 | 141.37 |
| 07 | 8 | 38 | 0 | 0 | 242.78 |
| 08 | 8 | 60 | 0 | 0 | 115.83 |
| 09 | 8 | 48 | 0 | 0 | 33.15 |
| 10 | 8 | 63 | 0 | 0 | 104.64 |
| 11 | 8 | 46 | 0 | 0 | 99.08 |
| 12 | 8 | 36 | 0 | 0 | 136.33 |
| 13 | 8 | 38 | 0 | 0 | 84.05 |
| 14 | 8 | 43 | 0 | 0 | 96.83 |
| 15 | 8 | 82 | 0 | 0 | 5.70 |
| 16 | 8 | 145 | 0 | 0 | 23.46 |
| 17 | 8 | 150 | 0 | 0 | 12.95 |
| 18 | 8 | 204 | 0 | 0 | 2.34 |
| 19 | 1 | 35 | 0 | 0 | 0.16 |

Totals: 147 files, 1541 pass, 0 fail, all 20 group exits 0. Group 00 was run twice: the first run wrote an empty exit file (zsh does not support PIPESTATUS), so it was re-run with the zsh pipestatus form; the re-run gave 36 pass / 0 fail / exit 0 and its log and exit file replace the first run.

Typecheck: `cd server && bun run typecheck` (tsc --noEmit) → exit 0.

File-list reconciliation: group-files-00 through group-files-19 together equal server-suite-files.txt (147 *.test.ts files under server/, excluding node_modules), each file run exactly once. See reconcile.txt and reconcile.diff (empty).
