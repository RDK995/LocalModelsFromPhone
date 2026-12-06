# M63zzzzzza cycle 1 review

Acceptance Criterion: M63zzzzzza-AC1 (screen rule)
Implementation Evidence: server/src/jobs/screenKit.ts needsScreen (UI_WORDS, NEGATION_WINDOW=3, .tsx/.html files and text mentions); pure, no I/O
Test Evidence: server/src/jobs/screenKit.test.ts (front-end-screen/list-screen true, word-count false, button/form jobs, .tsx/.html files, 15 saved word-count plans false); re-run 45/0 group 1
Result: PASS

Acceptance Criterion: M63zzzzzza-AC2 (lay-on fresh + existing)
Implementation Evidence: server/src/jobs/screenKitLay.ts layScreenKit; server/src/http/featureRoutes.ts layKitOrStop + call in branchAndFirstJob before job 1
Test Evidence: server/src/http/featureScreenKit.test.ts fresh-project (real install) and owned-project tests; screenKitLay.test.ts merge tests; re-run pass
Result: PASS

Acceptance Criterion: M63zzzzzza-AC3 (left alone)
Implementation Evidence: screenKitLay.ts marker check / kept list / install failure; featureRoutes.ts screen_kit_present/file_kept/failed events, 409 + stopped
Test Evidence: featureScreenKit.test.ts second-feature, own App.tsx bytes, failing install, word-count tests; re-run pass
Result: PASS

Acceptance Criterion: M63zzzzzza-AC4 (no expect change, no prompt/schema, typecheck, groups)
Implementation Evidence: git diff e168c1f2 cba2dfc3 --stat: only 3 new test files, no prompt/schema/kits files
Test Evidence: review re-run groups 45/0, 25/0, 177/0, typecheck exit 0 (.harness/evidence/M63zzzzzza-review.log)
Result: PASS

Severity: OPTIONAL
Problem: when a project's tsconfig has its own different jsx but lacks DOM in lib, mergeTsconfig still rewrites the file (adds DOM) yet returns kept=true, so the route emits screen_kit_file_kept saying tsconfig.json "was kept as it is and not overwritten" although it was changed.
Evidence: server/src/jobs/screenKitLay.ts mergeTsconfig (kept=true on jsx mismatch, file still written); server/src/http/featureRoutes.ts layKitOrStop kept() detail text
Why it matters: the feature event misstates what the server did to the owner's file.
Suggested correction: either leave tsconfig untouched whenever it is reported kept, or emit a distinct detail ("DOM added; your own jsx setting kept") for the partial-merge case, with a unit test for jsx:"preserve" + lib:["ES2022"].

Severity: IMPORTANT
Problem: whole-suite run (492 server test files, 62 groups of 8, foreground-equivalent, scripts/e2e-runner-package.test.ts excluded as untracked) has 5 failing groups / 20 failing tests. src/http/jobsDelete.test.ts M51zzzi-AC4 fails at HEAD twice (in-suite and isolated) but passed in an isolated run at Baseline e168c1f2: a rest job gained a queue "waiting_to_start ... is interrupted" event (jobsDelete.test.ts:280).
Evidence: .harness/evidence/M63zzzzzza-review.log sections "FULL SUITE", "HEAD isolated rerun", "BASELINE e168c1f2 isolated rerun"
Why it matters: either a regression or a timing flake; unexplained, a suite failure that appeared only on this branch cannot be passed.
Suggested correction: re-run jobsDelete.test.ts several times at HEAD and Baseline; if HEAD-only, find the cause (the diff touches featureRoutes.ts/featureStore.ts/jobRoutes.ts, not the queue) and fix; if flaky at Baseline too, record it as a pre-existing flake in Follow-ups with the evidence.

Severity: IMPORTANT
Problem: pre-existing full-suite failures, reproduced identically at Baseline e168c1f2 (so not caused by this milestone): scripts/e2e-runner-busy.test.ts (2, M63zk-AC4), src/http/jobsRedScenariosClash.test.ts (3, FR200 (2)), src/http/jobsRedOutOfTaskWarning.test.ts (1, TypeError ctx.tree at src/jobs/jobs.ts:5190), src/http/jobsRedScenariosClashWorkerRuns.test.ts (1 timeout + unhandled error at :449). Also failing in-suite, not baseline-checked: scripts/e2e-driver-practice.test.ts (6) and the red* group incl. src/jobs/redTaskFileImport.test.ts:24.
Evidence: .harness/evidence/M63zzzzzza-review.log
Why it matters: the suite is red on main's line; later regressions in these files would be invisible.
Suggested correction: not a change to this milestone's code; record these failures in Follow-ups (or a follow-up milestone) with the baseline evidence, and owner decides on fixing them.

Verdict: CHANGES REQUIRED (2 IMPORTANT, 1 OPTIONAL). Validation re-run: groups 45/0, 25/0, 177/0, typecheck 0.
