## M51zzx — The six-job driver sends a flagged proposal back once per job with the reviewer's reasons, as a careful owner would

Status: DONE

### Outcome

AC82 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit section B). The six-job driver (server/scripts/m51-live-jobs.ts) approved every proposal, including ones FR78(A)'s review had flagged with a `review_objection`, which a careful owner would have sent back. Now, when the proposal shown for approval carries `review_objection`, the driver rejects it once per job with the objection's reasons as the note (one of FR66's owner rejections) and approves the next proposal as usual. Proved with a fake server in the driver's tests. Test tooling only; no server code change. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. Signals: none named (one script and its test file, 1-2 worker tasks, one outcome).

Owns: none. Traces to: AC82, FR66, FR78.

### Architecture

C16 (jobs and projects, D-M36-1); live-run tooling server/scripts

### As-Built

.harness/as-built/M51zzx.md — RECORDED: 2/5 files attributed; C9 (live-run driver, C4 context); 2 edges; claim mismatches 1 (claimed C16 has no files in the diff; C9 observed, claim named only the location)

### Acceptance Criteria

- [x] **M51zzx-AC1**: Through the driver run against a fake server in the driver's tests (server/scripts/m51-live-jobs.test.ts): when the proposal shown for approval carries FR78(A)'s `review_objection`, the driver rejects it with the objection's reasons as the note (counting as one of FR66's owner rejections) and approves the next proposal for that job as usual.
- [x] **M51zzx-AC2**: The rejection happens at most once per job: a second flagged proposal for the same job is approved; a proposal with no `review_objection` is approved as before; the driver's existing tests pass.

### Baseline

fd6dd284f1185c2cd0905a6f742dffd551836f8c on m51zzx-driver-sends-back-flagged

### Evidence

- M51zzx-AC1: server/scripts/m51-live-jobs.test.ts 'M51zzx-AC1: rejects it once with each reason and its scenario name as the note, then approves the next proposal' (Bun.serve fake server: 1 reject, note contains scenario name and reason, 1 approve, final_state ready_for_sign_off, log 'sent back the flagged proposal'). Verifier: 22 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zzx-T1-verifier.log). Commit 1a9f7a4.
- M51zzx-AC2: m51-live-jobs.test.ts 'M51zzx-AC2: a second flagged proposal for the same job is approved (one rejection per job)' and 'M51zzx-AC2: a proposal with no review_objection is approved with no reject call'; existing driver tests unchanged (test-file diff additions only) and passing, 22/0 (.harness/evidence/M51zzx-T1-verifier.log). Commit 1a9f7a4.
- Tasks: T1 — driver sends back flagged proposal   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS; commit 1a9f7a4

### Validation

- Focused: bun test (from server/) over server/scripts/m51-live-jobs.test.ts, plus bun run typecheck.
- Run by verifier at T1: 22 pass 0 fail, tsc --noEmit exit 0 (.harness/evidence/M51zzx-T1-verifier.log).

### Review

- Cycle 1: PASS (Mid tier, sonnet reviewer; diff fd6dd28..d4a0e14; per-criterion AC1-AC2 PASS; findings 0/0/0; validation re-run: scripts/m51-live-jobs.test.ts 22/0, typecheck 0).

### Review Cycles

0

### Follow-ups

- No dedicated test pins that the placeholder rejection still takes precedence over a review_objection on the same proposal (code order is placeholder check first, unchanged); optional.
- Planning note: Planned 2026-10-24 (M51zzi implementation phase, after requirements commit 8b92db0). Size/shape: 2 criteria (run it); shape OK (the driver script run against a fake server). Operational signals: none.
- Ordering: inserted after M51zzs and before M52 by the owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md: M51zzt (AC79 known traps, FR88) -> M51zzu (AC80 a+c) -> M51zzv (AC80 b+d) -> M51zzw (AC81 fuller failure output) -> M51zzx (AC82 driver sends back flagged proposals) -> M51zzy (AC83 record + AC84 end-of-batch full suite) -> M51zzz (AC85 six-job run, 4 of 5, its own owner OK) -> M52. M51zzi (AC72) is DEFERRED: AC85 replaces AC72 as the M52 gate; tries 1-8 stay recorded as run.
