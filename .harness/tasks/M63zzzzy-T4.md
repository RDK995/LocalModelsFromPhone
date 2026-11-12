TASK M63zzzzy-T4 (fix cycle 1, finding 2 IMPORTANT; tier Top, model opus, reason_code DIFFICULT_CONCURRENCY: no-behaviour-change extraction from the fresh-retry package/preload restore path (worktree lifecycle across task_retry_fresh) so the r61via slip becomes replayable)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzy-fix1-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzy-gate-corpus-red-done is checked out). Task T3 (committed just before you) already added red "locking" cases and possibly a new module under server/src/jobs/; build on the current tree.

Goal:
Make the corpus case for run r61via's known slip actually show the slip: after a fresh retry (task_retry_fresh), the server must put the screen-test matcher preload back when it restores the allowed packages. Today the case server/fixtures/gate-corpus/cases/red-slip-r61via-matcher-preload.json only replays which preload a test needs (usesJestDomMatchers/needsDomTestPreload), which was already right in the run, so it passes identically on slipping and fixed code. Pull the decision "after restoring packages following a fresh retry, which test set-up/preload files must be (re)written" out of the private restore path in jobs.ts into an exported pure function with no behaviour change, and replay the r61via case (and any other saved fresh-retry restore event the evidence settles) through it, so that a regression that drops the preload restore makes the case fail.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221: "the preload lost after a fresh retry (runs c5c5u1, r61via)").
- .harness/milestones.md `## M63zzzzy`: criteria M63zzzzy-AC2 and M63zzzzy-AC4 (AC4 as amended allows a pure-function extraction with no behaviour change, explicitly naming "the r61via matcher-preload restore after a fresh retry").
- Review finding: .harness/reviews/M63zzzzy-cycle1.md, second IMPORTANT finding.

Acceptance Criteria:
- In server/src/jobs/jobs.ts: restoreAllowedPackages (about lines 4290-4321, called from workTask ~3517) and setUpAfterInstall (about 4221-4252, called ~3745 and ~4308), with the private preload helpers domPreloadForTest/setJestDomMatchers/setDomTestPreload (~4361-4551). Identify the decision (plain inputs -> which preload/set-up actions to take) and move it into an exported pure function (no I/O, no worktree, no job mutation); the call site(s) do exactly what they did before with its result. Line numbers may have shifted after T3. Exported helpers already in server/src/jobs/domTestPreload.ts may be reused.
- The r61via case: relabel its kind from "repair" to "set-up" (or similar), make it replay the post-retry restore decision through the new function, with its right answer (preload is put back) and label_source from the r61via run's diagnosis.md (verbatim short quote). Its note says what it covers and what it does not. Its old needs-which-preload check may remain as a separate case only if it is clearly labelled as such.
- Demonstrate it detects the slip: temporarily make the new function omit the matcher preload restore (or alter the case's right answer), run gateCorpus.test.ts, confirm it fails naming the r61via case, restore exactly. Report command and failing line.
- Update excluded.md: remove/replace the "r61via re-set" exclusion row if now cased; README.md: short note on the set-up case format.
- Proof of no behaviour change: run, BEFORE your change and AFTER, in the foreground, and report pass/fail counts (must match):
  (three separate foreground calls, at most 3 files each, each with Bash timeout 600000; each must finish before you go on)
  G1: cd server && bun test src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsLadder.test.ts
  G2: cd server && bun test src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsDelete.test.ts
  G3: cd server && bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts
  RUNNING RULE: never set run_in_background; never let a test call be backgrounded; if one group would run longer than ~170 s split it further (1-2 files per call). Do not return until every group has finished and you have read its summary lines. Save your before/after summary lines and the slip-demo output to .harness/evidence/M63zzzzy-T4-worker.log.
  Also run any existing test files directly covering domTestPreload/jest-dom preload set-up (find them with grep for setDomTestPreload|setJestDomPreload|jest-dom under server/src/**/*.test.ts; at most ~8 files per call).

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/domTestPreload.ts, server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/**
- .harness/evidence/e2e/*r61via*/ (diagnosis.md, jobs/*.json; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts (the restore/set-up decision only)
- server/src/jobs/domTestPreload.ts (only to add the exported pure function, if it belongs there)
- server/src/jobs/gateCorpus.test.ts
- server/fixtures/gate-corpus/**

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. No behaviour change at all.
- Do not introduce dependencies.
- Do not weaken tests; no existing test file edited; do not relabel or remove any other case.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/alreadyDoneNeedsRed.test.ts && bun run typecheck
plus the focused groups G1-G3 listed above (each its own foreground call, timeout 600000).

Return:
- Summary
- Files changed
- Tests run (with printed count lines and before/after counts)
- Test result
- Slip-detection demonstration command and output line
- Unresolved issues
