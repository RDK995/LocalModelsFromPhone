TASK M63zzzzzzbb-T1 — on a screen kit project the kit's packages count as allowed: no package question for them; a package outside the kit still asks as today

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a guard at two existing package paths in jobs.ts (large file) plus a route test driving a job's add_package turn.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzbb-rules.txt and follow it exactly.

Goal:
FR242 (3): "The kit's packages count as allowed: no package question for them." A project "has the kit" exactly when hasScreenKit(worktree) is true (server/src/jobs/screenKitLay.ts:61; package.json marker kenCodeKit === "typescript-screen").

Decisions (taken by the orchestrator; implement them, do not re-decide):
1. The kit's package names: one exported, deterministic set/function in server/src/jobs/screenKitLay.ts, e.g. `screenKitPackages(): ReadonlySet<string>` / `isScreenKitPackage(name): boolean` = every key of "dependencies" and "devDependencies" in kits/typescript-screen/package.json (read from the kit dir the way screenKitLay.ts already locates it — reuse its existing kit path resolution), PLUS "happy-dom" (installed under @happy-dom/global-registrator; the kit's test/happydom.ts and FR242 name it). Do not hard-code versions. Never throws (a missing kit file → just "happy-dom"... or the empty-safe equivalent; explain).
2. add_package turn (server/src/jobs/jobs.ts, the `parsed.action.action === "add_package"` branch, ~:4037-4060): after validatePackageRequest succeeds, if the request is registry "npm", hasScreenKit(worktree) is true and the package is a kit package, the server answers at once WITHOUT waitForPackageAnswer (no owner question, no `package_requested` event, no `waiting_for` change), WITHOUT an install, and without a package_requests entry. Outcome "ok"; feedback one fixed line, e.g. `${pkg} is part of the screen kit and already installed (version ${kitVersion}); use it as it is.` (use the kit's listed version when it lists the package; for happy-dom say it comes with @happy-dom/global-registrator). The first such answer per package costs no turn, exactly like the existing alreadyInstalled free-repeat (reuse `freeRepeats` / `turn--`). Put this check before the alreadyInstalled branch or beside it; behaviour for every other case byte-identical to today.
3. Package-list guard (packageListGuard, jobs.ts ~:4790): on a kit project (hasScreenKit(worktree)) an imported kit package found in node_modules but not in the manifest (e.g. "happy-dom", present transitively) is NOT a gap — skip it. Non-kit projects and non-kit packages unchanged.
4. A package outside the kit (e.g. "zod" or "left-pad") on a kit project still goes through waitForPackageAnswer exactly as today; any package on a non-kit project exactly as today (including react, react-dom).

Relevant Requirements:
FR242 (3), AC241. Milestone criterion M63zzzzzzbb-AC1:
"Packages: on a kit project a task importing react, react-dom, @testing-library/react or happy-dom gets no package question; a package outside the kit still asks as today (AC241, FR242 (3))."

Acceptance Criteria (tests you add):
- New route test file server/src/http/jobsScreenKitPackages.test.ts, modelled on server/src/http/jobsPackages.test.ts and server/src/http/jobsReactPairInstall.test.ts (fake ollama worker replies with add_package actions; installRunner stubbed via limits so nothing really installs — record its calls). The project's package.json carries the kit marker (write kenCodeKit "typescript-screen" plus the kit's deps into the temp project, or lay the kit with layScreenKit as server/src/http/featureScreenKit.test.ts does — your choice).
  (a) kit project, worker asks add_package for each of react, react-dom, @testing-library/react, happy-dom: the job never enters waiting_for "package" (or whatever the existing waiting state is), no package_requested event, the install runner is never called, job.package_requests stays empty for them, and the worker's next request contains the "part of the screen kit" feedback;
  (b) kit project, worker asks for a package outside the kit (e.g. zod): the job pauses with the package question exactly as today (package_requested event / waiting state);
  (c) non-kit project (no marker), worker asks for react-dom: the package question is asked as today;
  (d) packageListGuard: on a kit project a committed task file importing "happy-dom" that is present in node_modules but not in package.json does not refuse the commit (if driving this through a route is impractical, cover it through the narrowest real path you can and explain).
- Unit test for the kit package set in a new file server/src/jobs/screenKitPackages.test.ts: contains react, react-dom, @testing-library/react, happy-dom, @happy-dom/global-registrator; does not contain zod; every name except happy-dom is a key of kits/typescript-screen/package.json dependencies/devDependencies.
- Red first: write the tests, run them, see them fail, then implement. Record the red run's counts in your return.

Relevant Files:
- server/src/jobs/jobs.ts (add_package branch ~:4037-4060; alreadyInstalled :4744; packageListGuard :4790; waitForPackageAnswer :4617)
- server/src/jobs/screenKitLay.ts (SCREEN_KIT_MARKER :20, hasScreenKit :61, kit dir resolution)
- server/src/jobs/packageInstall.ts, server/src/jobs/importedPackages.ts (read; change only if truly needed)
- kits/typescript-screen/package.json (read only)
- server/src/http/jobsPackages.test.ts, server/src/http/jobsReactPairInstall.test.ts, server/src/http/featureScreenKit.test.ts (patterns only; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/screenKitLay.ts
- server/src/jobs/packageInstall.ts (only if needed)
- server/src/http/jobsScreenKitPackages.test.ts (new)
- server/src/jobs/screenKitPackages.test.ts (new)

Constraints:
- Follow existing patterns; short comments citing FR242 (3); no dependency.
- Behaviour on a project without the kit byte-identical to Baseline.
- Do not edit existing test files; do not weaken tests. If an existing test fails because of this change, STOP and return BLOCKED naming file:line and the old/new expect it would need.
- No prompt string or schema text change; no new model call. The new feedback line is server-written text, the only new text.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsScreenKitPackages.test.ts src/jobs/screenKitPackages.test.ts src/http/jobsPackages.test.ts src/http/jobsReactPairInstall.test.ts src/jobs/importedPackages.test.ts src/jobs/packageInstall.test.ts src/jobs/screenKitLay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (decisions implemented, the exact feedback line, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
