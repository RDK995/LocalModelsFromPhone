## M63zzw — Every test run starts with no project left over from an earlier run of the same feature: the loop moves a leftover aside before the run, and the report names a leftover plainly

Status: DONE

### Outcome

FR168 (AC167). Fix loop round 1's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T19-58-40-104Z-bc9ly9, diagnosis `.harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Test-loop code only. Cause: the runner (server/scripts/e2e-runner.ts run(), ~line 301) always makes the project under the feature's fixed name; the test home's projects.json still held e2e-front-end-screen from an earlier run, so POST /v1/projects answered 409 name_taken and the run failed at 0.3 s with no job and no model call. Leftovers were only moved aside by steps.restart(feature, true) (server/scripts/e2e-driver.ts ~line 398), which the driver core calls after a built fix or on --start-at build; steps.run (~line 315) only checks the test server is up. The server behaved as built. Fix: (1) new optional StepsConfig field testProjectsFile (main() sets testServerPaths(defaultTestHome()).projectsFile, overridable with --test-projects-file); when it lists a project named the feature, steps.run first does stop, status not running, move-aside --project <feature>, start, status running (one helper shared with restart, not a copy), any failure ending the step not finished with the reason and the runner not started; absent field, missing or unreadable file, or no matching name: today's calls (status, then start only when not running). (2) e2e-runner.ts: a 409 with error code name_taken on POST /v1/projects keeps today's reason text and adds "a project with this name was left over from an earlier run; the test server was not cleared" (FAIL line, report reason and summary). Unchanged: restart and when the core calls it, createProject, test-server.ts, the runner's other failures, the app and every prompt. Signals: none (2 production files, server/scripts/e2e-driver.ts and server/scripts/e2e-runner.ts; 2 worker tasks; one outcome). Recon (planning): e2e-driver.test.ts:147 expects run-step calls exactly ["status", "start"] with a config that sets no testProjectsFile, so it keeps passing; e2e-driver.test.ts:386-403 (restart) keep their call lists; e2e-runner-failures.test.ts:295 expects /POST \/v1\/projects was refused with 401/ (kept); no test expects 409 name_taken wording. No existing expect line may change; if building finds one, that is a FR137 stop. New tests beside them (e.g. server/scripts/e2e-driver-leftover.test.ts, server/scripts/e2e-runner-leftover.test.ts). Built red, green, refactor. Focused tests (the new tests plus e2e-driver.test.ts, e2e-driver-core.test.ts, e2e-runner.test.ts, e2e-runner-failures.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR168. Traces to: FR168, AC167, FR137, FR141, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzw.md — RECORDED; 5 of 8 files attributed; components C9 (C4, C16 context only); 2 edges; 2 claim mismatches: C16 claimed but no changed file constitutes C16; C9 observed but not claimed

### Acceptance Criteria

- [x] **M63zzw-AC1**: With the fake test server and a testProjectsFile listing the feature's name, the run step's test-server calls are stop, status, move-aside --project <feature>, start, status, all before the runner starts; called twice for the same feature with no fix in between and the file still listing it, each runner start is preceded by a move-aside; a failing stop, move-aside or start ends the step not finished with the reason and the runner is not started (AC167 (a), (c), FR168 (1)).
- [x] **M63zzw-AC2**: With no testProjectsFile, a missing or unreadable file, or a file not listing the feature, the run step's calls are today's (status, then start only when not running); main() sets testProjectsFile to the test home's projects.json and --test-projects-file overrides it (AC167 (b), FR168 (1)).
- [x] **M63zzw-AC3**: With a stub server, a 409 name_taken on POST /v1/projects gives a FAIL whose runner line, report.md reason and summary keep "POST /v1/projects was refused with 409" and say the project was left over from an earlier run and the test server was not cleared; a 401 there keeps today's wording (AC167 (d), FR168 (2)).
- [x] **M63zzw-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (the new tests, e2e-driver.test.ts, e2e-driver-core.test.ts, e2e-runner.test.ts, e2e-runner-failures.test.ts, in one foreground group) pass with counts recorded (AC167 (e), FR168 (3)).

### Baseline

86aa82ca473a851065499efbf09600dd99b723df on m63zzw-leftover-project-cleared

### Evidence

- T1 (Mid, sonnet, attempt 3, PASS; verifier PASS) commit dc01ec48: `server/scripts/e2e-driver.ts` (testProjectsFile, --test-projects-file, exported paths(), shared restartServer helper used by restart and run), new `server/scripts/e2e-driver-leftover.test.ts`. AC1, AC2: `.harness/evidence/M63zzw-T1-verifier.log`.
- T2 (Cheap, haiku, attempt 1; worker FAIL, verifier FAIL on 7 existing tests only) commit afe99e70: `server/scripts/e2e-runner.ts` call() appends the leftover sentence for POST /v1/projects 409 `error: "name_taken"`; new `server/scripts/e2e-runner-leftover.test.ts` 2/2 pass. Accepted because the same 7 tests fail at baseline 86aa82ca (`.harness/evidence/M63zzw-T2-baseline-verifier.log`). AC3: `.harness/evidence/M63zzw-T2-verifier.log`.
- AC4 not met as literally written (pre-owner-decision): no existing test file changed; typecheck exit 0; driver group 118 pass 0 fail; runner group 11 pass 7 fail (pre-existing).
- T3 (Cheap, verifier only, attempt 1, PASS; validation only, no commit of code). AC4 met under the owner's 2026-11-08 reading ("Ship fix, repair later"), not as literally written: T3 verifier at fbcd459a (.harness/evidence/M63zzw-T3-verifier.log): git diff 86aa82ca -- 'server/scripts/*.test.ts' adds only the two new test files, no changed or removed expect line; typecheck exit 0; driver group 118 pass 0 fail; runner group 11 pass 7 fail, the failing set equal to the 7 baseline names exactly, the 2 new leftover tests pass. The 7 are repaired by M63zzx.

### Validation

- `cd server && bun test scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts && bun run typecheck` -> exit 0, 118 pass, 0 fail.
- `cd server && bun test scripts/e2e-runner-leftover.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts` -> exit 1, 11 pass, 7 fail; at baseline 86aa82ca (clean worktree) the two existing files -> 9 pass, 7 fail, same names.
- T3 verifier at fbcd459a: removed-expect grep no match; `bun run typecheck` exit 0; driver group exit 0, 118 pass 0 fail; runner group exit 1, 11 pass 7 fail, failing set == 7 baseline names (`.harness/evidence/M63zzw-T3-verifier.log`).
- Reviewer's milestone command (under the owner reading, expect exit 1 from the runner part with exactly the 7 named baseline failures): `cd server && bun test scripts/e2e-driver-leftover.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts && bun run typecheck`.

Problem:
M63zzw-AC4 requires the focused tests, including `server/scripts/e2e-runner.test.ts` and `server/scripts/e2e-runner-failures.test.ts`, to pass. Seven of their existing tests fail, and the same seven fail at the baseline commit 86aa82ca before any M63zzw change. The milestone cannot meet AC4 within its scope.

Requirement/milestone affected:
M63zzw-AC4 (AC167 (e), FR168 (3)). AC1-AC3 are built and verified.

Attempts made:
1. T2 worker ran the runner group: 11 pass, 7 fail; rerun of the two existing files alone: 9 pass, 7 fail.
2. T2 verifier re-ran the group (11 pass, 7 fail) and ran the two existing files at 86aa82ca in a clean temporary worktree: 9 pass, 7 fail, the same seven names. Failing: e2e-runner.test.ts M63zj-AC1/AC2/AC3 command line (feature paused: "The checks fix-up (feature checks for job 1) did not fit the expected form 3 times") and M63zj-AC3 run-folder report; e2e-runner-failures.test.ts M63zk-AC1 stuck job, M63zk-AC1 stopped job, M63zk-AC2 stall, M63zk-AC2 refused route (:295), plan guard M63zk-AC2 (ConnectionRefused on the test's own server at 127.0.0.1:65000). Candidate cause, unverified: recent check-menu changes (M63zzu/M63zzv) the stub model does not answer in the expected form.
3. No existing test was edited; nothing outside the milestone was changed.

Remaining issue:
Fixing those seven failures is outside FR168 and was not asked for by this milestone.

Recommended decision:
Plan a separate fix milestone for the seven pre-existing runner-test failures, and let M63zzw go to review now with AC4 read as "no new failures compared with the baseline".


Owner decision:
Owner decision 2026-11-08: question asked, verbatim: "The test loop stopped because a project from an earlier test was still sitting on the test server. We built the fix for that, and its own new tests pass. But one of the finish-line checks says "all the nearby old tests must pass", and 7 of them fail. They were already failing before we changed anything, so we didn't break them. It's like being told to finish painting a room when someone else left a cracked window in it. What should happen?" Owner answer, verbatim: "Ship fix, repair later (Recommended) - "Count this fix as done if it adds no new failures. Review it now, then plan a separate small job to fix the 7 old tests. The test loop can start again sooner."" Effect: M63zzw-AC4 is read as "no changed or removed expect line, typecheck passes, driver group passes, and the runner group has no failures beyond the 7 that fail at baseline 86aa82ca (same names)". A separate fix milestone is to be planned for the 7 pre-existing failures in e2e-runner.test.ts (M63zj-AC1/AC2/AC3 command line, M63zj-AC3 run-folder report) and e2e-runner-failures.test.ts (M63zk-AC1 stuck job, M63zk-AC1 stopped job, M63zk-AC2 stall, M63zk-AC2 refused route, plan guard M63zk-AC2). Status BLOCKED -> IN_PROGRESS; next: milestone review.

### Review

- Cycle 1 (2026-11-08): PASS — reviewer tier Mid, model sonnet, reason REVIEW_FLOOR; diff 86aa82ca..9ddd62a6. AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS (graded under the owner decision of 2026-11-08: runner group 11 pass, 7 fail, exactly the baseline names; driver group 118 pass 0 fail; typecheck exit 0; no existing expect line changed). Findings 0/0/0. No report file (PASS). Log `.harness/evidence/M63zzw-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 1 (FR137 step 4, job-model trial), run 2026-11-08T19-58-40-104Z-bc9ly9, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Not in this milestone (would change an existing test's assertions): moving aside on every run whether or not a leftover is listed (e2e-driver.test.ts:147 expects exactly status then start); it is done only when the test home lists the feature's name.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- Pre-existing failures (verified at baseline 86aa82ca): e2e-runner.test.ts: M63zj-AC1/AC2/AC3 from the command line (feature paused: 'The checks fix-up (feature checks for job 1) did not fit the expected form 3 times'), M63zj-AC3 run folder report (Result FAIL); e2e-runner-failures.test.ts: M63zk-AC1 stuck job (feature.jobs[0] undefined), M63zk-AC1 stopped job (120 s timeout, ConnectionRefused 127.0.0.1:65000), M63zk-AC2 stall, M63zk-AC2 refused route (the 401 test at :295, 'could not reach the server'), plan guard M63zk-AC2 (ConnectionRefused). Not caused by M63zzw; outside its scope; block AC4.
- Archiving check 2026-11-08: milestones.md 3608 lines but every settled milestone except the most recently settled (M63zzn) is already a stub; nothing archivable.
- Coverage gap noted by T1 verifier: AC2's 'unreadable' file is tested as invalid JSON only, not a permissions error (same catch path).
- AC3's printed FAIL line is built from result.reason (e2e-runner.ts ~560); no test captures console output (main not exported).
- Separate fix milestone for the 7 pre-existing runner-test failures planned as M63zzx (owner decision 2026-11-08).
