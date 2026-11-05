# M63zh-T10 — regression re-run of the 9 files in their 12-file groups (after T7-T9)

Commit at start: d8a49db3. Source files list: `.harness/evidence/M63zh-T4-server-files.txt` (252 lines).
Chunk lists: `.harness/evidence/M63zh-T10-lists/C01, C07, C09, C12, C13, C15` (12 lines each, `server/` rewritten to `./`).

## Typecheck

| Command | Exit | Log |
|---|---|---|
| `cd server && bun run typecheck` (`tsc --noEmit`) | 0 | `.harness/evidence/M63zh-T10-typecheck.log` |

## Counted runs

All runs: `cd server && perl -e 'alarm 580; exec @ARGV' bun test $(cat ../.harness/evidence/M63zh-T10-lists/<chunk>)`, foreground, one per chunk. No chunk was killed by the 580 s alarm, so no halves were run and no `-aborted-partial` logs exist. `pgrep -fl "bun test"` was empty before every run.

| Chunk | Exit | Pass | Fail | Files | Duration (bun) | Log |
|---|---|---|---|---|---|---|
| C01 (review-bench.test.ts, lines 1-12) | 0 | 210 | 0 | 12 | 190.97 s | `.harness/evidence/M63zh-T10-server-C01.log` |
| C07 (jobActionsServed, lines 73-84) | 0 | 67 | 0 | 12 | 104.97 s | `.harness/evidence/M63zh-T10-server-C07.log` |
| C09 (jobsJobModel, jobsLibraryStepRefusedByCode, jobsLibraryStepReplacement; lines 97-108) | 0 | 72 | 0 | 12 | 246.01 s | `.harness/evidence/M63zh-T10-server-C09.log` |
| C12 (jobsProposals, jobsQueue; lines 133-144) | 0 | 102 | 0 | 12 | 224.00 s | `.harness/evidence/M63zh-T10-server-C12.log` |
| C13 (jobsRestart; lines 145-156) | 0 | 75 | 0 | 12 | 205.85 s | `.harness/evidence/M63zh-T10-server-C13.log` |
| C15 (jobsStop; lines 169-180) | 0 | 70 | 0 | 12 | 208.83 s | `.harness/evidence/M63zh-T10-server-C15.log` |

## Totals

- Counted runs: 6 (of 6 chunks; 0 halves)
- Files: 72 (6 × 12); all 9 target files are inside the chunks listed above
- Tests: 596 pass, 0 fail (sum of the six "Ran N tests" lines: 210 + 67 + 72 + 102 + 75 + 70)
- Expect calls: 2249 + 790 + 715 + 1289 + 1784 + 763 (per-log `expect() calls` lines)
- Typecheck: exit 0

## Failing tests

None. No test failed in any counted run.

## Unhandled errors

None. No `Unhandled` lines in any log.

## Logged errors (not failures)

- C07, `.harness/evidence/M63zh-T10-server-C07.log` line 20: `error: connection lost mid-stream`, raised at `server/src/http/featureStream.test.ts:167` (`controller.error(new Error("connection lost mid-stream"))`). This is the test deliberately simulating a dropped stream; the test passes. Recorded for completeness only.
