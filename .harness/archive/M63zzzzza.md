## M63zzzzza — The first red-stage rules (red gate, TypeScript and Python gates, paths, crash, content, test shape) are rows in one red-stage rules table in one module, each with what it detects, its decision and its plain reason, with no change in behaviour

Status: DONE

### Outcome

First part of FR222 (AC221), split at planning on signals PRODUCTION_FILES_GT_8 (15 server/src/jobs/red*.ts modules, 2964 lines on 2026-11-12, plus the red-stage logic in server/src/jobs/jobs.ts, 6039 lines) and WORKER_TASKS_GT_6; the seam is by module, these seven here and the rest plus jobs.ts in M63zzzzzb. Built after FR221 (FR222). Agreement: owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (requirements commit 66310bf3, full interpretation agreed: "Yes"). One module (e.g. server/src/jobs/redRules.ts) holds one table: for each rule, what it detects, its decision (accept, reject, repair, warn) and its plain reason. The rules now in redGate.ts, redGateTypescript.ts, redGatePython.ts, redPaths.ts, redCrash.ts, redContent.ts and redTestShape.ts become rows of it. Pure refactor: every FR221 corpus case and every existing test gives the same result before and after, with no existing test assertion changed (import-path-only test edits allowed, each listed in Evidence). Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step.

Owns: none (traces only). Traces to: FR222, AC221, FR221, FR186. Depends on: M63zzzzz.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzza.md — RECORDED — components C16, C9 (uncommitted test file only); 63 of 71 files attributed; 1 claim mismatch: C9 (server/scripts/e2e-runner-package.test.ts, uncommitted) observed, not claimed

### Acceptance Criteria

- [x] **M63zzzzza-AC1**: One module holds one red-stage rules table, one row per rule with what it detects, its decision (accept, reject, repair, warn) and its plain reason; the rules from redGate.ts, redGateTypescript.ts, redGatePython.ts, redPaths.ts, redCrash.ts, redContent.ts and redTestShape.ts are rows of it and are decided through it (each old file removed or reduced to its row's detector, listed in Evidence).
- [x] **M63zzzzza-AC2**: The FR221 corpus test gives the same decision for every case before and after (before/after per-gate counts in Evidence), and the red replay and plan replay scores are unchanged.
- [x] **M63zzzzza-AC3**: The existing server tests that drive jobs through the red stage over the job HTTP routes, and the unit tests of the moved modules, pass with no assertion changed (git diff of existing test files from Baseline changes no expect line; import-path-only edits listed in Evidence); server typecheck passes; counts recorded.

### Baseline

c920baa6c9503f1e77968a9476821ebac7b96226 on m63zzzzza-red-rules-table

### Evidence

- T0 (Cheap, attempt 1, PASS): before results .harness/evidence/M63zzzzza-baseline.log: G1-G8 790 pass, 7 fail, 4332 expect; typecheck exit 0; G1 gate count lines identical to .harness/evidence/M63zzzzz-review2.log.
- T1 (Top, routed ARCHITECTURE, attempt 4, PASS; verifier PASS .harness/evidence/M63zzzzza-T1-verifier.log): server/src/jobs/redRules.ts RED_RULES, 15 rows (id | module | decision) for redContent, redCrash, redPaths, redTestShape rules; redContentCheck moved into it; redContent.ts deleted; redCrash.ts, redPaths.ts, redTestShape.ts reduced to detectors. Import-path-only edits to 25 existing tests (gateCorpus, redClimbingAlias, redClimbingAliasReplay, redClimbingPaths, redContent, redContentBareName, redCrash, redCrashNoImport, redEndings, redMissingImport, redOutOfTaskCertain, redOutsideRead, redPathsDetail, redReplay, redReplayCertain, redRootRender, redTaskFileImport, redTestShape, redTestShapeBareName, redTestShapeDotSlash, redTestShapeRootSlash, redUnrenderedProps, redUnrenderedPropsReplay, taskRedGreen, taskRedGreenClimbing .test.ts). After: G1-G8 790 pass, 7 fail (the known baseline ones), 4332 expect = baseline; G1 gate count lines and replay scores identical; G9 5 pass; typecheck 0.
- T2 (Mid, attempt 3, PASS; verifier PASS .harness/evidence/M63zzzzza-T2-verifier.log): 22 gate rows (gate-*) for redGate, redGateTypescript, redGatePython; existingScenarioDetail/keepsWorkingDetail moved into redRules.ts; the three gate files keep detection and take each failure's detail through reject(id); every GateFailureKind maps to a row; no existing test edited. After: G1 206/0/491 with gate lines and replay scores = baseline, G2 118/0, G3 109/0, G5 79/0, checkMenu proposal/page/interaction 54/0, G9 6 pass, typecheck 0. Verifier notes: two accept rows (gate-existing-not-judged, gate-fails-in-then-assertion) are documentation-only (no failure produced, never looked up); a few how-clauses (e.g. redGatePython.ts:247 "is undefined or pending") still built in the gate files and passed to the row's reason builder.
- Table now 37 rows across all seven modules (redRules.test.ts requires a row for each).

### Validation

- Reviewer to run from server/, each its own foreground call: G1-G7, G8a, G8b, G9 and TC as listed in .harness/tasks/_M63zzzzza-rules.txt; compare with .harness/evidence/M63zzzzza-baseline.log (before: G1-G8 790 pass, 7 fail, 4332 expect; the 7 fails are the pre-existing redTaskFileImport.test.ts ones). Test-assertion check: `git diff -U0 c920baa6 -- 'server/src/**/*.test.ts'` (only import lines in existing tests; redRules.test.ts new).

### Review

- Cycle 1: PASS — reviewer tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T1 Opus-routed), diff c920baa6..99e5eb70, whole milestone. AC1-AC3 PASS. Findings: 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL (recorded under Follow-ups). Evidence: .harness/evidence/M63zzzzza-review.log (G1-G8 790 pass, 7 known fail, 4332 expect = baseline; gate lines and replay scores unchanged; G9 6/0; typecheck 0).

### Review Cycles

0

### Follow-ups

- outsideEnoentOnly/outsideEnoentReason (FR189 (4)) have had no production caller since FR214; decide whether to retire them or give them a row.
- taskRedGreen.ts red reasons still inline and jobs.ts out-of-task event details (~4655-4659) still inline: M63zzzzzb planning should name taskRedGreen.ts as well as jobs.ts.
- Pre-existing at baseline c920baa6: 7 tests in server/src/jobs/redTaskFileImport.test.ts fail (redContentCheck now adds the bun:test import line those expectations lack). Not fixed here (pure refactor, no assertion change); needs an owner OK to update the expectations.
- FR222 split into M63zzzzza and M63zzzzzb (owns FR222) on signals PRODUCTION_FILES_GT_8 and WORKER_TASKS_GT_6. 3 criteria. Entry point: existing job HTTP route tests and the corpus test.
- Review OPTIONAL 1: row missing-import-no-owner is labelled module "redContent" (server/src/jobs/redRules.ts:291), a file this milestone deleted; redRules.test.ts:30 pins that name. Relabel to redRules or redMissingImport.
- Review OPTIONAL 2: accept/warn row decisions are never read (gate-existing-not-judged, gate-fails-in-then-assertion are documentation-only; Then-assertion accept is still a fall-through in redGatePython.ts:~300 and redGateTypescript.ts); how-phrases still built in gate files (redGatePython.ts:247, 286; redGateTypescript.ts:228, 266). Consider a typed accessor for accept/warn rows and moving those phrases into row builders in M63zzzzzb.
