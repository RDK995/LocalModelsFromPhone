## M63zzzzz — The gate corpus also holds every feature plan, checks, checks fix-up, scenario proposal, scenario review verdict handling and plan or split acceptance decision from the saved runs, with every known slip FR221 names, so one replay covers every gate

Status: DONE

### Outcome

FR221 (AC220), second part (first part M63zzzzy). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). Adds to the M63zzzzy corpus the decisions of the remaining gates in the saved runs: the feature plan and its checks and checks fix-up, scenario proposals and the handling of scenario review verdicts, and plan and split acceptance, each with the gate input as saved and its right answer labelled from the run's diagnosis; FR179 plan-replay cases brought in or referenced, never relabelled differently. Unsure cases are left out and listed with reasons, never guessed. Writes next to the corpus how a later loop fix adds its run's decisions (its diagnosis labels them). From here on FR179's "block if it gets worse" rule applies to every milestone: a milestone whose corpus test fails is not DONE, so every later milestone's criteria require the corpus to pass. No change in server behaviour. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: FR221. Traces to: FR221, AC220, FR179, FR186, FR137. Depends on: M63zzzzy.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzz.md` — RECORDED — components C16, NEW-gate-corpus, C9; 122 of 130 files attributed; 2 claim mismatches: NEW-gate-corpus observed but not claimed; C9 observed (via untracked server/scripts/e2e-runner-package.test.ts) but not claimed

### Acceptance Criteria

- [x] **M63zzzzz-AC1**: The corpus gains one case for each feature plan, checks and checks fix-up, scenario proposal, scenario review verdict handling, and plan and split acceptance decision in the saved runs under .harness/evidence/e2e/, gate input as saved and right answer labelled from the run's diagnosis; FR179 plan-replay cases brought in or referenced, none relabelled differently; case counts per gate listed in Evidence.
- [x] **M63zzzzz-AC2**: The corpus includes cases for the labelled reviewer scenario names (smr8pj, kx2of4) and the server-installed package blamed on the worker (c0sinu); a test asserts the corpus has at least one case for every known slip FR221 lists (Run 37, c5c5u1, r61via, c0sinu, i35hy6, dv17lz, vs5mqp, smr8pj, kx2of4).
- [x] **M63zzzzz-AC3**: The corpus test prints counts for every gate (feature plan, checks, checks fix-up, scenario proposal, review verdict handling, red stage, plan and split acceptance, already-done), passes on the current code, and fails naming the case when any one case is altered to the wrong answer (one altered case per gate shown in Evidence, not committed).
- [x] **M63zzzzz-AC4**: Every left-out case is listed with run, decision and reason in the file next to the corpus; a short note next to the corpus says how a later loop fix adds its run's decisions; existing test assertions unchanged; server typecheck and the focused tests pass with counts recorded.

### Baseline

95ba99d2df0998c44ea2179ca0d0a11415b0bc31 on m63zzzzz-gate-corpus-all-gates

### Evidence

- T1 plan and split acceptance family: Mid (sonnet) attempt 3 PASS, verifier PASS (.harness/evidence/M63zzzzz-T1-verifier.log). gateCorpus.test.ts 136 pass 0 fail; plan-accept 62 cases (plan 34, split 28), 42 right, 0 wrong, 20 context incomplete, 118 excluded; red 67 and already-done 3 unchanged.
- T2 feature plan, checks, checks fix-up families: Mid (sonnet) attempt 3 PASS, verifier PASS (.harness/evidence/M63zzzzz-T2-verifier.log). gateCorpus.test.ts 145 pass 0 fail; feature-plan 5 cases 5 right 73 excluded; checks 2/2 100 excluded; checks-fixup 2/2 10 excluded; other families unchanged.
- T3 scenario proposal + review verdict families: Mid (sonnet) attempt 3 PASS, verifier PASS (.harness/evidence/M63zzzzz-T3-verifier.log), commit e1e2ba2b. gateCorpus.test.ts 159 pass 0 fail; scenario-proposal 11 cases 11 right 398 excluded; review-verdict 3 cases 3 right 338 excluded; smr8pj/kx2of4 slip cases present; jobs.ts only `export` on parseVerdict/checkVerdict; 8 existing scenario/review test files 136 pass 0 fail.
- T4 c0sinu slip, slip coverage, eight gate counts, collector isolation: Mid (sonnet) attempt 3 FAIL (verifier: existing expect line text at gateCorpus.test.ts:249 changed) -> Top (opus) attempt 4 PASS, verifier PASS (.harness/evidence/M63zzzzz-T4-verifier-a4.log), commit 1dd7dbe5. No existing expect line changed (git diff HEAD -U0 '*.test.ts' | grep '^-.*expect' empty). Each collector alone leaves the corpus byte-identical.
- T5 AC3 fail demonstrations (not committed): Cheap (haiku) attempt 1 PASS; .harness/evidence/M63zzzzz-T5-fail-demo.log: one altered case per gate (feature-plan 66jqk4__plan, checks smr8pj__c2, checks-fixup g48dmq__f2, scenario-proposal smr8pj__9d19c0af-p2, review-verdict kx2of4__1943081d-r1, red faso38__3fd82fa7__t0-a4, plan-accept h0kv01__e2738316__plan-2, already-done 7ffwv2-job1) each exit 1 naming the case; slip r61via removed -> "slip r61via ...: 0 case(s)" fail; all restored sha256-identical.
- Case counts per gate (AC1/AC3): feature-plan 5 (73 excluded), checks 2 (100), checks-fixup 2 (10), scenario-proposal 11 (398), review-verdict 3 (338), red 68 (169; 1 known-wrong c5c5u1, 2 context incomplete), plan-accept 62 (131 after fix cycle 1, was 118; 20 context incomplete), already-done 3 (22).
- Fix cycle 1 F1 (AC1/AC4): collect-plan.ts now walks every saved run's jobs/*.json plan/split calls. `bun fixtures/gate-corpus/collect-plan.ts` -> "reconciliation: 193 saved plan/split calls = 62 cases + 118 excluded fixture lines + 13 new excluded lines (180 calls matched to the 180 FR179 fixtures)"; plan-accept 62 cases, 131 excluded (9 'same decision as 9hursh__f88d18c6__plan-1/split-1/split-2 (the job file was carried into this resumed run)' in 6dqbvh/62e7n2/yuiirl; 4 'unlabelled: the run has no diagnosis.md' splits in 6dqbvh/62e7n2, none of the three runs has diagnosis.md). gateCorpus 161/0, planReplay 5/0, redReplay 11/0, typecheck 0; all five collectors twice: corpus tree hash-identical (`.harness/evidence/M63zzzzz-F1-verifier.log`).
- Slips (AC2): Run 37 red-...c0sinu__93fdfa37__t0-a2; c5c5u1 red-slip-c5c5u1-preload-crash (known-wrong); r61via red-slip-r61via-matcher-preload; c0sinu red-slip-c0sinu-server-install-blamed; i35hy6 red-slip-i35hy6-climbing-path; dv17lz red-slip-dv17lz-climbing-path-variable; vs5mqp red-slip-vs5mqp-relative-outside-read; smr8pj review-verdict-...smr8pj__9d19c0af-r1; kx2of4 review-verdict-...kx2of4__1943081d-r1/-r2.

### Validation

- `cd server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck` -> exit 0: 161 pass 0 fail; 16 pass 0 fail; tsc 0 (.harness/evidence/M63zzzzz-T4-verifier-a4.log).
- jobs.ts export change: `cd server && bun test src/http/jobsScenarioReview.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/scenarioReviewProvableRule.test.ts src/jobs/reviewScenarioNames.test.ts src/jobs/scenarios.test.ts src/http/jobsReviewModel.test.ts src/http/jobsReviewReplay03.test.ts src/jobs/failingScenarios.test.ts` -> 136 pass 0 fail (.harness/evidence/M63zzzzz-T3-verifier.log).

### Review

- Cycle 1: report `.harness/reviews/M63zzzzz-cycle1.md` (CHANGES REQUIRED, scope SUBSTANTIVE: 1 IMPORTANT, 1 OPTIONAL). Pre-correction: a751bb917e3d64c2f1df7270c9d8296056bc690e
  - Fix cycle 1 complete. Correction F1 (finding 1, IMPORTANT) Mid sonnet attempt 3 PASS, routed Mid ORDINARY_IMPLEMENTATION (a8f1f5f1, `.harness/tasks/M63zzzzz-F1.md`, worker `.harness/evidence/M63zzzzz-F1-worker.log`, verifier `.harness/evidence/M63zzzzz-F1-verifier.log`). Verifier re-ran everything at exit 0 and returned a narrow FAIL only because the collector's exit-1-on-unaccounted path was not exercised (forcing it would alter the tree); accepted by the orchestrator on reading server/fixtures/gate-corpus/collect-plan.ts:76-130: each saved call is matched to its own fixture, written as an excluded line, or throws (run has diagnosis.md but no fixture); exit 1 also if any fixture matches no saved call. Finding 2 (OPTIONAL) not changed; stays a Follow-up.
  - Correction files (`git diff --name-only a751bb91 HEAD`): .harness/evidence/M63zzzzz-F1-verifier.log, .harness/evidence/M63zzzzz-F1-worker.log, .harness/evidence/M63zzzzz-review.log, .harness/milestones.md, .harness/reviews/M63zzzzz-cycle1.md, .harness/state.json, .harness/tasks/M63zzzzz-F1.md, server/fixtures/gate-corpus/README.md, server/fixtures/gate-corpus/collect-plan.ts, server/fixtures/gate-corpus/excluded.md.
  - UNNAMED FILE CHANGED: server/fixtures/gate-corpus/README.md (two sentences documenting that collect-plan.ts walks the saved runs and exits 1 on an unaccounted call). No finding named README.md; it is documentation only, but strictly it widens the scope beyond the files the finding named. No server source or test file changed.
- Cycle 2: PASS, tier Mid (sonnet), reason MID_ROUTED_CORRECTION; scope widened to whole milestone (95ba99d2..ff6cddc4) because README.md changed though no finding named it. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL (cycle-1 OPTIONAL c0sinu stays a Follow-up). Reviewer re-ran collect-plan.ts (no tracked file changed), gateCorpus 161/0, planReplay+redReplay 16/0, typecheck 0 (`.harness/evidence/M63zzzzz-review2.log`). Cycle-1 reviewer tier confirmed Top (opus).

### Review Cycles

1

### Follow-ups

- Not replayed: review handling browser set-aside and untestable removal (inline in jobs.ts); jobs.ts manifestFiles building for the c0sinu slip (not exported). Most proposal/verdict decisions unlabelled (only smr8pj/kx2of4 diagnoses settle them).
- .harness/milestones.md is ~4700 lines, far past the 400-line archiving threshold; a bulk archive of settled milestones is due.

- Second part of the FR221 split (see M63zzzzy). 4 criteria. Entry point: the corpus test command.

