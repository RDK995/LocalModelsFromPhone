TASK (M63zzzzzzm T3, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: wiring an existing setter into the job flow at several call sites plus a job-level route test)

Goal:
Make the job code set the server-owned Testing Library cleanup preload (setRtlCleanupPreload from T1) wherever the DOM preload is set or found set and @testing-library/react is listed or imported, and add RTL_CLEANUP_PRELOAD_FILE to the server-files lists in jobs.ts, so the file joins the task commit and the file guard / other-changed-files checks treat it as the server's.

Relevant Requirements:
.harness/requirements.md FR250 lines 5365-5410, parts (1) last two sentences ("The job code calls it wherever...") and (2) server-files lists; AC249 line 7369. Milestone: .harness/milestones.md "## M63zzzzzzm" (line ~4354) criteria AC1 (setter already done in T1) and AC3 (server-files part).

Already done (do not redo): T1 c76dafe8 added RTL_CLEANUP_PRELOAD_FILE, RTL_CLEANUP_PRELOAD_SOURCE and setRtlCleanupPreload(worktree): DomTestPreloadResult to server/src/jobs/domTestPreload.ts. T2 120b9f12 added test/rtl-cleanup.ts and the two-entry preload to kits/typescript-screen.

Design:
- server/src/jobs/jobs.ts: import RTL_CLEANUP_PRELOAD_FILE and setRtlCleanupPreload from "./domTestPreload" (line 25).
- Server-files lists at ~3978, ~5606, ~5647 (each `[...new Set(["bunfig.toml", DOM_TEST_PRELOAD_FILE, JEST_DOM_PRELOAD_FILE, JEST_DOM_TYPES_FILE, ...])]`) gain RTL_CLEANUP_PRELOAD_FILE. Grep for any other list of the same shape and treat it the same way.
- setUpDomTestPreload (~5507): after setDomTestPreload succeeds (kind set or unchanged), when @testing-library/react is listed in package.json (dependencies or devDependencies; listsInteractionDeps installs it, so after a successful install it is listed) or a test file imports it, call setRtlCleanupPreload(worktree); on set/unchanged push "bunfig.toml" and RTL_CLEANUP_PRELOAD_FILE into files and the set paths into changed (so the existing dom_test_preload_set event names them); on not_set record a dom_test_preload_not_set event with its reason and continue (never blocks the job). The hasScreenKit early return (~5509) must also ensure the cleanup preload (the kit lays it already since T2, so normally "unchanged"; an older laid kit without it gets it set), returning those files — keep the "no install" behaviour and keep feedback "" there.
- Any other place where the DOM preload is "found set" (e.g. testSetupPlan / testSetupAfterReset paths, the allowed @testing-library npm install path ~5176): read them and apply the same call only where the DOM preload is set or found set; list in your return each call site you changed and each you deliberately left.
- Do not change feedback/prompt text strings, event kind names, check names, or SCREEN_KIT_CONTEXT_LINE. Do not change domTestPreload.ts.

Acceptance Criteria:
- New route test server/src/http/jobsRtlCleanupPreload.test.ts, following server/src/http/jobsDomTestPreload.test.ts's harness (same fakes/fixtures). Cases: (a) a job whose task test renders with @testing-library/react in a worktree without the screen kit: after the task, the worktree's bunfig.toml preload is ["./test/happydom.ts", "./test/rtl-cleanup.ts"] (or with the jest-dom entry after them as the existing code produces), test/rtl-cleanup.ts equals RTL_CLEANUP_PRELOAD_SOURCE, and test/rtl-cleanup.ts is in the task's commit (git show --name-only), and the job is not failed by the file guard / other-changed-files check; (b) a worktree with the screen kit laid: rtl-cleanup present and the job runs unchanged; (c) a job whose tests draw no screen (no DOM preload set): no test/rtl-cleanup.ts written.
- Red first: write the test, run it, save failing output to .harness/evidence/M63zzzzzzm-T3-red.log.
- Existing tests below pass unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (25, ~3978, ~5176, ~5475-5551, ~5606, ~5647)
- server/src/jobs/domTestPreload.ts (read only)
- server/src/http/jobsDomTestPreload.test.ts, server/src/http/jobsJestDomMatchers.test.ts, server/src/http/featureScreenKit.test.ts (patterns; must pass unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRtlCleanupPreload.test.ts (new)
- .harness/evidence/M63zzzzzzm-T3-red.log (new)
- server/src/http/jobsDomTestPreload.test.ts and server/src/http/jobsJestDomMatchers.test.ts — ONLY their stubTestingLibrary stub contents (add `export function cleanup() {}` to the JS stub and `export declare function cleanup(): void;` to the .d.ts stub). No expect line, test name or other line in those files may change (invocation rule: a test edit that keeps assertions unchanged is allowed).

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line.
- Another worker is editing server/src/jobs/taskChecks.ts at the same time (T4). Do not touch it.

Tests:
cd server && bun test src/http/jobsRtlCleanupPreload.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomMatchers.test.ts src/http/featureScreenKit.test.ts src/http/jobsScreenKitFallback.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Call sites changed/left, Tests run, Test result (pass/fail counts), Red evidence, planReplay/redReplay counts, Unresolved issues

Previous Attempt (attempt 3, Mid/sonnet, BLOCKED):
- Implemented: jobs.ts import + three server-files lists gain RTL_CLEANUP_PRELOAD_FILE; setUpDomTestPreload takes optional testFile and calls a new private setUpRtlCleanup after setDomTestPreload; the hasScreenKit early return also calls it only when test/happydom.ts exists (so jobsScreenKitFallback case (e), a marker-only kit, keeps no bunfig.toml); writeTestSetup passes testFile. New route test jobsRtlCleanupPreload.test.ts (cases a, b, b2, c) passes 5/0. That work is still in the working tree, uncommitted — keep it, review it, do not redo it.
- Why it stopped: 5 existing tests failed (jobsDomTestPreload.test.ts AC3 red-test case and AC4 allowed-install case; jobsJestDomMatchers.test.ts 3 AC4 cases) because their fake @testing-library/react stub exports only render, so the new test/rtl-cleanup.ts preload fails with "SyntaxError: Export named 'cleanup' not found" and the job goes stuck. Those files were outside the allowed list. They are now allowed for the stub-only edit above.
- Escalated: tier (attempt 4, Top/opus, per the retry ladder). Also consider: should the job code be robust when the project's @testing-library/react lacks cleanup? Real @testing-library/react always exports cleanup, so the stub fix is the expected path; do not add special-casing unless needed.
