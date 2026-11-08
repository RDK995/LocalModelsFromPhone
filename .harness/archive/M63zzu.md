## M63zzu — The menu gains browser-like checks in a simulated page: a job's checks can open a React screen, type into its text box, click its button and see the message it shows

Status: DONE

### Outcome

FR166 (AC165). Owner's answer 2026-11-08, via question in chat (whether running-app and browser checks could stay "not checked"): "Add browser checks". App code, server jobs module C16. Approach (FR166 (1)): happy-dom with @happy-dom/global-registrator, the project's react and react-dom/client, and React's act, inside the project's scenario run; no browser download, no port. A real browser is not needed: React's click, input, change and submit handling runs on document events happy-dom dispatches; layout, CSS visibility, navigation and a dev server stay outside the menu. Dependency (FR166 (2)): pinned exact version (20.12.0 is in the local bun cache, ~/.bun/install/cache/happy-dom@20.12.0) as server devDependencies for this repo's tests and, in a job project, added by the server with `bun add --dev --exact` (served from the local cache) before the red gate the first time a menu job's approved checks use an open, type or click step; package.json and bun.lock go into the "ken-code: checks frozen" commit; `interaction_deps_added` event; a failed install makes the job stuck at once. Steps (FR166 (3)): open component (default or named export), type into a CSS selector, click a selector, click the button with a text, the field has a value; FR165's page Thens read the live markup. Risks to prove in tests: React 19 needs `globalThis.IS_REACT_ACT_ENVIRONMENT = true` and act around mount and events; typing must use the native value setter so React sees the change; a submit button click must submit its form in happy-dom; the global registrator must be unregistered after each scenario so it does not leak into other steps. Signals: none at the split threshold (one subsystem; about 4-5 production files: the fixed step file, server/src/jobs/checkMenu.ts, jobs.ts (or a small new module) for the dependency step, server/package.json; 4 worker tasks; one outcome).

Owns: FR166. Traces to: FR166, AC165, FR163, FR165, FR70, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzu.md — RECORDED; 8 of 14 files attributed; C16 and EXT-npm observed (C4 test-only context); 2 edges; 4 claim mismatches: C16 not in architecture.md Components list (only via D-M36-1); step file at server/check-menu/typescript/ outside C16's recorded server/src/jobs/; npm registry edge for happy-dom install not in architecture; server/package.json and bun.lock unattributed

### Acceptance Criteria

- [x] **M63zzu-AC1**: Over a fixture React project with a form (header, text input, submit button that shows "Thanks, <typed text>" on submit), `When I open the component in "src/App.tsx"`, `When I type "Ada" into "input[type=text]"`, `When I click the button with the text "Submit"` make `Then the page contains the text "Thanks, Ada"` and `Then the field "input[type=text]" has the value "Ada"` pass; before the file exists, with a selector that matches nothing, with a selector that does not parse, and with a button that does nothing, each Then fails by assertion naming the recorded error; the named-export open and `I click "<selector>"` forms behave the same (AC165 (a), FR166 (3), (4)).
- [x] **M63zzu-AC2**: Through the job API with a scripted model and `checkMenu` on, a menu job whose approved checks use an open step in a project without happy-dom gets happy-dom and its global registrator added as exact dev dependencies (an `interaction_deps_added` event; package.json and bun.lock in the "ken-code: checks frozen" commit, not in frozen_checks), passes the red gate and goes on to planning; a job whose checks use no open, type or click step adds nothing; a failed install (forced) makes the job stuck at once naming it with no further model call (AC165 (b), FR166 (2)).
- [x] **M63zzu-AC3**: The selector blank is checked by code (length, no line break) with a reason naming scenario, step and blank; every new step keeps M63zzq-AC1's lint, typecheck (with and without FR162's React settings), single-definition and no-clash checks; every earlier menu phrase is still defined unchanged (AC165 (c), FR166 (3), FR163 (1)).
- [x] **M63zzu-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck and the focused tests (the menu tests, the new dependency-step job API test, jobsPackages.test.ts, packageInstall.test.ts, in foreground groups of about 8 files) pass with counts recorded (AC165 (d), FR166 (6)).

### Baseline

ebb18d3b5d8eaa1d512eec4afb33e626aea5d615 on m63zzu-browser-checks

### Evidence

- Size check at pick-up: 4 criteria; signals none (one subsystem C16; 5 production files; 3-4 worker tasks; one outcome); AC2 runs through the job API. Run.
- T1 selector blank — Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; commit 56fa8ddf; verifier: checkMenuSelectorBlank + checkMenuBlanks + checkMenuProposal 39 pass 0 fail, typecheck 0 (.harness/evidence/M63zzu-T1-verifier.log).
- T2 open/type/click/field steps, happy-dom + @happy-dom/global-registrator 20.12.0 exact server devDependencies — Mid (ORDINARY_IMPLEMENTATION) attempt 3 FAIL (verifier: no test showed the simulated page/registrator removed after a scenario; unparseable-selector test asserted only the selector text) -> Top attempt 4, PASS; commit 2be754dc; teardown is an AfterStep hook on the scenario's last (or a non-passing) step plus Before/AfterAll backstops, because a per-scenario After hook changes existing tests' exact cucumber step counts; verifier: 7 menu test files 75 pass 0 fail, typecheck 0 (.harness/evidence/M63zzu-T2-verifier.log).
- T3 happy-dom install before the red gate (interactionDeps.ts, jobs.ts, interactionDeps.test.ts, jobsInteractionDeps.test.ts) — Mid (ORDINARY_IMPLEMENTATION) attempt 3 FAIL: verifier run exit 1, 41 pass 1 fail (job API case (b) stuck "no usable questions", order/timing-dependent; worker had claimed 42/0); case (a) lacks the planning/running assertion (.harness/evidence/M63zzu-T3-verifier.log). -> Top attempt 4, PASS; commit 615c598b; root cause was in the new test, not jobs.ts: case (a) waited only for checks_frozen, so its job was still planning and took (b)'s replies from the file's shared scripted-reply queue; (a) and (b) now wait for their job to settle (stuck at the plan step, as jobsCheckMenuGate.test.ts does) and (a) asserts a plan call; worker ran packet Tests twice, 42 pass 0 fail each; verifier: exit 0, 42 pass 0 fail, 391 expects, typecheck 0 (.harness/evidence/M63zzu-T3-verifier.log).
- All tasks accepted (T1-T3); phase complete, REVIEW. AC1 and AC3 by T1/T2 menu tests; AC2 by T3 job API test; AC4 is the reviewer's Validation run. checkMenu.test.ts was not changed (the owner-approved menu-prefix extension was not needed).

### Validation

- Group 1 (menu): cd server && bun test src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuJsonFunction.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/featurePlanMenu.test.ts
- Group 2 (job API and install): cd server && bun test src/http/jobsInteractionDeps.test.ts src/jobs/interactionDeps.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsPackages.test.ts src/jobs/packageInstall.test.ts
- cd server && bun run typecheck
- AC4 expect-line check: git diff ebb18d3b HEAD -- on existing test files (none of the pre-Baseline test files is changed: the diff adds only new test files).
- Task-level results: T2 verifier 7 menu files 75 pass 0 fail; T3 verifier group 2 42 pass 0 fail; typecheck 0.

### Review

- Cycle 1: PASS — tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T2, T3 accepted at Top), diff ebb18d3b..b2eb64ba, full milestone scope; AC1-AC4 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran group 1 (8 menu files) 78 pass 0 fail, group 2 (6 files) 42 pass 0 fail, typecheck exit 0; AC4: no pre-Baseline test file changed; no report written (PASS); reviewer kept only run tails, no full validation log under .harness/evidence/

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from the owner's "Add browser checks". 4 criteria; signals none; one outcome. Starts after M63zzs is DONE.
- Still outside the menu (FR166 (5)): dev server, HTTP and network, layout and CSS visibility, navigation, a page's own scripts; a job lists them in not_checked.
- If the cached happy-dom version is gone from the bun cache when this is built, the build pins the version the server install puts there and records it; no real browser is used either way.
- Owner OK 2026-11-08, via question in chat: "Yes, for both (Recommended)" — M63zzu may extend the same menu-prefix test in server/src/jobs/checkMenu.test.ts the same way (earlier menu entries still present, unchanged, in order; new entries appended). No other expect line may change.


