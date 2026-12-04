## M63zzzzzzzb — On server start, a job still Getting ready reruns its request rewrite when its feature is running and ends stopped when it is not

Status: DONE

### Outcome

FR263 (5) (AC262 restart part). Second part of the planning split of FR263 (see M63zzzzzzza). Today server start-up in server/src/jobs/jobs.ts (~1074-1100) turns a job caught mid-step into `interrupted`; a `getting_ready` job is instead handed back to the feature: if its feature is running, its rewrite restarts from the beginning for the same job (no owner action, same job id, one record) and it goes on as in M63zzzzzzza; if its feature is no longer running (paused, stopped, done or gone) it ends `stopped` with a reason naming that. FR263 is owned in state by M63zzzzzzza; this part traces it. Size/shape: 3 criteria; real entry point is a server start over saved jobs and features, read back through GET /v1/jobs/{id}; one signal (CONCURRENCY_LIFECYCLE, start-up ownership of a getting_ready job) with the seam already cut.

Owns: none (traces only). Traces to: FR263, AC262, FR105. Depends on: M63zzzzzzza.

### Architecture

C4, C16

### As-Built

.harness/as-built/M63zzzzzzzb.md — RECORDED: C4, C16 observed; 4 of 4 committed files attributed; 5 edges; no claim mismatches (C16 has no Components entry in architecture.md)

### Acceptance Criteria

- [x] **M63zzzzzzzb-AC1**: A server started over saved state holding a `getting_ready` job whose feature is running reruns that job's rewrite from the beginning with no owner action; after the rewrite reply the same job id carries the rewritten (or planned) request and moves on to its usual first step, with exactly one job record for that try, read back through GET /v1/jobs/{id}; the test fails at Baseline (red seen) (FR263 (5), AC262).
- [x] **M63zzzzzzzb-AC2**: A server started over saved state holding a `getting_ready` job whose feature is not running (paused, stopped, done, or no longer found) ends that job `stopped` with a reason naming the feature's state; it is not marked `interrupted` and never left `getting_ready` (FR263 (5), AC262).
- [x] **M63zzzzzzzb-AC3**: Tests are new files only; existing tests' assertions unchanged (the existing interrupted-at-start tests keep passing); server typecheck and the focused tests pass with counts recorded (AC262).

### Baseline

81731f2918c8203c7bc442e247fdba77aed19531 on m63zzzzzzzb-getting-ready-restart

### Evidence

- T1 — getting_ready hand-back at server start (packet .harness/tasks/M63zzzzzzzb-T1.md): Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS; commit b5732499. Hook in server/src/http/featureRoutes.ts (buildFeatureRoutes, once at build), new resumeGettingReadyJob in server/src/jobs/featureRewrite.ts reusing rewriteAndStart, gettingReadyStartupStoppedWords in server/src/jobs/featureJobs.ts; jobs.ts unchanged (recover() never touched getting_ready).
- M63zzzzzzzb-AC1: featureGettingReadyRestart.test.ts AC1 red at 81731f29 ("stayed getting_ready/null, wanted waiting_for_you", .harness/evidence/M63zzzzzzzb-T1-verifier-baseline-red.log), green after.
- M63zzzzzzzb-AC2: same file, it.each paused / stopped / done / gone, all four red at baseline, green after; stopped event detail "Stopped at server start because the feature was paused." / "was stopped." / "was done." / "could no longer be found."; no interrupted event.
- M63zzzzzzzb-AC3: only a new test file; no tracked test changed; packet run 6 files 30 pass 0 fail exit 0 (.harness/evidence/M63zzzzzzzb-T1-verifier.log); typecheck exit 0; planReplay + redReplay 16 pass 0 fail (.harness/evidence/M63zzzzzzzb-T1-orchestrator-check.log).

### Validation

- cd server && bun test ./src/http/featureGettingReadyRestart.test.ts ./src/http/featureGettingReady.test.ts ./src/http/featureGettingReadyStop.test.ts ./src/http/jobsRestart.test.ts ./src/jobs/gettingReadyState.test.ts ./src/jobs/jobQueueNeverStarted.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- cd server && bun run typecheck

### Review

- Cycle 1 (2026-12-02): PASS, tier Mid (sonnet, MID_TASK_IN_DIFF), diff 81731f29..3c410e43; AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran the focused groups (30/0, 16/0, other feature tests 53/0) and typecheck; red-at-baseline from recorded evidence.

### Review Cycles

0

### Follow-ups

- Planned 2026-12-02 (FR263 (5)), second part of the planning split recorded under M63zzzzzzza.
- Not covered by a test: the start-up path with feature rewrite off (job ended stopped "Stopped at server start because feature jobs cannot be made ready again here."), and a start-up rerun that throws (stuck + feature paused).
