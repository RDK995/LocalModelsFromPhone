TASK M63zzu-T3 — job project gets happy-dom before the red gate when its menu checks use open/type/click

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one new step in the existing menu red-gate path following FR70's install pattern, with a job-API test oracle.

Goal:
In server/src/jobs/jobs.ts `writeAndProveMenuChecks` (around line 2325), after the fixed step file is written (event check_menu_written) and BEFORE the red gate runs: if the job's approved checks (the approved feature text / featurePath file) use any of the interaction steps — When `I open the component in {string}`, `I open the component {string} in {string}`, `I type {string} into {string}`, `I click {string}`, `I click the button with the text {string}` (keywords Given/When/Then/And/But; the six interaction entries now at the end of TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts) — and the project's package.json does not list BOTH `happy-dom` and `@happy-dom/global-registrator` (in dependencies or devDependencies), run the install
  argv ["bun", "add", "--dev", "--exact", "happy-dom@20.12.0", "@happy-dom/global-registrator@20.12.0"]
through `this.limits.installRunner ?? runInstall` (no shell; same runner FR70 uses at jobs.ts ~3715-3728), with the step-file checks' time limit (find the timeout constant the red gate / step-file checks use and reuse it; if none is clearly that, use INSTALL_TIMEOUT_MS and say so).
- Success: push event `interaction_deps_added` whose detail names both packages with the version; save. Then, at the "ken-code: checks frozen" commit (jobs.ts ~2415), include `package.json` and `bun.lock` (each only if it exists / changed) in the committed paths. They are NOT added to job.frozen_checks.files (hashChecks unchanged); later tasks may still change those files.
- Failure (non-zero exit, timed out, or the runner throws): the job is stuck at once (use the function's existing `stuck` helper) with a reason naming the install, e.g. "Could not add the browser-check packages happy-dom@20.12.0 and @happy-dom/global-registrator@20.12.0: <first output line>", the output kept; no red gate, no model call.
- No interaction step, or both packages already listed: no install, no event, nothing extra committed.
Put the version and detection in a small new module server/src/jobs/interactionDeps.ts (e.g. `export const HAPPY_DOM_VERSION = "20.12.0"`, `usesInteractionSteps(featureText): boolean`, `listsInteractionDeps(packageJsonText): boolean`, `interactionDepsArgv(): string[]`); version must equal the server's own devDependency pin in server/package.json (20.12.0).

Relevant Requirements:
FR166 (2), (6); AC165 (b); FR70 (install rules). .harness/requirements.md lines 2475-2511. M63zzu-AC2 in .harness/milestones.md (section "## M63zzu").

Acceptance Criteria (M63zzu-AC2):
- New job API test server/src/http/jobsInteractionDeps.test.ts, modelled on server/src/http/jobsCheckMenuGate.test.ts (scripted model, `checkMenu: true`) and server/src/http/jobsPackages.test.ts (fake installRunner in limits):
  (a) a menu job whose approved checks use `When I open the component in "src/App.tsx"` (plus page Thens) in a project whose package.json lacks happy-dom: the fake installRunner is called once with exactly the argv above; it simulates bun by adding both packages at 20.12.0 to package.json devDependencies and writing a bun.lock; an `interaction_deps_added` event exists; `git show --name-only` of the "ken-code: checks frozen" commit lists package.json and bun.lock; job.frozen_checks.files lists neither; the red gate passes (the open When records an error because happy-dom is not really installed, so the "new" scenario fails at a Then by assertion as it should) and the job goes on to planning/running as in jobsCheckMenuGate's passing case.
  (b) a menu job whose checks use no open, type or click step: installRunner never called, no interaction_deps_added event.
  (c) the fake installRunner returns exit 1 (forced failure): the job is stuck at once, reason naming the install; the scripted model receives no further call after the install (compare call counts) and no red_gate event follows.
- Unit tests for interactionDeps.ts in server/src/jobs/interactionDeps.test.ts (detection with And/But, named-export open, type, both click forms; package listed in dependencies vs devDependencies; only one of the two listed → needs install).

Relevant Files:
- server/src/jobs/jobs.ts (writeAndProveMenuChecks ~2325-2420; FR70 install ~3710-3730; limits.installRunner ~482)
- server/src/jobs/packageInstall.ts (InstallRunner, runInstall)
- server/src/http/jobsCheckMenuGate.test.ts, server/src/http/jobsPackages.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/interactionDeps.ts (new)
- server/src/jobs/interactionDeps.test.ts (new)
- server/src/http/jobsInteractionDeps.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green -> Refactor.
- See the run rules in .harness/tasks/M63zzu-common.txt (binding).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsInteractionDeps.test.ts src/jobs/interactionDeps.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsPackages.test.ts src/jobs/packageInstall.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented interactionDeps.ts, the install step in jobs.ts (after check_menu_written, before the red gate; exact argv; stuck on failure; package.json/bun.lock added to the checks-frozen commit only on the install path; timeout = redGate's DEFAULT_GATE_TIMEOUT_MS), interactionDeps.test.ts and jobsInteractionDeps.test.ts. The work is UNCOMMITTED in the working tree. The verifier judged the jobs.ts diff to match the packet. Verifier run of the packet Tests: exit 1, 41 pass 1 fail (.harness/evidence/M63zzu-T3-verifier.log): case (b) failed in approvedJob (jobsInteractionDeps.test.ts:108) with the job stuck "The model gave no usable questions in 3 attempts." and zero model use — the worker had claimed 42/0, so the test is order- or timing-dependent. Unverified hypothesis: the scripted reply queue is shared across the file's jobs and job (a), still running after checks froze, consumed (b)'s replies. Also a gap: case (a) only waits for checks_frozen and never asserts the job goes on to planning/running as the packet asks.
Escalated: tier (attempt 4, Top/opus)
What this attempt must do: find the real cause of (b)'s failure (read the test and the scripted-model helper; do not trust the hypothesis), make the new tests independent and deterministic (e.g. one scripted model / server per test, or wait for job (a) to settle), add the planning/running assertion to (a), and run the packet Tests twice in the foreground to show it is stable. Change jobs.ts only if the cause is in the production code.
