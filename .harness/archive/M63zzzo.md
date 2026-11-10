## M63zzzo — The red stage's checks no longer turn down a good test because of the server's own package install or a test's title

Status: DONE

### Outcome

FR185 (AC184). Fix loop round 5's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T21-48-31-247Z-c0sinu, diagnosis `.harness/evidence/e2e/2026-11-09T21-48-31-247Z-c0sinu/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 93fdfa37 task 1 (create src/routes/+page.svelte) wrote a good red test src/routes/+page.test.ts (imports ./+page.svelte, renders with owner-allowed @testing-library/svelte); red was turned down twice wrongly: (A) checkRedStage counted package.json and bun.lock from the server's own allowed install as the worker's changes, because jobs.ts (~line 3505) passes only redSetup.files as serverFiles, not manifestFiles, and the reset threw the install away; (B) redTestShape.ts literalCandidate read the title describe('+page.svelte', ...) as the root path +page.svelte and outOfTaskReason forbade it while naming src/routes/+page.svelte as the task's file; the worker then broke its test, the split replies were invalid and the job asked a task_question the unattended runner does not answer. Fix (FR185 (1)-(4)): (1) in jobs.ts the red stage passes the deduplicated whole manifestFiles list as serverFiles to checkRed (after manifestFiles.push(...redSetup.files)); any green-stage file check using only greenSetup.files gets the same list; a worker-changed non-server file is still turned down; (2) in literalCandidate, a literal that is the first argument of describe(/it(/test( is never a candidate, and a literal with no / is not flagged when its base name equals a task file's base name or resolving it next to the test file (resolveSpecifier(testFile, './' + literal)) gives a task file or an existing file; (3) paths that are task files are dropped before outOfTaskReason is built; an all-task list records out_of_task_checker_fault and does not turn red down; (4) unit test on run c0sinu's shape (no out-of-task paths; missing non-task src/lib/other.ts still flagged) and a job-API test (allowed install with a fake install runner, then a red finish changing only the test file passes and keeps package.json/bun.lock changed). Unchanged (FR185 (5)): prompts, FR181/FR183 checks, FR182's specifier and slash-literal rules, FR184's set-up, green checks, loop guard, Python path; existing tests' assertions unchanged.

Owns: FR185. Traces to: FR185, AC184, FR184, FR182, FR118, FR137, FR150, FR70. Depends on: M63zzzn.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzo.md` — RECORDED — 8 of 24 files attributed; components C16, C9 (uncommitted, not claimed), C4 (context only); 1 edge; 2 claim mismatches: C9 test file observed but not claimed; C16 has no entry in architecture.md ## Components (defined only by decision records D-M36-1 onward)

### Acceptance Criteria

- [x] **M63zzzo-AC1**: outOfTaskPaths: a string literal that is the first argument of describe/it/test naming a file, and a literal with no / whose base name equals a task file's base name or that resolves next to the test file to a task file or existing file, is not flagged; run c0sinu's shape (import Page from './+page.svelte' and describe('+page.svelte', ...) in src/routes/+page.test.ts, task file src/routes/+page.svelte) gives []; a read of missing non-task src/lib/other.ts in the same file, and a bare missing non-task vite.config.ts beside a root test, are still flagged; inputs are not mutated (AC184 (a), FR185 (2), (4)).
- [x] **M63zzzo-AC2**: A path that is one of the task's files is never named in the out-of-task rejection; when every flagged path is a task file, red is not turned down for out-of-task paths and an out_of_task_checker_fault event records the dropped paths, not sent to the worker (AC184 (b), FR185 (3)).
- [x] **M63zzzo-AC3**: Through the job API, a red/green job whose task 1 makes an owner-allowed npm install (fake install runner changing package.json and bun.lock) and then finishes red with only the test file changed passes the only-the-test-file check, and package.json/bun.lock are still changed in the worktree after red; a red finish where the worker changed another non-server file is still turned down and reset (AC184 (c), FR185 (1), (4)).
- [x] **M63zzzo-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, FR181/FR183 checks, FR182's specifier and slash-literal rules and FR184's set-up unchanged; the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC184 (d), FR185 (5)).

### Baseline

edd161dba1ae45ffb11de6fc4eeb7bd462fc470e on m63zzzo-red-check-server-install-title

### Evidence

- T0 — archive M63zzzm detail (milestones.md 3884 -> 3837; archive 59 lines): Cheap attempt 1, PASS — orchestrator cmp IDENTICAL (.harness/evidence/M63zzzo-T0-worker.log); commit 458b0e29
- T1 — titles and bare names next to the test are not out-of-task paths (FR185 (2)): Cheap attempt 1, PASS — 114/0, planReplay 5/0, typecheck 0 (.harness/evidence/M63zzzo-T1-verifier.log); commit 85abdc63
- T2 — red check gets the whole manifestFiles list; task files dropped before the out-of-task reason; checker fault event; jobsRedInstall.test.ts (FR185 (1), (3), (4)): Mid attempt 3 FAIL (no test of the all-task fault branch) -> Top attempt 4 PASS — 131/0, 22/0, 43/0, 17/0, typecheck 0; accepted over a strict verifier FAIL limited to two unreachable wiring lines (see Follow-ups) (.harness/evidence/M63zzzo-T2-verifier-a4.log); commit 1e7c152a
- M63zzzo-AC1: server/src/jobs/redTestShape.test.ts describe 'outOfTaskPaths (FR185 (2), AC184(a))' (9 tests: titles incl. .only/.skip/.todo/.each, base-name rule, existing-file-next-to-test rule, c0sinu shape -> [], src/lib/other.ts and root vite.config.ts still flagged, frozen taskFiles, slash literal with task base name still flagged); T1 verifier 114/0 (.harness/evidence/M63zzzo-T1-verifier.log); group 1 131/0 (.harness/evidence/M63zzzo-T2-verifier-a4.log)
- M63zzzo-AC2: server/src/jobs/redTestShape.ts outOfTaskDecision + splitOutOfTaskPaths used by checkRedStage (taskRedGreen.ts:103-106); redTestShape.test.ts 'outOfTaskDecision' (mixed list names only the non-task path, with/without './'; all-task -> reason null + dropped; empty; no mutation) and 'splitOutOfTaskPaths' tests; jobs.ts:3932-3934 pushes out_of_task_checker_fault (job.events only, not worker feedback; code read by verifier); branch unreachable from real inputs (verifier-confirmed) (.harness/evidence/M63zzzo-T2-verifier-a4.log)
- M63zzzo-AC2 (fix cycle 1, Finding 1): server/src/http/jobsOutOfTaskFault.test.ts — checkRedStage carries on with outOfTaskCheckerFault [src/greet.ts] (ok true); job API records out_of_task_checker_fault naming it, no check_failed, nothing sent to the fake model names it; 3/0, with group 1 134/0 (.harness/evidence/M63zzzo-C1-verifier.log); commit 1001f70e
- M63zzzo-AC3: server/src/http/jobsRedInstall.test.ts: allowed npm install via fake installRunner then red finish with only the test file -> red passes, package.json/bun.lock still changed; after the install another changed non-server file src/side.ts -> 'only the test file' rejection and file reset; jobs.ts:3505 passes [...new Set(manifestFiles)]; taskRedGreen.test.ts FR185 (1); group 2 22/0 (.harness/evidence/M63zzzo-T2-verifier-a4.log)
- M63zzzo-AC4: git diff edd161db 1e7c152a -U0 -- '*.test.ts' '*.test.tsx': the only removed line is the redTestShape.test.ts import line widened to add names; no expect line changed or removed; no made-up model answer edits; no hunk in prompts, FR181/FR183 checks, FR182 specifier/slash-literal rules, FR184 set-up (domTestPreload*), green checks; planReplay in group 4 17/0; typecheck 0 (.harness/evidence/M63zzzo-T2-verifier-a4.log)

### Validation

- `cd server && bun test src/http/jobsOutOfTaskFault.test.ts src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts && bun test src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsPackages.test.ts src/http/jobsReactTsconfig.test.ts && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts && bun test src/http/jobsLockfileSync.test.ts src/http/jobsInteractionDeps.test.ts src/jobs/planReplay.test.ts && bun run typecheck` — PASS: 131/0; 22/0; 43/0; 17/0; typecheck 0 (verifier run on T2 attempt 4 tree, committed as 1e7c152a) (.harness/evidence/M63zzzo-T2-verifier-a4.log); fix cycle 1 adds src/http/jobsOutOfTaskFault.test.ts to group 1: 134/0 (.harness/evidence/M63zzzo-C1-verifier.log)

### Review

Cycle 1: CHANGES REQUIRED (SUBSTANTIVE), tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T2 Top in the diff; tier derived from the rule, not stated in the report) — .harness/reviews/M63zzzo-cycle1.md (Finding 1 IMPORTANT: AC2's checker-fault wiring, taskRedGreen.ts:103-106 and jobs.ts:3932-3934, has no test; Finding 2 OPTIONAL: test labels name the wrong criteria); AC1 PASS, AC2 FAIL, AC3 PASS, AC4 PASS; reviewer validation 131/0, 22/0, 43/0, 17/0, typecheck 0 — .harness/evidence/M63zzzo-review.log
Pre-correction: 144e1bc321c9cd146a9c013292f0009aca735918 (taken before any correction was routed)
Corrections (verifier-confirmed, committed):
- M63zzzo-C1 Finding 1: new server/src/http/jobsOutOfTaskFault.test.ts (3 tests): mock.module wraps the real redTestShape and adds the task file src/greet.ts to outOfTaskPaths only for the sentinel test file src/oottfault.sentinel.test.ts; checkRedStage gives ok true with outOfTaskCheckerFault [src/greet.ts] and no out-of-task reason; through the job API the job reaches red_passed, events hold out_of_task_checker_fault naming src/greet.ts, no check_failed, and no message sent to the fake model contains the out-of-task wording or the event. Worker showed the tests fail when the taskRedGreen.ts spread or the jobs.ts event push is disabled (restored; production diff empty, verifier-confirmed). Mid sonnet attempt 3, PASS; commit 1001f70e (.harness/evidence/M63zzzo-C1-verifier.log)
- M63zzzo-C2 Finding 2: titles/comment only — jobsRedInstall.test.ts header AC184 (b) -> (c), both it() titles M63zzzo-AC1 -> M63zzzo-AC3; redTestShape.test.ts describe 'outOfTaskDecision (FR185 (3), AC184 (b))'; no expect line touched. Cheap haiku attempt 1, PASS; commit 96755621 (.harness/evidence/M63zzzo-C2-verifier.log)
Cycle-1 validation (verifier, foreground, one process at a time): `bun test src/http/jobsOutOfTaskFault.test.ts` 3/0; `bun test src/http/jobsOutOfTaskFault.test.ts src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts` 134/0; `bun test src/http/jobsRedInstall.test.ts src/jobs/redTestShape.test.ts` 98/0; planReplay 5/0; typecheck exit 0. Groups 2-4 not otherwise re-run (only jobsRedInstall.test.ts titles changed there); the reviewer re-runs.
Correction diff: git diff 144e1bc321c9cd146a9c013292f0009aca735918 HEAD
Files changed by corrections: server/src/http/jobsOutOfTaskFault.test.ts (new), server/src/http/jobsRedInstall.test.ts, server/src/jobs/redTestShape.test.ts (plus .harness/ records). No file outside the findings' scope: Finding 1 asked for a new test file, Finding 2 names the other two. No production file changed.
Cycle 2: PASS (tier Mid, reviewer sonnet, reason MID_ROUTED_TASK_IN_DIFF — corrections C1 Mid, C2 Cheap; diff 144e1bc3..c43dd97e, correction diff only; AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer groups 134/0 and 51/0 incl. planReplay, typecheck 0; full suite not run).

### Review Cycles

1

### Follow-ups

- Planned 2026-11-09 from fix loop round 5 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T21-48-31-247Z-c0sinu, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Fix (3) chosen as: drop task-file paths before the reason; an all-task list is a recorded checker fault (out_of_task_checker_fault), not a turn-down (the diagnosis said log it, not send it to the worker).
- Not taken: a worker's own add_package during red still counts as other changes (existing FR118 behaviour, noted in M63zzzn); its own plan.
- Not taken: the diagnosis's later note - bun test cannot import a .svelte file without a Svelte compile plugin in the preload; FR184's set-up could add a Svelte loader when the test imports @testing-library/svelte or a .svelte file; its own plan. The same e2e test may stop on that once this lands.
- Seen in the run, not the cause: after the wrong rejections the task-split replies were invalid and the job asked a task_question; left for its own plan.
- Still open from M63zzzk: sending a task back to red when the green loop guard fires on an error inside the locked test (its own plan).
- (Resolved in fix cycle 1 by C1, jobsOutOfTaskFault.test.ts, which tests both lines below.) T2 accepted over a strict verifier FAIL: taskRedGreen.ts:105 (setting outOfTaskCheckerFault) and jobs.ts:3932-3934 (the out_of_task_checker_fault event push) have no test, because outOfTaskPaths can never return a task file (verifier-confirmed) and a test-only hook was not wanted; the decision itself is the tested pure outOfTaskDecision.
- outOfTaskDecision also reports dropped task-file paths when the list is mixed and red is turned down, so the out_of_task_checker_fault event is recorded in that case too (beyond AC2's all-task case); the worker is still not told.
- jobsRedInstall.test.ts's 'other non-server file' case has the fake install runner write src/side.ts (the red worker cannot edit non-test files); the worktree diff the red check reads is the same.

