## M51zzp — A rejected scenario proposal shows a way through: reword-only when the library step is the only new one, every matched step named, earlier reasons kept

Status: DONE

### Outcome

Fix within the agreed requirements (FR66; AC57(b)/(c) and the run-9 decision, which call 'use the library step' a dead end and agree 'reword only, with a worked example'), found by M51zzi try 6's diagnosis (T24, .harness/evidence/M51zzi/try6/diagnosis.md, CLASS-06 GAP_WITHIN_REQUIREMENTS). Job 06 ended stuck at scenario proposal in M51zzi tries 3 and 6 (3 of 12 runs since AC57): the library-match rejection (server/src/jobs/scenarios.ts:365-367) offers 'either use the library step or word your new step differently' with no example when the scenario's When is a library step, even when that step is the proposal's only new step, so using it hits the no-new-step refusal (scenarios.ts:316/377); each rejection names only the first bad step (scenarios.ts:357-368); a retry carries only the last rejected reply and reason (jobs.ts:2563-2578, 2976-2981), and the repeat check compares only with that reply (jobs.ts:2571-2575), so the model went back to its first rejected proposal unflagged. Now: when using the library step would leave no new step, the rejection offers only rewording, with the worked example; one rejection names every library-matched new step; a retry keeps every earlier check reason of the round, latest last and taking precedence, and flags a return to any already-rejected proposal. FR66's 3 proposal attempts unchanged. Proved offline with a scripted fake Ollama through the server API, including replays of try 3's and try 6's job 06 exchanges. End of batch: the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because the change touches shared job code just before a live try. No live action, no server restart. After M51zzp is DONE, M51zzi try 7 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 2-3 production files, ~4 worker tasks, one outcome, no live proof).

Owns: none owned. Traces to: FR66, AC57.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

- .harness/as-built/M51zzp.md - RECORDED: C16 observed, 3 edges, 5/5 files attributed, no claim mismatches

### Acceptance Criteria

- [x] **M51zzp-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: when a proposal's new step matches a library step and using the library step would leave the proposal with no new step (whether the scenario's When is new or a library step), the rejection offers only rewording that new step, with a worked example, and does not offer using the library step; a replay of M51zzi try 6's job 06 proposal exchange (.harness/evidence/M51zzi/try6/records/06-py-greet-default.json) shows this in the next request sent.
- [x] **M51zzp-AC2**: When a proposal has more than one new step that matches a library step, in any of its scenarios, a single rejection names every such step; a replay of M51zzi try 3's job 06 proposal exchange (.harness/evidence/M51zzi/try3/records/) shows every matched step named in the first rejection.
- [x] **M51zzp-AC3**: A proposal retry carries every earlier proposal-check rejection reason from the same round, latest last and stated to take precedence; when the model returns any proposal already rejected in that round, the retry says it is a repeat and names the step to change; FR66's 3 proposal attempts are unchanged and the existing AC57 tests pass unchanged.
- [x] **M51zzp-AC4**: End of batch: the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if the milestone changed mobile files.

### Baseline

c8cf08226248c8ae6352cf6a4917f688cb0d239f on m51zzp-proposal-reject-way-through

### Evidence

- T1 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, dbf69a7: library-match rejection names every matched step in one reason; reword-only with example when using the library step would leave no new step (AC1/AC2 unit) - .harness/evidence/M51zzp-T1-verifier.log (78/0, typecheck 0)
- T2 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, 3082a67: retry carries every earlier rejection reason of the round, latest last with precedence; repeat of any earlier rejected reply flagged naming the step (also in the proposal_rejected detail, since an attempt-3 repeat has no later request); 3 attempts unchanged; existing AC57 tests unchanged (AC3) - .harness/evidence/M51zzp-T2-verifier.log (17/0, typecheck 0)
- T3 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS: API replays of try 6 (AC1, AC3) and try 3 (AC2) job 06 records, replies read from the record files - server/src/http/jobsProposalReplayM51zzp.test.ts, .harness/evidence/M51zzp-T3-verifier.log (77/0, typecheck 0)
- T4 Cheap (haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 9ae7a4d: full server suite as 18 foreground groups, 139 files, 1497 pass / 0 fail / 0 skip, every group exit 0; typecheck 0; group lists reconcile with find (diff empty); mobile unchanged since baseline, mobile suite not required (AC4) - .harness/evidence/M51zzp/full-suite.md; verifier re-ran all 18 groups with identical counts

### Validation

- Focused: bun test (from server/) over the scenario-check and proposal-retry tests and the new replay/API tests, plus bun run typecheck.
- End of batch: full server bun test as foreground groups (perl alarm under the 10-min shell cap, as M51zzo), never in the background, one group per turn; mobile suite only if mobile files changed.
- Result 9ae7a4d: full server suite 1497/0/0 over 139 files in 18 foreground groups, typecheck 0 (.harness/evidence/M51zzp/full-suite.md); mobile untouched.

### Review

- Cycle 1 (2026-10-22): PASS, tier Mid (sonnet, HIGHEST_TASK_TIER_MID), whole milestone c8cf082..60e67b1, every criterion graded: AC1-AC4 PASS; findings 0/0/0; reviewer re-ran scenarios.test.ts + jobsProposalRoundHistory.test.ts + jobsProposalReplayM51zzp.test.ts 77/0, existing proposal/scenario/mislabel http tests 82/0, typecheck clean; full suite not re-run (evidence .harness/evidence/M51zzp/full-suite.md, 1497/0).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-22 (M51zzi implementation phase, try-6 continuation 2). Size/shape: 4 criteria (run it); shape OK (AC1-AC3 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzi try 6 and before M51zzi try 7 under M51zzi-AC3 (fix within the agreed requirements through a planned, checked and reviewed milestone) on the T24 diagnosis: M51zzp -> M51zzi try 7 -> M52.
