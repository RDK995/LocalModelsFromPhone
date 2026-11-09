## M63zzzd — A red-stage test file that crashes while loading is sent back instead of locked, and a TypeScript test missing a bun:test import gets it added, so a broken test cannot stall a job

Status: DONE

### Outcome

FR174 (AC173). Fix loop round 3's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T02-15-53-178Z-3xz2oe, diagnosis `.harness/evidence/e2e/2026-11-09T02-15-53-178Z-3xz2oe/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 4f8ed6f5 of e2e-front-end-screen (task 1: index.html, test_file index.test.ts, rule red_green): the red attempt 3 test imported only test and expect from bun:test and called describe; bun test crashed while loading (# Unhandled error between tests / ReferenceError: describe is not defined / 0 pass 1 fail 1 error); checkRedStage (server/src/jobs/taskRedGreen.ts, final `return { ok: true ... }`) accepts any non-zero unit exit, so the crash counted as a good red and jobs.ts (~line 3480) protected the file; green could never pass, the split kept the same test, the worker tried a fake package (bunfig.toml@0.0.0, 404), loop_guard same_error, then a task_question the runner does not answer. Fix (FR174 (1)-(3)) as pure helpers in a small new file beside taskRedGreen.ts (e.g. server/src/jobs/redCrash.ts), wired into checkRedStage, plus one event push in checkRed (server/src/jobs/jobs.ts ~line 3795): (1) after a non-zero unit exit, reject when the bun output has a `# Unhandled error between tests` block whose error line is ReferenceError, TypeError or SyntaxError (not `Export named '...' not found in module`) and ` 0 pass`, or pytest `ERROR collecting`/`error during collection` with NameError, SyntaxError or IndentationError (not ModuleNotFoundError/ImportError); bun `Cannot find module` and a `(fail)` line stay valid red; the reason names the file and error line ("Red stage: <file> crashed before any test ran (<error>). Fix the test file so its tests run and fail on the missing code."), output set, the existing reject path resets and records check_failed so nothing is protected. (2) before the lint, a JS/TS test file with exactly one named bun:test import that calls describe/it/test/expect/beforeEach/afterEach/beforeAll/afterAll/mock/spyOn (not after `.` or a word character) without importing or declaring them gets the names added to that import and is rewritten; RedResult carries the added names and checkRed pushes one red_test_imports_added event (task, file, names); otherwise the file is unchanged byte-for-byte. (3) prompts, green stage, ladder, split, protection after a good red, lint and typecheck rules unchanged. Recon (planning, bun 1.4.0 probed in /tmp): a missing module and a missing export also print `# Unhandled error between tests` with 0 pass, hence the error-kind rule; a TypeError inside a test prints `(fail)`. Every red/green fixture in src/http/jobsRedGreen.test.ts, jobsRefactor.test.ts, jobsStages.test.ts, jobsFailFirst.test.ts, jobsSplitReset.test.ts, jobsRedGreenOldJob.test.ts imports every bun:test name it uses and fails on an assertion or a missing module (MISSING_IMPORT_TEST), so their assertions stay true. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (2 production files plus one new helper file: server/src/jobs/taskRedGreen.ts, server/src/jobs/jobs.ts, a helper beside them; about 2 worker tasks (pure helpers with unit tests including the run's exact bun output; wiring in checkRedStage/checkRed with checkRedStage and job API tests); one outcome: a broken red test is sent back, not locked). New tests beside the existing ones (e.g. server/src/jobs/redCrash.test.ts, additions in server/src/jobs/taskRedGreen.test.ts as new cases, server/src/http/jobsRedCrash.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/taskRedGreen.test.ts, src/http/jobsRedGreen.test.ts, src/http/jobsRefactor.test.ts, src/http/jobsStages.test.ts, src/http/jobsFailFirst.test.ts, src/http/jobsSplitReset.test.ts, src/http/jobsRedGreenOldJob.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR174. Traces to: FR174, AC173, FR118, FR137, FR141, FR150, FR173.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzd.md — RECORDED; 6 of 10 files attributed; components C16; 1 edge; claim mismatches NONE.

### Acceptance Criteria

- [x] **M63zzzd-AC1**: The pure crash helper flags the run's exact bun output (# Unhandled error between tests, ReferenceError: describe is not defined, 0 pass) and a pytest collection NameError, and does not flag bun Cannot find module, bun Export named '...' not found in module, an ordinary (fail) assertion, a TypeError inside a test, or pytest ModuleNotFoundError (AC173 (a), FR174 (1)).
- [x] **M63zzzd-AC2**: checkRedStage on a worktree whose test file calls an undefined name at top level returns ok false with a reason naming the file and the error and the unit run recorded, while a test importing a missing module still returns ok true; the import helper adds describe to import { test, expect } from 'bun:test' when describe is called, leaves a file with nothing missing or without a named bun:test import unchanged, and checkRedStage rewrites such a file and reports the added names (AC173 (b)-(c), FR174 (1)-(2)).
- [x] **M63zzzd-AC3**: Through the job API, a red attempt whose test crashes on load is rejected with check_failed and leaves no protected_tests entry for it, and a red attempt missing only the describe import gets one red_test_imports_added event and is accepted (AC173 (d), FR174 (1)-(3)).
- [x] **M63zzzd-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (in foreground groups of about 8 files) pass with counts recorded (AC173 (e), FR174).

### Baseline

d59c69cd764758479d6ddc30c92b32612127926e on m63zzzd-red-crash-sent-back

### Evidence

- T1 — redCrash.ts pure helpers: Cheap (haiku) attempt 1, PASS; verifier 26/0, typecheck 0; commit bdf9d35d; `.harness/evidence/M63zzzd-T1-verifier.log`.
- T2 — wiring in checkRedStage/checkRed + tests: Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3, PASS; verifier 48/0, 25/0, 3/0, typecheck 0; commit 88e30f29; `.harness/evidence/M63zzzd-T2-verifier.log`.
- AC1: `server/src/jobs/redCrash.test.ts`. AC2: new block in `server/src/jobs/taskRedGreen.test.ts` + redCrash.test.ts import cases. AC3: `server/src/http/jobsRedCrash.test.ts`. AC4: `git diff d59c69cd HEAD -- server` removes no expect line (only the extended bun:test import line in taskRedGreen.test.ts); focused groups and typecheck pass.

### Validation

- `cd server && bun test src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts` (48/0), then `bun test src/http/jobsRefactor.test.ts src/http/jobsStages.test.ts src/http/jobsFailFirst.test.ts src/http/jobsSplitReset.test.ts` (25/0), then `bun test src/http/jobsRedGreenOldJob.test.ts` (3/0), then `bun run typecheck` (exit 0). Run each group in the foreground.

### Review

- Cycle 1: tier Mid, model sonnet, reason_code MILESTONE_REVIEW, diff d59c69cd764758479d6ddc30c92b32612127926e..3b100ec2 (whole milestone). Verdict PASS; AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran the focused groups (48/0, 25/0, 3/0) and typecheck (exit 0); log .harness/evidence/M63zzzd-review.log. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 3 (FR137 step 4, job-model trial), run 2026-11-09T02-15-53-178Z-3xz2oe, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- addMissingBunTestImports counts bun:test names called inside comments or strings as calls (spec regex has no comment/string exclusion); harmless extra import at worst.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
