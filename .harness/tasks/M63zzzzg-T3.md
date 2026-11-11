TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wire the committed detector and setter into domPreloadForTest following setUpDomTestPreload's install/event pattern, plus a fake-model job-API test; clear test oracle".

Goal:
When a TypeScript job's red test uses jest-dom matchers (usesJestDomMatchers, already in server/src/jobs/domTestPreload.ts), domPreloadForTest in server/src/jobs/jobs.ts (~line 4031; called at red ~3574 and at green ~3593) sets jest-dom's matchers up at run time before the test runs (FR203 (1) (a)-(c)).

Relevant Requirements:
- FR203 (1), (4), (5): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3822-3865. AC202 (e): lines 5518-5526.
- Milestone M63zzzzg (.harness/milestones.md, section "## M63zzzzg"), criterion M63zzzzg-AC4.

Already built (commit 5ad471eb, do not change their behaviour): usesJestDomMatchers, JEST_DOM_MATCHERS, setJestDomPreload, JEST_DOM_PRELOAD_FILE ("test/jest-dom.ts"), JEST_DOM_PRELOAD_SOURCE in server/src/jobs/domTestPreload.ts; setJestDomTypes / JEST_DOM_TYPES_FILE (FR188) exist there already.

What to build (in jobs.ts; a small pinned-version helper may go in server/src/jobs/domTestPreload.ts or interactionDeps.ts):
1. Pinned version: `JEST_DOM_VERSION = "7.0.1"` (the server's own version, server/package.json devDependency "@testing-library/jest-dom": "7.0.1"), install argv `["bun", "add", "--dev", "--exact", "@testing-library/jest-dom@7.0.1"]`, and a "lists jest-dom" check (dependencies or devDependencies, unreadable package.json lists nothing) — mirror interactionDeps.ts (HAPPY_DOM_VERSION, interactionDepsArgv, listsInteractionDeps). Add a unit test asserting JEST_DOM_VERSION equals server/package.json's version (read the file in the test) so the two cannot drift.
2. domPreloadForTest: compute `wantsMatchers = usesJestDomMatchers(source)` (Python projects still return early with nothing, as today). Keep the existing happy-dom branch (wantsPage) and the existing FR188 types branch for a jest-dom IMPORT (wantsJestDom = needsJestDomTypes) exactly as they are: same events, same texts, same feedback lines. Then, when wantsMatchers, a new private step (e.g. setUpJestDomMatchers) after them:
   a. If package.json does not list @testing-library/jest-dom: run the install through `this.limits.installRunner ?? runInstall` with `this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS`, catching a throw the same way setUpDomTestPreload does, and push a `package_install` check record (same fields). On a non-zero exit or timeout: push one event `{ kind: "jest_dom_matchers_not_set", detail: "task N: could not add @testing-library/jest-dom@7.0.1: <first non-blank output line>" }`, save, write NOTHING else (no preload — a preload importing a missing package would break every test), and return the files gathered so far; the job carries on. On success the npm manifest files (MANIFEST_FILES.npm) join the returned files.
   b. setJestDomPreload(worktree): not_set → event jest_dom_matchers_not_set `task N: <reason>`, return. Otherwise "bunfig.toml" and JEST_DOM_PRELOAD_FILE join the returned files.
   c. Types: when the test does NOT import jest-dom (the existing branch did not run), call setJestDomTypes(worktree) here; JEST_DOM_TYPES_FILE (and "tsconfig.json" when in its set) join the files; its not_set reason goes into a jest_dom_matchers_not_set event (`task N: jest-dom types: <reason>`) rather than a dom_test_preload_not_set. When the test imports jest-dom, the existing branch already handled types — do not run it twice and do not emit a second types event.
   d. When anything was set (install, bunfig/preload files, types in case c), push exactly ONE event `{ kind: "jest_dom_matchers_set", detail: "task N: <testFile> uses jest-dom matchers; set <comma-separated items>" }` (items: the package label `@testing-library/jest-dom@7.0.1` when installed, then the files setJestDomPreload set, then the types files set in case c). Already fully set (all unchanged) → no event. Add one feedback note line, e.g. "The server registered jest-dom's matchers for bun test (preloaded from ./test/jest-dom.ts in bunfig.toml), so expect(...).toBeInTheDocument() and the other jest-dom checks work without importing jest-dom." appended to the existing feedback with "\n" — only when something was set. Existing feedback lines unchanged.
   e. The returned files are deduplicated (bunfig.toml may come from both happy-dom and jest-dom steps) so the task commit and the red stage's file check accept them.
   Check where the event kind union / type for job events lives (search for "dom_test_preload_set" in server/src) and add the two new kinds there if the kinds are typed, plus any UI/label list that enumerates kinds if one exists and a test requires it.
3. New job-API test server/src/http/jobsJestDomMatchers.test.ts, built from the harness in server/src/http/jobsJestDomTypes.test.ts (fake model, runJob, onInstall/installRunner, taskCommitFiles, kinds — copy helpers, do not edit that file). Red first: run it before step 2 and record that it fails. Cases:
   i. A red test that uses toBeInTheDocument() and renders with @testing-library/react but does NOT import jest-dom, in a project whose package.json does not list jest-dom: before the red check runs, the install runner got the jest-dom argv (exact), job.checks has its package_install record, the worktree has test/jest-dom.ts == JEST_DOM_PRELOAD_SOURCE, bunfig.toml lists "./test/happydom.ts", "./test/jest-dom.ts" in that order, src/jest-dom.d.ts exists; exactly one jest_dom_matchers_set event naming the test file and "task 1"; the task commit holds bunfig.toml, test/jest-dom.ts and src/jest-dom.d.ts; no dom_test_preload_set event mentions jest-dom (the types went into the new event); the job reaches the same end state the sibling tests reach (e.g. ready_for_sign_off). Show "before red" by order: the install/setup check or event precedes the first red check/event.
   ii. The jest-dom install fails (onInstall returns exit 1 with an output line for the jest-dom argv): one jest_dom_matchers_not_set event containing that first line, no test/jest-dom.ts written, no jest_dom_matchers_set event, and the job carries on (it is not stopped by this; it reaches its normal end state for that script).
   iii. A react-only test (no matcher, no jest-dom import): no jest_dom_matchers_* event, no install of jest-dom, no test/jest-dom.ts.
   iv. A test that imports jest-dom AND uses matchers: the existing dom_test_preload_set types event stays exactly one (as jobsJestDomTypes.test.ts:182-183 expects) and one jest_dom_matchers_set event for the preload.
   Made-up model answers in the new test are yours; in existing tests none may change.
4. IMPORTANT, existing tests: existing job-API tests whose fake red tests use jest-dom matcher calls will now also trigger the jest-dom install. Before changing jobs.ts, grep server/src (http/*.test.ts and jobs/*.test.ts) for the matcher names in fake-model test sources and make sure none of those tests would now call the real runInstall (no injected installRunner) — a real network install inside a test is not acceptable. If an existing test would need any assertion change or would start doing a real install, STOP and return FAIL naming the test and line; do not edit existing tests.

Relevant Files:
- server/src/jobs/jobs.ts (domPreloadForTest ~4031, setUpDomTestPreload ~4064 pattern)
- server/src/jobs/domTestPreload.ts, server/src/jobs/interactionDeps.ts
- server/src/http/jobsJestDomTypes.test.ts, server/src/http/jobsDomTestPreload.test.ts (read only; harness to copy)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/domTestPreload.ts (additive only: version constant / argv / lists helper)
- server/src/jobs/interactionDeps.ts (additive only, if you put the helper there instead)
- the file that types job event kinds, if they are typed (additive only: two new kinds)
- server/src/http/jobsJestDomMatchers.test.ts (new)
- server/src/jobs/jestDomVersion.test.ts (new, the version-pin test; or put it in the new http test)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests: no existing test file may change at all. No prompt or schema changes.
- No git commands that change the repository (no add, commit, stash, checkout, reset, restore, clean). Other people's uncommitted/untracked files (.harness/evidence/, reports/, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) are not yours; leave them alone. Do not touch .harness/ except writing your log to .harness/evidence/M63zzzzg-T3-worker.log.
- Never contact 127.0.0.1:7789, never use launchctl, never start/restart any server, never copy tokens anywhere. Run every command once in the foreground with a timeout; no sleep/poll loops; never background a test. No full test suite (at most ~8 files per bun test run).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsJestDomMatchers.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedCrash.test.ts && bun test src/jobs/jestDomMatchers.test.ts src/jobs/domTestPreload.test.ts src/jobs/jestDomTypes.test.ts src/jobs/redCrash.test.ts src/jobs/redCrashJest.test.ts src/jobs/redContent.test.ts && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck
(If you add server/src/jobs/jestDomVersion.test.ts, append it to the second bun test group.)

Return:
- Summary
- Files changed
- Tests run (including the red run's failing output, briefly)
- Test result (pass/fail counts per command)
- Unresolved issues
