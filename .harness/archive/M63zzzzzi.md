## M63zzzzzi — The driver counts loop fixes built since the last re-check and, after the 5th, runs fresh each test feature that has passed before, before going on; a failure there is an ordinary loop failure and the round log records the re-check

Status: DONE

### Outcome

First part of FR226 (AC225), split at planning on signal IMPLEMENTATION_PLUS_LIVE_PROOF: the driver change here (tests only), the one live run of e2e-front-end-screen in M63zzzzzk. Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Owner chose "Live re-run every 5 fixes"; amends FR137 and FR138. The driver (server/scripts/e2e-driver.ts, e2e-driver-core.ts) counts loop fixes built since the last re-check; at 5 it runs, for real and fresh, each feature that has passed at least once (a helped run, FR225, is not a pass), before going on; the count then restarts. A failure there is an ordinary loop failure (diagnose, fix). The round log records each re-check run. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: none (traces only). Traces to: FR226, AC225, FR137, FR138, FR225. Depends on: M63zzzzzh.

### Architecture

C9

### As-Built

.harness/as-built/M63zzzzzi.md — RECORDED: C9 observed, 1 edge; 2 claim mismatches (C9 Location ops/ vs server/scripts/; pre-existing uncommitted files outside the milestone)

### Acceptance Criteria

- [x] **M63zzzzzi-AC1**: Driver tests show, after the 5th built fix since the last re-check, a fresh run of each feature that has passed at least once (helped runs not counted) before the loop goes on, the count restarting after it, and no re-check after fewer than 5.
- [x] **M63zzzzzi-AC2**: Driver tests show a failing re-check run treated as an ordinary loop failure (diagnose, fix).
- [x] **M63zzzzzi-AC3**: Round log tests show each re-check run and its result recorded; the FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; the focused driver tests pass with counts recorded.

### Baseline

c8a931d9e809646d2150fbe0f09c6fe3984c2b42 on m63zzzzzi-recheck-passed-features

### Evidence

- T1 (Cheap haiku, attempt 1, PASS; BOUNDED_LOW_RISK): round log RunEntry.recheck writes `- Re-check: yes (...)` as the entry's last line; exported passedFeatures(path) lists fresh unhelped passes. Verifier: round-log-recheck + round-log + standing-ok + run-table 36 pass 0 fail, typecheck 0 - .harness/evidence/M63zzzzzi-T1-verifier.log
- T2 (Mid sonnet, attempt 3, PASS; ORDINARY_IMPLEMENTATION): e2e-driver-core.ts runLoop counts built fixes (main path and start-at-build), at recheckEvery (5) resets to 0 and queues each fresh-passed feature (passedBefore from the round log plus fresh unhelped passes in the loop) as fresh re-check runs with recheck: true before going on; failing or helped re-check takes the ordinary failure path; e2e-driver.ts wires passedFeatures, recheck.json (readRecheckCount/writeRecheckCount) and the Re-check round-log line. New tests server/scripts/e2e-driver-recheck.test.ts 8 pass (AC1: lines 68, 86, 112, 140, 151; AC2: line 125; AC3: lines 164, 176) - .harness/evidence/M63zzzzzi-T2-verifier.log

### Validation

- `cd server && bun test scripts/e2e-driver-recheck.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-helped.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-driver-max-rounds.test.ts` exit 0, 88 pass 0 fail
- `cd server && bun test scripts/e2e-driver.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-round-log-recheck.test.ts scripts/e2e-round-log.test.ts scripts/e2e-run-table.test.ts` exit 0, 118 pass 0 fail
- `cd server && bun test src/jobs/gateCorpus.test.ts` (FR221 gate corpus) exit 0, 161 pass 0 fail
- `cd server && bun run typecheck` exit 0
- Artifact: .harness/evidence/M63zzzzzi-T2-verifier.log
- Task routing: T1 Cheap (haiku) attempt 1 PASS; T2 Mid (sonnet) attempt 3 PASS

### Review

- Cycle 1 (full milestone, diff c8a931d9..778d7398): PASS, tier Mid, reviewer sonnet (MID_ROUTED_IMPLEMENTATION). AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Log .harness/evidence/M63zzzzzi-review.log

### Review Cycles

0

### Follow-ups

- FR226 split into M63zzzzzi (driver) and M63zzzzzk (live run; owns FR226) on signal IMPLEMENTATION_PLUS_LIVE_PROOF. 3 criteria.
- Design decisions (orchestrator, within FR226 wording): re-check runs leave the pass streak and the current feature unchanged; a failing re-check drops the rest of the queue and the loop re-runs that feature after its fix; when a re-check is due and the resume decision chose resume, the resume is dropped and the test server restarted so the re-check is fresh; the count persists across driver restarts in <stateDir>/recheck.json; passes resumed from a checkpoint are not counted as passed.
- Verifier-noted weak test spots in server/scripts/e2e-driver-recheck.test.ts (not failures): (b) the in-loop fresh-pass case asserts a prefix of [A, C] rather than exactly [A, C] (the passedBefore [A, C] case is exact); (d) 'rest of the queue dropped' checks only the call after the re-run; (f) uses makeRoundLogSink directly rather than runLoop through the real sink; no test that a checkpoint-resumed pass is excluded from the passed set.
- No existing test assertion changed in this milestone (no 2026-11-08 standing-rule updates used).
