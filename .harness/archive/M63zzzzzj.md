## M63zzzzzj — A written report under .harness/evidence/ shows where feature planning time goes, per model call and retry, and sets the two review models' verdicts side by side on the recent word-count scenario reviews

Status: DONE

### Outcome

FR227 (AC226). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Report only; no code or model change; the owner decides any model switch or fix afterwards and nothing switches automatically. (1) From the saved runs' requests and job/feature model calls, the time from the feature's answers to plan approval (20-70 min on e2e-word-count; run 2026-11-12T08-02-22-353Z-vs5mqp: /enough 08:05:18Z to plan approve 09:11:41Z, 66 of 93 min) is broken down per model call and retry. (2) The scenario reviews of the recent e2e-word-count runs (including smr8pj and kx2of4) are replayed through gemma4:31b (review model since 2026-11-11) and qwen3.8:27b on the test server and their verdicts compared. Any replay helper lives under .harness/evidence/ with the report. The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. Placed after FR225 (FR227 may go anywhere) so the live re-run M63zzzzzk is the last step before the loop restarts.

Owns: FR227. Traces to: FR227, AC226. Depends on: M63zzzzzi.

### Architecture

C9, C16

### As-Built

.harness/as-built/M63zzzzzj.md — RECORDED: C9, C16 observed, 0 edges; 2 claim mismatches (C9 Location ops/ vs nothing under ops/ changed; C16 claimed but no committed C16 product code, C16 absent from architecture ## Components)

### Acceptance Criteria

- [x] **M63zzzzzj-AC1**: A report under .harness/evidence/ breaks down, per model call and retry, the time from the feature's answers to plan approval for at least run 2026-11-12T08-02-22-353Z-vs5mqp, from its saved requests and model calls.
- [x] **M63zzzzzj-AC2**: The report sets side by side the verdicts of gemma4:31b and qwen3.8:27b, replayed on the test server, on the recent e2e-word-count scenario reviews including smr8pj and kx2of4, with the raw replies saved next to it.
- [x] **M63zzzzzj-AC3**: No product code, prompt or model setting changes (git diff from Baseline names only .harness/ paths); the report names the decisions left to the owner and switches nothing.

### Baseline

8add64d0c1c7e644cb155c6987bc5905957afd31 on m63zzzzzj-planning-time-review-models (tree had pre-existing uncommitted .harness/evidence driver logs and untracked older evidence; not this milestone's work, left uncommitted)

### Evidence

- T1 Cheap (haiku), attempt 1, PASS — M63zzzzzh archived (12648fc2); .harness/evidence/M63zzzzzj-T1-verifier.log
- T2 Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS — planning-time.md + read-only helper (8f853231); verifier recomputed vs5mqp from raw: /enough 08:05:18.289Z to plan/approve 09:11:41.464Z = 3983.2 s, 7 calls (feature_plan 103.1 s, 6 feature_checks 3878.1 s, 5 refused and re-asked = 3383.3 s); .harness/evidence/M63zzzzzj-T2-verifier.log
- T3 Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3: CONTINUE (1/26 saved, shell backgrounded the batch) → continuation 1 PASS (f718642f); 13 scenario reviews x 2 models, 26 raw replies in .harness/evidence/M63zzzzzj/replies/; agree 9, disagree 4 (all qwen pass vs gemma fail); .harness/evidence/M63zzzzzj-T3-verifier.log
- T4 Cheap (haiku), attempt 1, PASS — report.md index with owner decisions; wording fixes (6d0d8b0c); .harness/evidence/M63zzzzzj-T4-verifier.log
- AC1: .harness/evidence/M63zzzzzj/planning-time.md
- AC2: .harness/evidence/M63zzzzzj/review-models.md, replies/
- AC3: .harness/evidence/M63zzzzzj/report.md; `git diff --name-only 8add64d0 HEAD -- . ':!.harness'` empty

### Validation

- `python3 -I .harness/evidence/M63zzzzzj/planning-time.py .harness/evidence/e2e` — exit 0 (regenerates Part 1 tables)
- `git diff --name-only 8add64d0 HEAD -- . ':!.harness'` — empty
- No server test suite applies (report only, no code under server/ changed).

### Review

- Cycle 1: PASS — tier Mid, model sonnet (reason MID_ROUTED_IMPLEMENTATION; highest task tier Mid, T2/T3); full milestone, diff 8add64d0..718759b7; AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (recorded under Follow-ups); no report file (PASS)

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12. 3 criteria; signals: none counted (report only; the live replay on the test server is the entry point, no implementation), so not split.
- 2026-11-14: replay used qwen3.8:27b-q8_0 (e2e coder tag); plain qwen3.8:27b also installed, not used — owner decision in report.md. GET 127.0.0.1:7789/v1/jobs returned 401, so whether the owner's server was busy during replays is unknown. Pre-existing untracked files outside .harness/ (reports/, research_notes/, server/fixtures/plan-replies, server/fixtures/red-tests, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts; Nov 10-12) are not this milestone's, left uncommitted.
- Review OPTIONAL (cycle 1): replay-reviews.ts report template line 116 says 'the server sends -1' for keep_alive, but the saved requests carry no keep_alive (as review-models.md/report.md say); re-running --report would restore the stale sentence. Align the template with the saved evidence.
