## M63zzzzzzm — The server's own test setup clears the page after every test, the screen kit carries that cleanup, and a task whose test draws a screen also runs the whole project's tests at its green check

Status: DONE

### Outcome

FR250 (AC249). Fix loop round 6's fix (FR137 steps 3 and 4). Run 2026-11-18T00-05-00-666Z-hcpi0u, diagnosis `.harness/evidence/e2e/2026-11-18T00-05-00-666Z-hcpi0u/diagnosis.md`, the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-list-screen, job 1 "ListItem row component" (7409ab87) built and checked its one task cleanly (red, green and every per-task check passed, `bun test src/ListItem.test.tsx` 3/0), then the job's final `bun test` (final_unit, 00:48:10.914Z) ran 4 tests across 3 files, 2 fail, both in src/ListItem.test.tsx with `TestingLibraryElementError: Found multiple elements with the role "button"`; the job went stuck and the feature paused. Real server idle (not a busy-server stall). Cause in code: the server's DOM preload (test/happydom.ts, DOM_TEST_PRELOAD_SOURCE in server/src/jobs/domTestPreload.ts) only registers happy-dom; @testing-library/react's own afterEach(cleanup) is bound to the first test file that loads the cached module under a multi-file `bun test` (the screen kit's src/App.test.tsx), so later files get no cleanup and renders pile up. Fix: (1) setRtlCleanupPreload + RTL_CLEANUP_PRELOAD_FILE "test/rtl-cleanup.ts" (afterEach(cleanup) from bun:test), via applyPreload/PreloadSpec, entry right after the happydom entry, called by the job code wherever the DOM preload is set or found set and @testing-library/react is listed or imported; setDomTestPreload/setJestDomPreload output unchanged. (2) kits/typescript-screen gains test/rtl-cleanup.ts and the two-entry preload; screenKitLay.ts lays it; the server-files lists in server/src/jobs/jobs.ts (~3978, ~5606, ~5647) hold it; SCREEN_KIT_CONTEXT_LINE unchanged. (3) green-stage unit check also runs plain whole-project `bun test` when the task's test file imports a screen library and the worktree has more than one unit test file; a failure fails the same unit check (no new check name) and goes back to the worker. (4) tests: preload unit test, two-file fixture (fails today, passes with cleanup), route test for the green safety net, screen kit lay test. Existing test assertions: none to change (domTestPreload.test.ts / jestDomMatchers.test.ts call the unchanged setters; screenKitLay.test.ts and jobsDomTestPreload.test.ts use toContain; screenKitContext.test.ts checks words of the unchanged context line). No known-good reply is out of date.

Owns: FR250. Traces to: FR250, AC249, FR184, FR203, FR242, FR137, FR150. Depends on: M63zzzzzzl.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzzm.md — RECORDED: C16 observed; 1 edge (test-only, C16 to C4 context); 19/130 files attributed (111 untracked unmapped); no claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzzm-AC1**: Cleanup preload: setRtlCleanupPreload on a bunfig.toml holding only the happydom entry gives `preload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]` and writes test/rtl-cleanup.ts with the afterEach(cleanup) source; an existing entry (either spelling) is left unchanged; the refused bunfig shapes write nothing; setDomTestPreload and setJestDomPreload output is unchanged (AC249, FR250 (1), (4)).
- [x] **M63zzzzzzm-AC2**: Two-file fixture: a project whose first test file renders once and whose second renders a button in two tests and uses getByRole("button") fails under plain `bun test` with only the happydom preload and passes once the job code has set the cleanup preload (AC249, FR250 (1), (4)).
- [x] **M63zzzzzzm-AC3**: Screen kit and server files: the laid screen kit holds test/rtl-cleanup.ts and the two-entry preload, the kit's own App test still passes, and the server-files lists in jobs.ts hold the cleanup file so the file guard and the other-changed-files checks treat it as the server's (AC249, FR250 (2), (4)).
- [x] **M63zzzzzzm-AC4**: Green safety net: a task whose screen-drawing test file passes alone but fails only in the whole-project run is sent back at green within the same unit check with the whole-suite output (no new check name); after its fix the job's final_unit passes; a task whose test draws no screen, or a worktree with one test file, keeps the single run (AC249, FR250 (3), (4)).
- [x] **M63zzzzzzm-AC5**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, menu phrase or SCREEN_KIT_CONTEXT_LINE changed and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC249).

### Baseline

e4305cc47ce21f6bcc557885ebc7d3e8ea47ddf5 on m63zzzzzzm-rtl-cleanup-preload

### Evidence

- T1 — FR250 (1) cleanup preload + unit + fixture   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit c76dafe8; verifier 63/0, typecheck 0, replay 16/0 (.harness/evidence/M63zzzzzzm-T1-verifier.log). AC1: rtlCleanupPreload.test.ts. AC2: rtlCleanupFixture.test.ts:59-60, :68-69 (three-file fixture; see Follow-ups).
- T2 — FR250 (2) screen kit rtl-cleanup + lay test   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — commit 120b9f12; verifier 18/0, typecheck 0, replay 16/0, kit proof exit 0 (.harness/evidence/M63zzzzzzm-T2-verifier.log, M63zzzzzzm-T2-kit-proof.log). AC3 kit part: screenKitLayRtlCleanup.test.ts.
- T3 — FR250 (1), (2) job wiring + server-files lists + route test   Mid (ORDINARY_IMPLEMENTATION) attempt 3 BLOCKED (5 existing route tests failed: their render-only @testing-library/react stubs lack cleanup; files outside the allowed list) → Top attempt 4 (packet widened to stub-only edits in jobsDomTestPreload.test.ts, jobsJestDomMatchers.test.ts), PASS — commit 530a5bcd; verifier 30/0, typecheck 0, replay 16/0 (.harness/evidence/M63zzzzzzm-T3-verifier.log). AC3 server-files part + AC1 wiring: jobsRtlCleanupPreload.test.ts cases (a), (b), (b2), (c). Verifier's wider run found jobsJestDomTypes.test.ts 2 fail (same stub) → T3b.
- T4 — FR250 (3) green whole-suite safety net   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 56196917; verifier 72/0 + taskChecksBlankUnit 5/0, typecheck 0, replay 16/0 (.harness/evidence/M63zzzzzzm-T4-verifier.log). AC4: taskChecksWholeSuite.test.ts (4 cases), jobsGreenWholeSuite.test.ts (failure in another file src/aa-other.test.ts; final_unit exit 0). Verifier discrepancies: (1) the extra run is not stage-gated: runTaskChecks is also reached from the refactor check (jobs.ts:5058), checkOnlyTaskPasses (jobs.ts:3228) and runOnlyTaskChecks (jobs.ts:5862); (2) own-file case not covered: when the task's own locked test fails only in the whole run, the FR201 isolation clash (jobs.ts:4618-4631) sends the task to red with the test unlocked, not back at green.
- T3b — stub-only cleanup export in remaining route-test stubs   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — commit ac723b6b; verifier 13/0 + 16/0, typecheck 0, replay 16/0, no expect line changed (.harness/evidence/M63zzzzzzm-T3b-verifier.log). AC3/AC1: route tests with render-only stubs keep passing.
- T4b — AC4 own-file case: whole-suite-only unit failure at green skips the FR201 isolation clash   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 94d23b54; verifier ran 18/0 + 1 fail, the fail being jobsRedIsolationClash.test.ts AC2, which fails identically at Baseline e4305cc4 (pre-existing; see Follow-ups); extra set 41/0, typecheck 0, replay 16/0 (.harness/evidence/M63zzzzzzm-T4b-verifier.log). AC4: jobsGreenWholeSuiteOwnFile.test.ts (no isolation -t re-run, no red send-back, locked test sha unchanged, whole-suite text in next green message, no new check name, final_unit exit 0); fails at ac723b6b.
- T5 — AC5 evidence   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — no commit of code; worker log .harness/evidence/M63zzzzzzm-T5-ac5.log, verifier .harness/evidence/M63zzzzzzm-T5-verifier.log. AC5: no expect line changed in the 6 modified existing test files (git diff --diff-filter=M e4305cc4 HEAD); screenKitLay.ts, prompt/schema/known-good paths unchanged; hcpi0u fixtures (7409ab87 plan-1, t0-a1) tracked; typecheck 0; groups 70/0, 26/0, 177/0, 32/0, 24/0; planReplay 5/0, redReplay 11/0.

### Validation

- `cd server && bun test src/jobs/domTestPreload.test.ts src/jobs/jestDomMatchers.test.ts src/jobs/screenKitLay.test.ts src/jobs/screenKitLayTsconfig.test.ts src/jobs/screenKitContext.test.ts src/jobs/screenKitPackages.test.ts`
- `cd server && bun test src/http/jobsDomTestPreload.test.ts src/http/featureScreenKit.test.ts src/http/featureScreenKitTsconfig.test.ts src/http/jobsScreenKitPackages.test.ts src/http/jobsScreenKitFallback.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun test src/jobs/rtlCleanupPreload.test.ts src/jobs/rtlCleanupFixture.test.ts src/jobs/screenKitLayRtlCleanup.test.ts src/jobs/taskChecksWholeSuite.test.ts src/jobs/taskChecks.test.ts`
- `cd server && bun test src/http/jobsRtlCleanupPreload.test.ts src/http/jobsGreenWholeSuite.test.ts src/http/jobsGreenWholeSuiteOwnFile.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsJestDomMatchers.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (2026-11-18): PASS. Tier Top (opus), reason TOP_TASK_IN_DIFF (T3 Top/opus attempt 4), diff e4305cc4..8d19502a, whole milestone. Per-criterion AC1-AC5 all PASS. Findings 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL (recorded in Follow-ups). Reviewer re-ran groups 70/0, 26/0, 177/0, 32/0, 24/0, planReplay 5/0, redReplay 11/0, typecheck 0. Log .harness/evidence/M63zzzzzzm-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-18 from fix loop round 6 (FR137 steps 3 and 4), run 2026-11-18T00-05-00-666Z-hcpi0u, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); all four parts of the proposed fix (server-owned cleanup preload, screen kit and server-files lists, whole-suite safety net at green, regression tests) as one milestone. 5 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the cleanup preload gets its own setter so setDomTestPreload's exact output (asserted in domTestPreload.test.ts) does not change; the green safety net runs only for screen-drawing task tests in a worktree with more than one test file and reuses the unit check name, so existing check-list assertions stand. No known-good reply is out of date.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Interpretation (T1, recorded for the reviewer): AC2's two-file shape (first file renders once, second renders a button in two tests with getByRole) does not fail under plain bun test without the cleanup preload — the verifier reproduced A+B passing in both file orders (.harness/evidence/M63zzzzzzm-T1-verifier.log). The fixture keeps A and B exactly as described and adds a third file C (copy of B), whose second test fails with 'Found multiple elements with the role button' without the cleanup preload and passes with it; this matches the real run (3 test files). No assertion weakened. If the reviewer reads AC2 as strictly two files, that is an owner question, not a code fix.
- Pre-existing failure (not this milestone): server/src/http/jobsRedIsolationClash.test.ts:232 'AC2: a second leak in the same task' fails at Baseline e4305cc4 too (event list now has off_limits_block/off_limits_decision before task_retry, from the off-limits milestones). Fixing it needs an existing expect line changed, which needs the owner's OK; left alone (.harness/evidence/M63zzzzzzm-T4b-verifier.log).
- Interpretation (T4b, recorded for the reviewer): any failure marked whole_suite (own file or another file) skips the FR201 isolation clash and is sent back at green; ordinary unit failures keep the isolation clash. Before T4b no clash event fired in the own-file case either, but the isolation -t re-runs ran; the new test's discriminating assertion is 'no -t re-run'.
- Note (T4 verifier): the whole-suite run is not stage-gated to green only: runTaskChecks is also reached from the refactor check (jobs.ts ~5058), checkOnlyTaskPasses (~3228) and runOnlyTaskChecks (~5862). Judged harmless (the same safety net, same check name); not changed.
- Review cycle 1 OPTIONAL: AC2 text says a two-file fixture; two files alone pass without cleanup, the committed fixture uses three files (matches the real failed run). Reword when archived.
- Review cycle 1 OPTIONAL: the whole-suite run (taskChecks.ts:249-252) is also reachable from the refactor check and check-only paths in jobs.ts (~3228, ~5058, ~5862); same check name, costs extra run time. Record as intended or add a green-only stage flag.

