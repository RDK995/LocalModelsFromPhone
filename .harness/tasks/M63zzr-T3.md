TASK — M63zzr T3: main() switches the check menu on, and the dry run's stubbed model answers with menu picks so the dry run still gives one pass then the planted fail

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a one-line switch plus rewriting the stub's scripted replies; the oracle is the dry run itself and its two existing tests.

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (server code in server/; run commands from server/). Branch m63zzr-feature-checks-menu. Do NOT commit; the orchestrator commits. Earlier tasks of this milestone (committed) made the feature checks calls pick from the menu when `checkMenu` is on (server/src/jobs/featurePlan.ts) and made a menu job drop saved feature checks that are not on the menu (server/src/jobs/jobs.ts, `feature_check_not_on_menu`). M63zzq built menu jobs (server/src/jobs/checkMenu.ts; server/check-menu/typescript/ken-menu.steps.ts).

Goal:
1. server/src/index.ts `main()` (~line 118-153) passes `checkMenu: true` in the jobs options beside `featureChecks: true`. Make it testable without starting a server: extract the jobs options object into an exported pure function (e.g. `export function mainJobsOptions(env)`), used by main() unchanged otherwise, and add a new test file server/src/indexJobsOptions.test.ts asserting `checkMenu === true` (and that `featureChecks` is still true). The test server (server/scripts/test-server.ts) spawns `bun src/index.ts`, so it gets the menu too; do not change test-server.ts.
2. server/scripts/e2e-stub-model.ts answers with menu picks. With the menu on, the stub sees: the feature checks call (menu schema with a `job` property on scenario items, top-level keys feature,scenarios, no not_checked), the job's proposal call (menu schema: top-level keys feature,scenarios,not_checked), and no step_definitions call (`files` kind) and no step-definition review. Every check the stub sends uses only menu phrases (see `TYPESCRIPT_MENU` in server/src/jobs/checkMenu.ts) or offered library phrases, never `new_step`, with blanks that pass `checkBlank`. Pick checks that fail before the work and pass after it on the greeting starter kit the dry run uses (for example Then `the file {string} contains {string}` with ["src/greet.ts", "toUpperCase"], given that GREET_LOUD adds `toUpperCase` — confirm the kit's src/greet.ts does not already contain it). Keep the planted failure: when planted, the job proposal answer is "{}" so the job ends stuck with "The model gave no usable scenario proposal in 3 attempts." Keep the tasks reply's `scenarios` names matching the scenario names in the accepted proposal. Remove or leave unused the step-definition replies (REWRITTEN_STEPS / the `files` branch) as you see fit; the header comment must describe the new flow truthfully.
3. The dry run `cd server && bun run scripts/e2e-dry-run.ts --out <a new tmp dir>` exits 0 with one PASS then the planted FAIL, and its first run's job made no step_definitions call. Show the latter from the dry run's own output (for example the first run's saved job record / model-call log / requests in the out dir: no call whose purpose is step_definitions or step_definition_review, and no `files` request) and say exactly which file and what you grepped.

Relevant Requirements:
- .harness/requirements.md lines 2434-2449 (FR164 (2), (3), (4)); FR134 at 1540-1549; FR137 at 1572-1643; AC162 (b), (c), (d) at 3839-3844.
- Milestone: .harness/milestones.md "## M63zzr", criterion M63zzr-AC2.

Acceptance Criteria:
- server/src/indexJobsOptions.test.ts shows the options main() builds have `checkMenu: true` (red first: it fails before the index.ts change).
- `bun run scripts/e2e-dry-run.ts --out <tmp>` exits 0 with one PASS then the planted FAIL; the first run made no step_definitions call (evidence named as above).
- server/scripts/e2e-dry-run.test.ts and server/scripts/e2e-dry-run-clean-rerun.test.ts are unchanged and pass.
- No existing test file changed. `bun run typecheck` passes.

Relevant Files:
- server/src/index.ts (whole, 173 lines); server/src/index.test.ts (read only)
- server/scripts/e2e-stub-model.ts (113 lines); server/scripts/e2e-dry-run.ts; server/scripts/test-server.ts (read only); server/scripts/fake-ollama.ts (read only)
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU, offeredPhrases, checkBlank, menuProposalSchema); server/src/jobs/featurePlan.ts (menu feature checks schema); server/src/jobs/jobs.ts proposal stage (~3900-4100) and the menu red gate (menuGateDecision ~278)
- the greeting starter kit the dry run's projects use (find it from e2e-dry-run.ts / test-server.ts)

Files Allowed To Change:
- server/src/index.ts
- server/src/indexJobsOptions.test.ts (new)
- server/scripts/e2e-stub-model.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; no existing test file may change (e2e-dry-run.test.ts and e2e-dry-run-clean-rerun.test.ts must stay byte-identical).
- If the dry run cannot pass without changing server code outside the allowed files, stop and return BLOCKED naming the exact cause (file:line and the failing event) instead of widening scope.
- Never touch the owner's server on 127.0.0.1:7789; no launchctl; never restart com.harness.server. The dry run starts its own test server on its own port; that is fine. If the dry run wants 127.0.0.1:7799 and something is already there, report it rather than killing it.
- No git stash/reset/checkout --/restore/clean. Do not commit. Another worker is editing server/src/jobs/jobs.ts (one condition in the proposal request) at the same time: do not touch it.
- No shell polling loops; run each long command once in the foreground with a long timeout (up to 600000 ms). Never run the whole server suite; never background a command.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test --timeout 600000 src/indexJobsOptions.test.ts src/index.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-dry-run-clean-rerun.test.ts && bun run typecheck
and, once: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-dry-run.ts --out "$(mktemp -d)/dry"

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts; the dry run's exit status and its PASS/FAIL lines)
- Evidence of no step_definitions call (file and grep)
- Unresolved issues
