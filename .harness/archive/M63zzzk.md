## M63zzzk — A red-stage test that never uses the task's code or can never pass is turned down before it is locked, bun:test names imported from the wrong package are moved to the bun:test import, and a red test failing only on a broken bun:test name counts as a crash

Status: DONE

### Outcome

FR181 (AC180). Fix loop round 1's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T17-29-38-313Z-faso38, diagnosis `.harness/evidence/e2e/2026-11-09T17-29-38-313Z-faso38/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 3fd82fa7 task 1 (files src/routes/+page.svelte, test file src/routes/+page.test.ts) passed red on attempt 4 with `import { expect } from 'expect'` and `expect(false).toBe(true)`; bun test failed with `TypeError: expect is not a function` and checkRedStage (server/src/jobs/taskRedGreen.ts) accepted it, so the test was locked; green failed three times on the same error, the loop guard fired, the model asked a task_question the unattended runner does not answer. Fix (FR181 (1)-(5)): (1) checkRedStage takes an optional `taskFiles` input; jobs.ts checkRed (~line 3820) passes task.files. When given and the test file is JS/TS, before the lint and unit run a pure helper (e.g. testUsesTaskFiles(testFile, source, files) in new server/src/jobs/redTestShape.ts) requires an import / require / dynamic import specifier resolving (from the test file's folder, with or without extension, ./ stripped) to one of the task's non-config, non-test files, or a string literal equal to or resolving to its path; else red is turned down: `Red stage: <test file> does not use <files>, so it cannot fail because that code is missing. Import the code under test in the test file.` (2) In the same place, a pure check (e.g. onlyFixedValueChecks(source)): at least one `expect(` and every expect argument a literal (true, false, null, undefined, number, quoted string) turns red down: `Red stage: every check in <test file> compares fixed values, so it can never pass. Check what the task's code does.` Steps (1) and (2) run after the existing changed-file checks and the import fix, and no unit command runs when they turn red down. (3) addMissingBunTestImports (server/src/jobs/redCrash.ts) also moves BUN_TEST_NAMES imported by name from 'expect', 'vitest' or '@jest/globals' into the bun:test named import (a new bun:test import line in the removed import's place when the file has none; the old import line removed when it is left empty, other names kept); moved names are in `added`, so the existing red_test_imports_added event records them; default / namespace imports and today's cases unchanged. (4) A new pure check beside crashBeforeTests (e.g. brokenRunnerNameOnly(output)) returns the error line when bun's output has failures and every failing test's error is `TypeError: <name> is not a function` or `ReferenceError: <name> is not defined` with <name> in BUN_TEST_NAMES; checkRedStage then turns red down with crashReason. Any other failing name is still a valid red. (5) The faso38 attempt-4 test is a fixture in the unit tests (repaired by (3), still turned down by (2)), with an attempt-2/3 style test importing ./+page.svelte passing (1) and (2). Not taken: the diagnosis's fix 5 (send a task back to red when the green loop guard fires on an error inside the locked test), because it changes loop-guard behaviour that existing tests check; recorded as a follow-up. Unchanged: prompts, plan checks, the green stage, the loop guard, the Python red path, crashBeforeTests. Existing tests' assertions unchanged; job-API tests whose made-up red test file does not import the task's file or checks only fixed values may have that made-up answer edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzi detail to .harness/archive/ (Cheap); T1 pure helpers redTestShape.ts and the redCrash.ts import move and runner-name check, with unit tests incl. the faso38 fixture (Cheap); T2 wiring in checkRedStage and jobs.ts checkRed, direct tests in src/jobs/taskRedGreen.test.ts and a new job-API test (e.g. server/src/http/jobsRedTestShape.test.ts) for AC180 (e), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/taskRedGreen.ts, server/src/jobs/redCrash.ts, server/src/jobs/jobs.ts (one argument), new server/src/jobs/redTestShape.ts; one outcome: a red test that cannot work is turned down or repaired before it is locked). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts`; group 3 `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR181. Traces to: FR181, AC180, FR118, FR137, FR150, FR174, FR178, FR180. Depends on: M63zzzj.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzk.md — RECORDED: 10/16 files attributed; C16, C9, C4 (context); 1 edge; 1 claim mismatch (uncommitted C9 test server/scripts/e2e-runner-package.test.ts, others' work)

### Acceptance Criteria

- [x] **M63zzzk-AC1**: Pure helpers: with task files [src/routes/+page.svelte], faso38's attempt-4 test (src/routes/+page.test.ts) is found not to use the task's code and to check only fixed values, a test importing ./+page.svelte (or ../src/greet.ts for src/greet.ts, with and without extension) uses it, a test whose only check is expect(1).toBe(2) or expect(false).toBe(true) is fixed-values-only and one with expect(greet("a")).toBe("A") is not; inputs are not mutated (AC180 (a), (b), FR181 (1), (2), (5)).
- [x] **M63zzzk-AC2**: addMissingBunTestImports moves expect from 'expect', and describe / it from 'vitest' and '@jest/globals', into the bun:test import (adding one when missing), reports them in added, keeps other names in the old import and removes an emptied one; today's cases give byte-for-byte the same result; bun output whose only failures are `TypeError: expect is not a function` is a broken-runner-name crash and `ReferenceError: shout is not defined` is not (AC180 (c), (d), FR181 (3), (4)).
- [x] **M63zzzk-AC3**: checkRedStage given taskFiles turns down the faso38-style test with the new reason and runs no unit command for it, turns down a broken-runner-name failure with crashReason, and accepts a real failing test of the task's code; without taskFiles it behaves as today. Through the job API, a red/green job whose worker writes the faso38-style placeholder records check_failed with the new reason and the test is not locked, and a wrong-package import is recorded by red_test_imports_added (AC180 (a), (e), FR181 (1)-(4)).
- [x] **M63zzzk-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, plan checks, the green stage and the loop guard unchanged; the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC180 (f), FR181 (6)).

### Baseline

7f662a46028dcfd35cba7bd75c886fcc40f6442a on m63zzzk-red-test-shape

### Evidence

- T0 archive M63zzzi: orchestrator bookkeeping (no worker); milestones.md 3830 -> 3777 (65 lines out, 12-line stub in); `.harness/archive/M63zzzi.md` 64 lines.

- T1 pure helpers (server/src/jobs/redTestShape.ts new; redCrash.ts addMissingBunTestImports move + brokenRunnerNameOnly; tests redTestShape.test.ts new, redCrash.test.ts appended): Cheap (haiku) attempt 1 PASS; verifier 76/0, typecheck 0; commit b7450e05; `.harness/evidence/M63zzzk-T1-verifier.log`. AC1, AC2.
- T2 wiring (taskRedGreen.ts checkRedStage taskFiles + shape checks before lint + broken-name crash after crashBeforeTests; jobs.ts checkRed one line `taskFiles: task.files`; taskRedGreen.test.ts appended (two import lines extended); new server/src/http/jobsRedTestShape.test.ts): Mid (sonnet) attempt 3 PASS; verifier groups 76/0, 18/0+26/0, 36/0, typecheck 0; commit edacca9c; `.harness/evidence/M63zzzk-T2-verifier.log`. AC3, AC4.
- Made-up answer edits (owner's class-level OK, assertions unchanged): server/src/http/jobsRedGreen.test.ts:159 `import { shout } from "./shout.ts"` -> `import { shout } from "./greet.ts"`. No other existing test answer changed; no existing expect line changed or removed (verifier).

### Validation

- `cd server && bun test src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts` 76/0; `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts` 18/0; `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts` 26/0; `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts` 36/0; `bun run typecheck` 0. Group 2 split in two to stay in the foreground. Artifact `.harness/evidence/M63zzzk-T2-verifier.log`. Reviewer reruns.

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason ORDINARY_IMPLEMENTATION, diff 7f662a46..b180b7e6, whole milestone. AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer reran groups 76/0, 18/0, 26/0, 36/0 and typecheck 0 (no review log saved).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 1 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T17-29-38-313Z-faso38, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Not taken (follow-up): the diagnosis's fix 5, sending a task back to red (unlock and rewrite the test) when the green loop guard fires on an error whose top frame is inside the locked red test, instead of a task_question the unattended runner cannot answer. It changes loop-guard behaviour that existing tests check, so it needs its own plan.
- Later risk noted by the diagnosis: the run's third approved scenario uses step phrases not in the four-step check menu ("I render the component in {string}", "the page has an element ..."); to be looked at if the run gets past task 1.
- Made-up answer edit note: jobsRedGreen.test.ts:158 comment ("the module it imports is not written yet") now loosely worded after the :159 edit.
- addMissingBunTestImports move does not check whether bun:test already binds a moved name (expect from both bun:test and vitest would be bound twice); outside FR181.
- testUsesTaskFiles scans string literals per line; an apostrophe in a same-line comment can pair with the wrong quote and miss a path.

