TASK M63zzzzzzbb-T2 — on a screen kit project the old mid-job set-up paths (React tsconfig repair, DOM lib path + safety net, happy-dom preload) do nothing; on a non-kit project they act as today

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — guards at five existing call sites in jobs.ts (large file) and route tests driving each path.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzbb-rules.txt and follow it exactly.

Goal:
FR242 (4): "The existing mid-job set-up paths (FR162 (2) React tsconfig, FR240 DOM lib, the happy-dom preload) stay as a backup and do nothing on a kit project (they see it as already set)." A project "has the kit" exactly when hasScreenKit(worktree) is true (server/src/jobs/screenKitLay.ts:61; package.json marker kenCodeKit === "typescript-screen").

Context: T1 of this milestone (commit 781bdc82) already makes add_package for a kit package (react, react-dom, @testing-library/react, happy-dom, ...) answer at once on a kit project with no install, so setUpAfterInstall is not reached for those via add_package. The happy-dom preload path is still reached through the test-setup plan: jobs.ts ~:5040-5070 installs interaction deps when `!listsInteractionDeps(packageText)` — the kit lists @happy-dom/global-registrator but not "happy-dom", so on a kit project today this would run an install and rewrite bunfig.toml / test/happydom.ts. That is the main thing to stop.

Decisions (taken by the orchestrator; implement them, do not re-decide):
On a kit project (hasScreenKit(worktree) true), each of these paths treats the set-up as already done — no file write, no commit, no install command (installRunner not called), and none of its "set/added" events (tsconfig_set_for_react, tsconfig_dom_added, dom_test_preload_set) nor its not-set events:
1. FR162 (2) React tsconfig repair: setTsconfigForReact call in setUpAfterInstall (jobs.ts ~:4692).
2. FR240 (1)(a) DOM lib for interaction checks: setTsconfigDom in writeAndProveMenuChecks (jobs.ts ~:2609-2618).
3. FR240 (1)(b) html-only task: setTsconfigDom + commit "ken-code: tsconfig DOM" in climbLadder (jobs.ts ~:3170-3186).
4. FR240 (2) safety net: checkTaskWithDomNet (jobs.ts ~:5203-5222) — on a kit project return the check unchanged (no edit, no commit, no rerun).
5. happy-dom preload: the interaction-deps install + setDomTestPreload block (jobs.ts ~:5030-5070, and the "Testing Library package sets the simulated page up (FR184 (4))" part of setUpAfterInstall if it reaches the same block) — on a kit project skip the install and the preload write; the files the task commit may take from this block are none.
Put the check at the jobs.ts call sites (one small private helper is fine), not inside reactTsconfig.ts/domTestPreload.ts, so those modules' unit tests are untouched. Leave the jest-dom and Playwright paths (setJestDomTypes, setJestDomPreload, setPlaywrightSpecsIgnored) exactly as today — they are not FR242 (4). Non-kit behaviour byte-identical to Baseline. Short comments citing FR242 (4).

Relevant Requirements:
FR242 (4), AC241, FR162 (2), FR240, FR205. Milestone criterion M63zzzzzzbb-AC2:
"Fallback: on a kit project the React tsconfig repair, the DOM lib path and the happy-dom preload make no edit, no commit and no install (route tests); on a non-kit project they act as today, their existing tests passing unchanged (AC241, FR242 (4))."

Acceptance Criteria (tests you add):
- New route test file server/src/http/jobsScreenKitFallback.test.ts, modelled on the existing route tests for each path: server/src/http/jobsReactTsconfig.test.ts, jobsTsconfigDom.test.ts, jobsTsconfigDomSafetyNet.test.ts, jobsDomTestPreload.test.ts (do not edit them). The project carries the kit (lay it with layScreenKit as server/src/http/featureScreenKit.test.ts does, or write the marker plus the kit's tsconfig/bunfig/test/happydom.ts — your choice; note KEN_CODE_KITS_DIR defaults to a fixture kit under tests, see server/src/jobs/screenKitPackages.test.ts). One case per path, each driving the same trigger the existing test for that path uses, but on a kit project:
  (a) React tsconfig repair trigger; (b) DOM lib for interaction checks; (c) html-only task; (d) typecheck asking for DOM (safety net); (e) happy-dom preload trigger (a red/green test needing the DOM preload).
  Each asserts: tsconfig.json, bunfig.toml and test/happydom.ts (whichever the path would touch) are byte-identical before and after; no "ken-code: tsconfig DOM" (or other set-up) commit in the project's git log; the install runner was never called for the set-up (record calls via limits.installRunner); none of the path's set/added/not-set events. For a path that cannot be triggered on a kit project at all (e.g. (a) because T1 now answers react-dom at once), assert that and say why in your return.
- Non-kit: the existing tests for these paths pass unchanged (run them; they are in Tests).
- Red first: write the tests, run them, see them fail where the path acts today, then implement. Record the red run's counts per case in your return (a case that is already green at red because the path was already a no-op on the kit — say which and why).

Relevant Files:
- server/src/jobs/jobs.ts (sites above)
- server/src/jobs/screenKitLay.ts (hasScreenKit; read)
- server/src/jobs/reactTsconfig.ts, server/src/jobs/domTestPreload.ts, server/src/jobs/interactionDeps.ts (read only)
- kits/typescript-screen/ (read only)
- the four existing route tests above and server/src/http/featureScreenKit.test.ts (patterns only; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsScreenKitFallback.test.ts (new)

Constraints:
- Follow existing patterns; no dependency.
- Do not edit existing test files; do not weaken tests. If an existing test fails because of this change, STOP and return BLOCKED naming file:line and the old/new expect it would need.
- No prompt string or schema text change; no new model call.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsScreenKitFallback.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts src/http/jobsTsconfigDomSafetyNet.test.ts src/http/jobsDomTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/domTestPreload.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (each site guarded, red-run counts per case)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
