# M51zzr T3 end-of-batch full suite (M51zzq + M51zzr)

HEAD: 05a1b47855caa9541d73ec6d53a099399ee6725b
Result: FAIL (server: 1525 pass / 5 fail across 19 groups; 4 files fail alone too)

## Server groups (`cd server && perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzr/suite/group-files-NN)`, run in foreground, one per call)

| group | files | pass | fail | exit | seconds | log |
|---|---|---|---|---|---|---|
| 00 | 8 | 153 | 2 | 1 (inferred from fail count; the exit echo for this call was lost) | 144.28 | group-00.log |
| 01 | 8 | 159 | 0 | 0 | 8.06 | group-01.log |
| 02 | 8 | 55 | 0 | 0 | 3.69 | group-02.log |
| 03 | 8 | 59 | 0 | 0 | 34.71 | group-03.log |
| 04 | 8 | 48 | 0 | 0 | 154.65 | group-04.log |
| 05 | 8 | 36 | 0 | 0 | 141.09 | group-05.log |
| 06 | 8 | 51 | 1 | 1 | 233.78 | group-06.log |
| 07 | 8 | 50 | 0 | 0 | 122.16 | group-07.log |
| 08 | 8 | 61 | 0 | 0 | 11.06 | group-08.log |
| 09 | 8 | 64 | 1 | 1 | 175.33 | group-09.log |
| 10 | 8 | 46 | 0 | 0 | 103.88 | group-10.log |
| 11 | 8 | 37 | 0 | 0 | 135.34 | group-11.log |
| 12 | 8 | 35 | 1 | 1 | 85.28 | group-12.log |
| 13 | 8 | 44 | 0 | 0 | 90.64 | group-13.log |
| 14 | 8 | 92 | 0 | 0 | 5.71 | group-14.log |
| 15 | 8 | 202 | 0 | 0 | 23.77 | group-15.log |
| 16 | 8 | 88 | 0 | 0 | 13.81 | group-16.log |
| 17 | 8 | 230 | 0 | 0 | 1.19 | group-17.log |
| redgate | 1 (src/http/jobsRedGate.test.ts, slow, alone) | 15 | 0 | 0 | 56.04 | group-redgate.log |

Totals: 1525 pass, 5 fail (1530 tests). Five failing tests in four files.

## Failing tests (each re-run alone, foreground, once)

| file | group | in group | alone |
|---|---|---|---|
| scripts/m51-live-jobs.test.ts | 00 | 2 fail (19-test file; 17 pass alone) | 2 fail (alone-m51-live-jobs.log) |
| src/http/jobsModelReplies.test.ts | 06 | 1 fail (M51g-AC1) | 1 fail (alone-jobsModelReplies.log) |
| src/http/jobsRedGatePython.test.ts | 09 | 1 fail (M51c-AC1) | 1 fail (alone-jobsRedGatePython.log) |
| src/http/jobsThinkingOff.test.ts | 12 | 1 fail (FR81, M51r-AC1/AC2) | 1 fail (alone-jobsThinkingOff.log) |

Failure excerpts:
- m51-live-jobs: "answers every task question with the spec's choice" → expected "ready_for_sign_off", received "stuck" (test line 255); "a job waiting for a task question with no scripted answer is a driver failure at once" → results[0].error null, expected to contain "driver failure" (line 273).
- jobsModelReplies M51g-AC1: expected waiting_for "task_question", received null (line 203).
- jobsRedGatePython M51c-AC1: expected output to contain the import/step text, received a "Language: python ..." prompt (line 360).
- jobsThinkingOff FR81: expected waiting_for "task_question", received null (line 139).

## Mistake recorded
A group-18 call referenced a non-existent `group-files-18` (groups are 00-17 plus redgate), so `bun test` ran with no file arguments and was killed by the 570s alarm (exit 142). Its log was deleted, and no bun process was left running. Its partial output showed the same four failing tests and nothing new. The redgate group was then run as its own group.

## Mobile
- `cd mobile && bun test` → exit 0; 1033 pass / 0 fail across 65 files (2.88s); log mobile-test.log.

## Typechecks
- `cd server && bun run typecheck` → exit 0 (server-typecheck.log)
- `cd mobile && bun run typecheck` → exit 0 (mobile-typecheck.log)

## File-list reconciliation
server-suite-files.txt (145 files, from `find . -name '*.test.ts' -not -path './node_modules/*' | sort`) vs the union of group-files-00..17 + group-files-redgate: identical, 145 unique, no duplicates. See reconciliation.txt, discovered-sorted.txt, union-sorted.txt.
