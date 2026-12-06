TASK  (M63zzw T1 — tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: changes a driver step's control flow plus config/arg plumbing)

Goal:
Before the driver's run step starts the runner, move aside a leftover test project of the same feature when the test home's projects.json lists it.

Relevant Requirements:
FR168 (1) and (3), AC167 (a)(b)(c)(e) — .harness/requirements.md lines 2544-2566 and 3899-3906. Milestone M63zzw in .harness/milestones.md lines 3152-3191.

Acceptance Criteria:
- M63zzw-AC1: With the fake test server and a testProjectsFile listing the feature's name, the run step's test-server calls are stop, status, move-aside --project <feature>, start, status, all before the runner starts; called twice for the same feature with no fix in between and the file still listing it, each runner start is preceded by a move-aside; a failing stop, move-aside or start ends the step not finished with the reason and the runner is not started.
- M63zzw-AC2: With no testProjectsFile, a missing or unreadable file, or a file not listing the feature, the run step's calls are today's (status, then start only when not running); main() sets testProjectsFile to the test home's projects.json and --test-projects-file overrides it.

Design (decided; follow it):
- Add optional `testProjectsFile?: string` to `StepsConfig` in server/scripts/e2e-driver.ts (doc comment like its neighbours).
- projects.json shape: `{ projects_root, projects: [{ name, folder, ... }] }` (see server/scripts/test-server.ts ~line 323-331). A leftover is listed when `Array.isArray(file.projects)` and some entry has `name === feature`. Absent field, missing file, unreadable/invalid JSON, or no match -> not listed (no throw).
- Extract ONE helper inside createSteps used by both `restart(feature, moveAside)` (~line 398) and `run(feature)` (~line 315): stop, status must show not running, optional move-aside --project <feature>, start, status must show running; returning the same results/reasons restart returns today. `restart` must behave exactly as today (same calls, same reasons, same movedLine). Do not copy the sequence.
- In `run`: after beginStep and the git HEAD read, if the leftover is listed, call the helper with moveAside=true; if it is not finished, return `{ finished: false, reason, codeCommit }` (reason from the helper) without starting the runner. Otherwise keep today's code path unchanged (status, then start only when not running). When the leftover path ran, do not additionally run today's status/start (the call list must be exactly stop, status, move-aside --project <feature>, start, status, then the runner).
- Plumbing: add "--test-projects-file" to VALUE_OPTIONS; in `paths(argv)` set `testProjectsFile` to `resolve(values.get("--test-projects-file"))` when given, else `testServerPaths(defaultTestHome()).projectsFile` (import both from ./test-server; check importing test-server.ts has no side effects at import — if it runs main on import, find the existing guard). Export `paths` (or a small exported function returning cfg) so a test can check AC2's main() part without spawning the driver.

Relevant Files:
- server/scripts/e2e-driver.ts (run ~315, restart ~398, VALUE_OPTIONS ~522, paths() ~553)
- server/scripts/test-server.ts (testServerPaths, defaultTestHome, move-aside) — read only
- server/scripts/e2e-driver.test.ts (fake test server at ~line 49, config() at ~70, run-step tests ~148-180, restart tests ~386-403) — read only; copy its fake-executable pattern into the new test file

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-leftover.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests. Do NOT edit any existing test file; no existing expect line may change. If an existing test would need its assertion changed, stop and return FAIL saying which.
- Red -> Green -> Refactor: write the new tests first and see them fail.
- New test file covers: AC1 call list (fake test server records calls; runner fake records it ran after them — e.g. fake runner appends "runner" to the same calls file, or check order via file); twice-called case (two move-asides, each before a runner start); failing stop, failing move-aside, failing start each -> finished false, reason names it, runner not started. AC2: no field, missing file, invalid JSON file, file listing another name -> calls exactly ["status","start"] (fake reports not running); paths()/config: default testProjectsFile equals testServerPaths(defaultTestHome()).projectsFile, and --test-projects-file overrides it.
- Hard rules: never push; never commit, merge or switch branches (the orchestrator commits); never git stash / reset --hard / checkout -- / restore / clean; never touch launchctl or the owner's server com.harness.server; only GET to 127.0.0.1:7789 (tests should not need it at all); no polling/sleep loops; never write tokens anywhere; leave others' uncommitted files (.harness/evidence/**, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) alone. Another worker is concurrently editing server/scripts/e2e-runner.ts and server/scripts/e2e-runner-leftover.test.ts — do not touch those.
- No full suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts && bun run typecheck
(one foreground call, timeout up to 10 minutes)

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result (PASS/FAIL)
- Unresolved issues
