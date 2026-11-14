## M63zzzzzh — A helped e2e run is recorded as FAIL (helped N) in the round log and run table and never counts toward the loop's end condition, and its diagnosis covers every trap in the run with its proposed fixes planned as one round

Status: DONE

### Outcome

FR225 (AC224), second part (first part M63zzzzzg). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). A run with any helped answer is "FAIL (helped N)" in the round log (server/scripts/e2e-round-log.ts) and run table (server/scripts/e2e-run-table.ts), and the driver never counts it toward FR138's end condition. The diagnosis step covers every trap in the run (each helped question is a trap to diagnose) and its proposed fixes are planned as one round. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: FR225. Traces to: FR225, AC224, FR137, FR138. Depends on: M63zzzzzg.

### Architecture

C9

### As-Built

- `.harness/as-built/M63zzzzzh.md` — RECORDED — component C9; 9 of 47 files attributed; 2 edges; 1 claim mismatch (C9 Location ops/ but files under server/scripts/, as in M63zzzzzg)

### Acceptance Criteria

- [x] **M63zzzzzh-AC1**: Round log and run table tests record a helped run as "FAIL (helped N)".
- [x] **M63zzzzzh-AC2**: Driver tests show a helped run with every job approved not counted as a pass toward FR138's end condition.
- [x] **M63zzzzzh-AC3**: Driver tests show the diagnosis step for a helped run given every trap in the run (each helped answer's question included) and its proposed fixes planned as one round.
- [x] **M63zzzzzh-AC4**: The FR221 gate corpus test (command recorded in M63zzzzy's Validation) passes; existing test assertions unchanged; the focused driver tests pass with counts recorded.

### Baseline

71c6ff4e65c390154f79332b39021fac68b74723 on m63zzzzzh-helped-run-fail

### Evidence

- T1 — round log + run table FAIL (helped N)   Mid, attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Verifier: `cd server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts scripts/e2e-run-table.test.ts` exit 0, 30 pass 0 fail 147 expect; `bun run typecheck` exit 0 (`.harness/evidence/M63zzzzzh-T1-verifier.log`). AC1 tests: e2e-round-log.test.ts "M63zzzzzh-AC1: ..." (2), e2e-run-table.test.ts "M63zzzzzh-AC1: ..." (1).
- T2 — driver helped run handling   Mid, attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Verifier: `cd server && bun test scripts/e2e-driver-helped.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-round-log.test.ts scripts/e2e-run-table.test.ts` exit 0, 249 pass 0 fail 1158 expect; `bun test src/jobs/gateCorpus.test.ts` exit 0, 161/0/354; typecheck exit 0; server/src diff empty; existing test files unchanged (`.harness/evidence/M63zzzzzh-T2-verifier.log`). Commits: T1 a5bc8869, T2 1e1c80b0.
- AC1: e2e-round-log.test.ts and e2e-run-table.test.ts "M63zzzzzh-AC1" tests. AC2: e2e-driver-helped.test.ts "core: a helped run is never a pass" + "driver run step: helped report". AC3: e2e-driver-helped.test.ts "gives diagnose and plan-fix the helped count and plans exactly once for the run" + "prompts for a helped run". AC4: gate corpus 161/0, no existing test file changed, focused counts above.

### Validation

- `cd server && bun test scripts/e2e-driver-helped.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-round-log.test.ts scripts/e2e-run-table.test.ts`
- `cd server && bun test scripts/e2e-round-log-standing-ok.test.ts src/jobs/gateCorpus.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet, reason MID_ROUTED_IMPLEMENTATION, diff 71c6ff4e..a15788d4, full scope; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. No report (PASS writes none).

### Review Cycles

0

### Follow-ups

- Second part of the FR225 split (see M63zzzzzg). 4 criteria.
- e2e-driver.test.ts "a session past its (short) time limit is killed and not finished" (300ms limit) failed once for the T2 worker in a 6-file group, passed on re-run and in the verifier run; file untouched here; likely a pre-existing timing flake.

