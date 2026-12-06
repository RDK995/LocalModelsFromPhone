# M63zzr-V — milestone-level re-verification at HEAD (re-entry after a cut-off orchestrator)

Tier: Cheap (verifier only; no implementation). Routing: tier=cheap, model=haiku, reason_code=BOUNDED_LOW_RISK, detail="re-run already-written focused tests at HEAD".

## Objective

Independently re-run the focused validation for M63zzr at the current HEAD of branch
`m63zzr-feature-checks-menu` (commits 71e090d1 T1, 8e7c5e81 T2, 16d8c970 T2b, 9872f3f3 T3 on Baseline
4274413e). Nothing is implemented; nothing may be changed outside `.harness/evidence/`.

## Acceptance Criteria (what the evidence must settle)

- M63zzr-AC1: the new menu tests and the existing feature checks tests pass.
- M63zzr-AC2: `src/indexJobsOptions.test.ts` passes (main() sets checkMenu: true); the dry run exits 0 with one PASS then the planted FAIL ("The model gave no usable scenario proposal in 3 attempts."), and its first (PASS) run's job JSON shows no `step_definitions` model call.
- M63zzr-AC3: no existing test file changed from Baseline (`git diff --name-status 4274413e HEAD -- '*.test.ts'` shows only `A` lines); typecheck exits 0; both groups pass with counts.

## Tests (run each once, in the foreground, never in the background; no full suite)

1. `cd server && bun test --timeout 600000 src/http/featurePlan.test.ts src/jobs/featurePlan.test.ts src/jobs/featureJobChecks.test.ts src/http/featureChecksPutIn.test.ts src/http/featurePlanChecks.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksMenu.test.ts src/http/featureChecksPutInMenu.test.ts`
2. `cd server && bun test --timeout 600000 src/http/featureJobCheckStepsMenu.test.ts src/jobs/featurePlanMenu.test.ts src/indexJobsOptions.test.ts src/index.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-dry-run-clean-rerun.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts`
3. `cd server && bun run typecheck`
4. `cd server && bun run scripts/e2e-dry-run.ts` (writes under .harness/evidence/e2e/dry-run/; report the new run folder of the PASS feature and grep its jobs/*.json for `"step":"step_definitions"` / `step_definitions` call records)
5. `git diff --name-status 4274413e HEAD -- '*.test.ts'`

Save the raw output of 1-5 to `.harness/evidence/M63zzr-V-verifier.log` (strip nothing that matters; tokens are never written).

## Files Allowed To Change

- `.harness/evidence/M63zzr-V-verifier.log`
- `.harness/evidence/e2e/dry-run/**` (written by the dry run itself)

## Constraints

- Never push, never switch branches, never git stash/reset/checkout/restore/clean.
- Never restart com.harness.server; no launchctl; the owner's server at 127.0.0.1:7789 is GET-only.
- Leave others' uncommitted files alone.
