# M51zzy T6 end-of-batch validation (AC79-AC83, AC84) - re-run after T5

HEAD: 32147fcfcba1d3556ad9824988686e45e96d7894

Server test files: 159 (src/ and scripts/ only; no tests/ root; `find server -name '*.test.ts*'` outside node_modules gives the same 159 files). Groups 00-19 hold 156 non-red-gate files (8 per group, last group 4); group 20 holds the 3 jobsRedGate*.test.ts files.

Each group ran as one foreground `bun test` call from server/, with `perl -e 'alarm 560; exec @ARGV'` wrapping. No group timed out (no exit 142), so no splits were needed.

## Per-group table (server `bun test`)

| Group | Files | Pass | Fail | Exit | Seconds |
|---|---|---|---|---|---|
| 00 | 8 | 158 | 0 | 0 | 160 |
| 01 | 8 | 159 | 0 | 0 | 8 |
| 02 | 8 | 55 | 0 | 0 | 4 |
| 03 | 8 | 59 | 0 | 0 | 35 |
| 04 | 8 | 37 | 0 | 0 | 146 |
| 05 | 8 | 56 | 0 | 0 | 158 |
| 06 | 8 | 37 | 0 | 0 | 249 |
| 07 | 8 | 53 | 0 | 0 | 114 |
| 08 | 8 | 44 | 0 | 0 | 93 |
| 09 | 8 | 51 | 0 | 0 | 18 |
| 10 | 8 | 53 | 0 | 0 | 89 |
| 11 | 8 | 36 | 0 | 0 | 128 |
| 12 | 8 | 42 | 0 | 0 | 142 |
| 13 | 8 | 46 | 0 | 0 | 115 |
| 14 | 8 | 43 | 0 | 0 | 98 |
| 15 | 8 | 82 | 0 | 0 | 6 |
| 16 | 8 | 135 | 0 | 0 | 11 |
| 17 | 8 | 168 | 0 | 0 | 24 |
| 18 | 8 | 187 | 0 | 0 | 5 |
| 19 | 4 | 82 | 0 | 0 | 1 |
| 20 (red-gate) | 3 | 42 | 0 | 0 | 151 |

Totals: server 1625 pass, 0 fail, 159 files, 21 groups, all group exits 0.

Typecheck: server `bun run typecheck` exit 0; mobile `bun run typecheck` exit 0.

Mobile `bun test`: exit 0; 1033 pass / 0 fail; Ran 1033 tests across 65 files.

File-list reconciliation: union of group-files-00..20.txt (sorted) diffed against server-suite-files.txt -> identical (159 lines, no duplicates, no omissions).

Comparison: the T3 run at 87d7a79 had 1619 pass / 6 fail; this run 1625 pass / 0 fail. The M51zzr suite2 run had 1530/0 over 145 files (different batch; not a like-for-like total).

Artifacts beside this file: group-NN.log / .exit / .sec, group-files-NN.txt, server-suite-files.txt, nonred.txt, redgate-files.txt, all-test-files-anywhere.txt, server-typecheck.{log,exit}, mobile-typecheck.{log,exit}, mobile-test.{log,exit}.
