## M63zzr — A feature's own planned checks are picked from the same menu, the real and test servers run with the menu switched on, and the stubbed dry run still gives one pass and the planted fail

Status: DONE

### Outcome

FR164 (AC162). Same owner decision as M63zzq. App code, server jobs module C16, plus the dry-run stub. With the menu on, the feature plan call's checks (FR103; featurePlan.ts `proposalSchema(library, 2 * jobsAsked)` ~line 52 and its instructions ~lines 269/278/328 that allow new_step), the feature checks call (FR112) and its fix-up/rewrite calls, the re-plan call (FR106), and the put-in checks (FR125/FR157 `putInFeatureChecks`) use the menu as FR163 (2)-(3); a saved off-menu feature check is dropped from a menu job with `feature_check_not_on_menu`. `main()` (server/src/index.ts ~line 141 jobs options, beside `featureChecks: true`) sets `checkMenu: true`; the test server runs the same entry point (server/scripts/test-server.ts). The dry run's stub (server/scripts/e2e-stub-model.ts, whose checks use `new_step` and whose step-definition replies become unused) answers with menu picks so `bun run scripts/e2e-dry-run.ts` still gives pass then the planted fail ("The model gave no usable scenario proposal in 3 attempts."). Signals: none (one subsystem plus the stub; about 5 production files: featurePlan.ts, the feature checks call module, jobs.ts put-in, index.ts, e2e-stub-model.ts; 3-4 worker tasks; one outcome).

Owns: FR164. Traces to: FR164, AC162, FR163, FR103, FR106, FR107, FR112, FR125, FR134, FR137, FR157, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzr.md — RECORDED; 11 of 19 files attributed, C16, C4, C9 observed (C7 context), 3 edges; 2 claim mismatches: C4 and C9 observed but not claimed

### Acceptance Criteria

- [x] **M63zzr-AC1**: Through the feature API with a scripted model and `checkMenu` on, the plan's checks and the feature checks call allow only menu picks (the schemas have no new_step branch; an off-menu reply is refused with the reason and asked again within today's tries), the feature checks put into a menu job hold only menu or project library steps, and a saved feature check holding an off-menu step is dropped with a `feature_check_not_on_menu` event (AC162 (a), FR164 (1)).
- [x] **M63zzr-AC2**: `main()` passes `checkMenu: true` in the jobs options (shown by a test that reads the options main() builds, or through the test server's job API refusing a new_step reply); the dry run `cd server && bun run scripts/e2e-dry-run.ts --out <tmp>` exits 0 with one PASS then the planted FAIL, and its first run's job made no step_definitions call (AC162 (b), (c), FR164 (2), (3)).
- [x] **M63zzr-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line (scripts/e2e-dry-run.test.ts and scripts/e2e-dry-run-clean-rerun.test.ts unchanged and passing); server typecheck and the focused tests (featurePlan.test.ts, featureJobChecks.test.ts, featureChecksPutIn.test.ts, featurePlanChecks.test.ts, featureReplanChecks.test.ts, the new tests, the dry-run tests, in foreground groups of about 8 files) pass with counts recorded (AC162 (d), FR164 (4)).

### Baseline

4274413e22d083a701a22cb728789cf26a92d27c on m63zzr-feature-checks-menu

### Evidence

Tasks (phase 1, 2026-11-08; the orchestrator was cut off after T3 and recorded nothing past Baseline; re-entry recorded these from the packets, commits and verifier logs):
- T1 — feature checks call, re-plan checks and fix-up calls pick from the menu (featureChecksMenuSchema, featureMenuOf, menu instruction variants, checkMenuProposal in validateFeatureChecks/keepValidChecks), plus archive of M63zzp (M63zzr-AC1): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS. Verifier: 8 files 60 pass 0 fail 476 expects, `bun run typecheck` exit 0 (`.harness/evidence/M63zzr-T1-verifier.log`). Commit 71e090d1.
- T2 — a menu job drops saved off-menu feature checks with one `feature_check_not_on_menu` event each (M63zzr-AC1): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS. Verifier: 6 files 36 pass 0 fail 243 expects, tsc exit 0 (`.harness/evidence/M63zzr-T2-verifier.log`). Commit 8e7c5e81.
- T2b — a menu job's proposal request no longer carries the feature check steps block (M63zzr-AC1): Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS. Verifier: 4 files 16 pass 0 fail 130 expects, tsc exit 0 (`.harness/evidence/M63zzr-T2b-verifier.log`). Commit 16d8c970.
- T3 — `mainJobsOptions` in server/src/index.ts sets `checkMenu: true`; the dry-run stub answers with menu picks (M63zzr-AC2): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS. Verifier: 4 files 19 pass 0 fail 533 expects, tsc exit 0, dry run exit 0 PASS then planted FAIL, 0 step_definitions calls (`.harness/evidence/M63zzr-T3-verifier.log`). Commit 9872f3f3.

Tasks (phase 1 continuation, 2026-11-08):
- V — milestone-level re-verification at HEAD 9872f3f3: verifier (Cheap, BOUNDED_LOW_RISK), PASS. Group A 50 pass 0 fail, group B 37 pass 0 fail, typecheck exit 0, dry run exit 0 with PASS e2e-front-end-screen then planted FAIL e2e-word-count ("The model gave no usable scenario proposal in 3 attempts."), PASS run `.harness/evidence/e2e/dry-run/2026-11-08T13-36-52-414Z-rtqyo0` has 0 `step_definitions` in jobs/*.json and requests.jsonl; `git diff --name-status 4274413e HEAD -- '*.test.ts'` only A lines (`.harness/evidence/M63zzr-V-verifier.log`).

Per criterion:
- M63zzr-AC1: server/src/http/featureChecksMenu.test.ts (schema has no new_step; new_step, off-menu phrase and bad blank refused with the reason and asked again; checkMenu off unchanged), server/src/jobs/featurePlanMenu.test.ts (re-plan and fix-up calls send the menu schema and re-ask), server/src/http/featureChecksPutInMenu.test.ts (saved new_step / off-menu checks dropped with `feature_check_not_on_menu`, kept menu check put in), server/src/http/featureJobCheckStepsMenu.test.ts.
- M63zzr-AC2: server/src/indexJobsOptions.test.ts (`mainJobsOptions({}).checkMenu` is true beside `featureChecks`); dry run as task V.
- M63zzr-AC3: test-file diff only additions (5 new files); dry-run tests unchanged and passing in group B; counts below.

### Validation

- `cd server && bun test --timeout 600000 src/http/featurePlan.test.ts src/jobs/featurePlan.test.ts src/jobs/featureJobChecks.test.ts src/http/featureChecksPutIn.test.ts src/http/featurePlanChecks.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksMenu.test.ts src/http/featureChecksPutInMenu.test.ts` -> exit 0, 50 pass 0 fail, 378 expects (`.harness/evidence/M63zzr-V-verifier.log`).
- `cd server && bun test --timeout 600000 src/http/featureJobCheckStepsMenu.test.ts src/jobs/featurePlanMenu.test.ts src/indexJobsOptions.test.ts src/index.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-dry-run-clean-rerun.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts` -> exit 0, 37 pass 0 fail, 727 expects (same log).
- `cd server && bun run typecheck` -> exit 0 (same log).
- `cd server && bun run scripts/e2e-dry-run.ts` -> exit 0, one PASS then the planted FAIL (same log).
- `git diff --name-status 4274413e HEAD -- '*.test.ts'` -> only A lines (same log).

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF (T1, T2, T3 Mid), diff 4274413e..a02c9f28, full milestone scope; AC1-AC3 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; group A 50 pass 0 fail, group B 37 pass 0 fail, typecheck clean; reviewer did not rerun the dry run itself (dry-run tests passed; PASS/planted FAIL/0 step_definitions from the verifier log); no report written (PASS); log .harness/evidence/M63zzr-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 with M63zzq. 3 criteria; signals none; one outcome. Starts after M63zzq is DONE.
- Re-entry 2026-11-08: the first orchestrator was cut off after committing T1-T3 (each with its own verifier log); task V re-verified the whole milestone at HEAD.
- scripts/e2e-dry-run.ts ignores `--out` and writes to .harness/evidence/e2e/dry-run/; AC2's command names `--out <tmp>`. Not changed (outside this milestone's scope).
- Archiving: milestones.md stays ~3800 lines of stubs; M63zzp archived in T1, nothing else settled is unarchived (M63zzq is the most recently settled).

