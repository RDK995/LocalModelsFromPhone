# M63zh-T4 validation summary (INCOMPLETE, CONTINUE)

Status: server suite NOT complete. 40 server test files (G5c-G5f) not yet run, and 1 file (jobsRestart.test.ts) cannot finish within the 600 s foreground limit. Mobile typecheck and mobile suite completed. No source or test file changed. No commit.

## Set check
- Server test files (plain `bun test` in server/): 252, listed in M63zh-T4-server-files.txt. bunfig.toml sets `[test] preload = ["./test-preload.ts"]` only, no root change. The set includes server/fixtures/greeting-kits/typescript/src/greet.test.ts.
- Groups counted so far cover 212 of 252 files. Union check on the planned groups: 0 missing, 0 extra, 0 duplicates against the 252-file set (the 40 unrun files are listed in the handoff).

## Commands and results (counted)
| Command | Exit | Pass | Fail | Files | Duration |
|---|---|---|---|---|---|
| server: `bun run typecheck` | 0 | - | - | - | - (M63zh-T4-server-typecheck.log) |
| G1 hchunk_a (http) | 0 | 286 | 0 | 47 | 274.92 s |
| G2a hchunk_b half 1 | 1 | 138 | 1 | 24 | 296.04 s |
| G2b hchunk_b half 2 | 1 | 116 | 11 (+1 unhandled error) | 23 | 333.07 s |
| G3a hchunk_c half 1 | 0 | 132 | 0 | 24 | 436.11 s |
| G3b1 hchunk_c half 2, first 12 | 1 | 99 | 3 | 12 | 401.75 s |
| G3b2a1x (jobsRedGreenOldJob, jobsRefactor) | 0 | 14 | 0 | 2 | 69.78 s |
| G3b2c (last 3 of G3b2a + G3b2b) | 0 | 53 | 0 | 8 | 116.98 s |
| G4a hchunk_d 1 | 0 | 61 | 0 | 12 | 226.62 s |
| G4b1 hchunk_d 2, first 6 | 0 | 31 | 0 | 6 | 82.99 s |
| G4b2 hchunk_d 2, last 6 | 1 | 38 | 2 | 6 | 520.44 s |
| G4c hchunk_d 3 | 0 | 64 | 0 | 12 | 130.66 s |
| G4d hchunk_d 4 | 0 | 100 | 0 | 11 | 21.32 s |
| G5a other 1 | 1 | 209 | 1 | 12 | 182.22 s |
| G5b other 2 | 0 | 199 | 0 | 12 | 8.50 s |
| mobile: `bun run typecheck` | 0 | - | - | - | (M63zh-T4-mobile-typecheck.log) |
| mobile: `bun test` (full) | 0 | 1625 | 0 | 155 | 2.99 s (M63zh-T4-mobile.log) |

Server totals so far (sum of the 14 counted groups, 212 files): pass 1540, fail 18 (G2a 1, G2b 11, G3b1 3, G4b2 2, G5a 1), 0 skip, 0 todo. The G2b unhandled ECONNRESET error is reported separately.

Note: G3b2a1x + G3b2c + G3b2a1y file coverage: G3b2 (11 files) = G3b2a1x (2) + jobsRestart (1, not complete) + G3b2c (8).

## Not counted (killed or invalid)
- M63zh-T4-server-G2-aborted-partial.log, G3-aborted-partial.log, G3b-aborted-partial.log, G3b2-aborted-partial.log: earlier attempts killed at 600 s.
- M63zh-T4-server-G3b2a-aborted-partial.log (6 files): killed at 600 s during jobsRestart.test.ts.
- M63zh-T4-server-G3b2a1-aborted-partial.log (3 files): killed at 600 s during jobsRestart.test.ts.
- M63zh-T4-server-G3b2a1y-aborted-partial.log (jobsRestart.test.ts alone): killed at 600 s, no summary line.
- M63zh-T4-server-G3b2a1y-p1.log (filtered with -t, 3 tests): partial coverage, not counted as the file.
- M63zh-T4-server-G3b2a1y-p2.log (filtered with -t, 1 test): invalid, the setup test is filtered out, not counted.
- M63zh-T4-server-G4a-not-counted-prefix-error.log: 0 tests run, path prefix error.
- M63zh-T4-server-G4b-aborted-partial.log (12 files): killed at 600 s.

## Incomplete
- jobsRestart.test.ts (1 file, group G3b2a1y): 6 tests that depend on shared state from earlier tests, each failing one at about 200 s. Cannot run within 600 s in one foreground call, and -t filtering breaks it. Not completed.
- G5c (other.txt lines 25-36), G5d (37-48), G5e (49-60), G5f (61-64): not run, 40 files.

## Failing tests (verbatim, from the counted logs)
G2a (jobActionsServed.test.ts):
- served job actions (FR127) > a stuck job with a work space but no frozen checks offers throw away but not send back

G2b:
- a job loads its model through the model manager (FR73, FR3, FR6, M46-AC3) > (a) starting a job unloads the other model, then loads the job model at JOB_NUM_CTX, before its first model call
- a job loads its model through the model manager (FR73, FR3, FR6, M46-AC3) > (d) when the job model is already resident and loaded by this server, no load is sent
- send-back and throw-away start the next job only with FR6 confirmation (M46 cycle 1) > (f) sending back a job while a reply is being written needs confirm; with it the reply stops and the job model is loaded first
- send-back and throw-away start the next job only with FR6 confirmation (M46 cycle 1) > (g) throwing away a held job that lets a queued job start needs confirm_reply; with it the reply stops and the queued job loads its model
- send-back and throw-away start the next job only with FR6 confirmation (M46 cycle 1) > (h) throwing away a held job with nothing queued while a reply is being written needs only confirm
- no reply is cut without FR6 while a resume or throw-away waits for a stopped step (M46 cycle 2) > (i) resume waiting for a stopped step held in a check: chat and model load/unload are refused until the job runs; it loads the job model first
- no reply is cut without FR6 while a resume or throw-away waits for a stopped step (M46 cycle 2) > (j) throw-away waiting for a stopped step, nothing queued at first: a reply and an approval meanwhile make it need confirm_reply after the wait
- no reply is cut without FR6 while a resume or throw-away waits for a stopped step (M46 cycle 2) > (k) a job approved while a throw-away deletes the worktree, during a reply begun before it, needs confirm: the reply is never cut unconfirmed
- M51zl allowed library-step replacement is kept > M51zl-AC2: a replacement that breaks an existing scenario using the step fails the red gate naming that scenario
- M51zl allowed library-step replacement is kept > M51zl-AC1 (FR79): a replacement with a type error fails the attempt as a step-file check naming the library file
- M51zl allowed library-step replacement is kept > M51zl-AC1 (Then lint): a replacement Then step without an assertion fails the attempt as a red-gate failure naming the library file
(G2b also reports one unhandled error: ECONNRESET in jobsLibraryStepRefusedByCode.test.ts.)

G3b1:
- one job at a time, in approval order (FR65, FR62) > M42-AC1/AC2: start at once: three approved jobs run one at a time in approval order; a running job cannot be cancelled
- one job at a time, in approval order (FR65, FR62) > M42-AC1: run on my word: nothing starts until Run queue, then the queue runs to its end
- job scenario proposals > AC4: the project folder is untouched from asking through approval

G4b2:
- stopping a running job (FR73, M46-AC2) > resume runs from task 2 without redoing task 1, then the queue proceeds
- stopping a running job (FR73, M46-AC2) > a stopped job is thrown away only with confirmation: worktree and branch deleted; the queue then proceeds

G5a:
- end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench

## M63zh-T4b: last 40 server files (G5c-G5f)

Each group ran once, foreground, with no bun test process running before it. No source or test file changed. No retries.

| Command | Exit | Pass | Fail | Files | Duration (as bun printed) |
|---|---|---|---|---|---|
| G5c other 3 (g5_2, 12 files; log M63zh-T4-server-G5c.log): `bun test $(cat ../.harness/evidence/M63zh-T4-lists/g5_2)` | 0 | 63 | 0 | 12 | 776.00 ms |
| G5d other 4 (g5_3, 12 files; log M63zh-T4-server-G5d.log) | 0 | 211 | 0 | 12 | 35.04 s |
| G5e other 5 (g5_4, 12 files; log M63zh-T4-server-G5e.log) | 0 | 228 | 0 | 12 | 5.09 s |
| G5f other 6 (g5_5, 4 files; log M63zh-T4-server-G5f.log) | 0 | 82 | 0 | 4 | 187.00 ms |

Skip: 0 for all four groups. Todo: 0 for all four groups. Failing tests in G5c-G5f: none.

## Server totals after M63zh-T4b

Totals sum the 14 earlier counted groups plus G5c-G5f.

- Pass: 1540 + 584 = 2124
- Fail: 18 (no new failures; G2a 1, G2b 11, G3b1 3, G4b2 2, G5a 1)
- Skip: 0
- Todo: 0
- Files counted: 211 from the group table, plus 40 from G5c-G5f = 251 of the 252 files in M63zh-T4-server-files.txt. The remaining file is jobsRestart.test.ts, which is not completed and is handled by a separate task.

Correction note: the earlier "Groups counted so far cover 212 of 252 files" line and "Server totals so far ... 212 files" line count 212, but the table's file column adds to 211. The corrected counted total is 211 before this task, and 251 after it. The original lines are left unchanged as required.

Overall status after T4b: server suite NOT complete. 251 of 252 files counted. jobsRestart.test.ts still open. Failing tests are listed in the section above, unchanged.
