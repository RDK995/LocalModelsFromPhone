## M63zzzzp — A red-stage test that imports the task's own new code file by a wrong path or as the package root is corrected to that file before any other import correction, or sent back naming the exact import to write, so a task is not stuck guessing an import path

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzp.md — RECORDED; component C16 (C4, C7 context only); 34 of 43 files attributed, 2 edges; claim mismatches 3 (job-API test in C4 folder attributed to C16; uncommitted entries outside .harness/ at record time, incl. other runs' fixtures not in this milestone; C4/C7 test-side context only)

### Acceptance Criteria

- [x] **M63zzzzp-AC1**: For task files src/index.ts and package.json and test src/index.test.ts, run 2026-11-12T01-58-38-164Z-twm6jh's specifiers "kit-typescript" and "@kit-typescript" (package name kit-typescript given) and "../index" are each rewritten to "./index" through redContentCheck, with one importsCorrected entry each (AC211 (a), FR212 (1)).
- [x] **M63zzzzp-AC2**: The run's aaba10c9 t1-a3 red test (import { countWords } from "../index") with existing-file inputs holding src/countWords.ts exporting countWords is rewritten to "./index", not "./countWords", and passes the content check (reason null) (AC211 (b), FR212 (1)).
- [x] **M63zzzzp-AC3**: No rewrite when two task code files share the base name, when the specifier names an existing file, or for a bare package name without the package-name input; FR211's existing tests (t0-a2 to ../src/word-counter.ts, t1-a1 turned down) still pass (AC211 (c), FR212 (1), (3)).
- [x] **M63zzzzp-AC4**: A test whose unresolved import matches no task code file, with one importable task code file, is turned down with the new reason naming the import and the right specifier followed by the usesNoTaskFileReason text; usesNoTaskFileReason's output is unchanged (AC211 (d), FR212 (2)).
- [x] **M63zzzzp-AC5**: A job-API test (red stage through checkRedStage in a git worktree with a package.json name) whose red test imports from the package name ends with "./index" in the test file and one red_test_paths_corrected event naming the before and after specifiers (AC211 (e), FR212 (1)).
- [x] **M63zzzzp-AC6**: git diff of existing test files from Baseline shows no changed or removed expect line; schemas and prompts unchanged; run 2026-11-12T01-58-38-164Z-twm6jh red-test and plan-reply fixtures committed (aaba10c9 t1-a3 labelled good in labels.json if the fixed check accepts it); the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC211, FR212 (3), (4)).

### Baseline

b30595188beb70672cabd1fd6e1388342ffd3cdd on m63zzzzp-task-file-import-first

### Evidence

- T0 — archive M63zzzzl-M63zzzzn detail to .harness/archive/ (milestones.md 4362 -> 4191 lines with this milestone's edits): Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: three archives sha256-equal to HEAD sections 75/63/72 lines; 12-line stubs in M63zzzzk format; only those sections changed); commit e2400f12; .harness/evidence/M63zzzzp-T0-verifier.log
- T1 — FR212 (1) task-file import rewrite before correctMissingImports (new redTaskFileImport.ts, optional packageName input) and FR212 (2) named send-back in redContentCheck; new src/jobs/redTaskFileImport.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: 186/0, 64/0, 48/0 incl. every existing test asserting the 'does not use' reason, replays 20/0, typecheck 0; only added exports in redTestShape.ts/redMissingImport.ts; tests weakened NO; red-first not checkable); commit 7dff8a3e; .harness/evidence/M63zzzzp-T1-verifier.log
- T1b — tests: importsCorrected order (task-file first) and the rewritten specifier not offered to correctMissingImports: Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: 30/0, replays 16/0, typecheck 0; append-only 33/0); commit 23d617a9; .harness/evidence/M63zzzzp-T1b-verifier.log; re-verified on committed HEAD 5cc14846 (continuation 1): 30/0, replays 16/0, typecheck 0, append-only +33/-0, only redTaskFileImport.test.ts, tests weakened NO, PASS — .harness/evidence/M63zzzzp-T1b-verifier-recheck.log
- T2 — checkRedStage passes the worktree package.json name as packageName; new job-API test src/http/jobsRedTaskFileImport.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: 46/0, replays 20/0, typecheck 0; exactly one red_test_paths_corrected event asserted; tests weakened NO; red-first not checkable); commit 5cc14846; .harness/evidence/M63zzzzp-T2-verifier.log; re-verified on committed HEAD 5cc14846 (continuation 1; first verification ran on an uncommitted tree): 46/0, replays 20/0 (score lines unchanged), typecheck 0, files taskRedGreen.ts + new jobsRedTaskFileImport.test.ts only, tests weakened NO, PASS; packageNameOf missing/invalid/non-string branches untested (Follow-ups) — .harness/evidence/M63zzzzp-T2-verifier-recheck.log
- M63zzzzp-AC1: src/jobs/redTaskFileImport.test.ts AC1 it.each: "kit-typescript", "@kit-typescript" (packageName kit-typescript), "../index" each -> "./index" with one importsCorrected entry; passing (T1 verifier 186/0) — .harness/evidence/M63zzzzp-T1-verifier.log
- M63zzzzp-AC2: src/jobs/redTaskFileImport.test.ts AC2: fixture twm6jh aaba10c9 t1-a3 with existingFiles src/countWords.ts exporting countWords -> importsCorrected exactly [../index -> ./index], no ./countWords, reason null — .harness/evidence/M63zzzzp-T1-verifier.log; T1b: rewritten specifier not offered to correctMissingImports, order task-file first — .harness/evidence/M63zzzzp-T1b-verifier.log
- M63zzzzp-AC3: src/jobs/redTaskFileImport.test.ts AC3: no rewrite for two same-base-name task files, an existing file, and kit-typescript without packageName; src/jobs/redMissingImport.test.ts (FR211) unchanged and passing in the same 186/0 group — .harness/evidence/M63zzzzp-T1-verifier.log
- M63zzzzp-AC4: src/jobs/redTaskFileImport.test.ts AC4: ./util with task src/greet.ts turned down with full string 'Red stage: src/greet.test.ts imports "./util", which is not src/greet.ts; import it as "./greet". ' + usesNoTaskFileReason text; literal usesNoTaskFileReason text asserted; existing reason-asserting tests (redTestShape, redTestShapeBareName, redContentBareName, taskRedGreen, jobsRedTestShape, jobsRedBareName, jobsUntestableSendBack, jobsRedGatePython, jobsScenarioReview) all pass unchanged — .harness/evidence/M63zzzzp-T1-verifier.log
- M63zzzzp-AC5: src/http/jobsRedTaskFileImport.test.ts: job-API red stage in a git worktree with package.json name kit-typescript; test file ends with from "./index"; exactly one red_test_paths_corrected event 'task 1: src/index.test.ts: "kit-typescript" -> "./index"'; 46/0 — .harness/evidence/M63zzzzp-T2-verifier.log; recheck on committed HEAD 46/0 — .harness/evidence/M63zzzzp-T2-verifier-recheck.log
- M63zzzzp-AC6: git diff b3059518..5cc14846 -- server: 7 files, +464/-10; no existing test file changed (only new test files and an append to the new redTaskFileImport.test.ts); no prompt or schema file changed | Replay scores: before (b3059518, T1 worker log) 'red tests: good accepted 33 of 37, fake turned down 5 of 5, unlabelled accepted 40 of 66, 3 context incomplete'; after (5cc14846, T1/T2/T1b verifiers) 'red tests: good accepted 33 of 37, fake turned down 5 of 5, unlabelled accepted 42 of 65, 4 context incomplete'; plan replay 'accepted 40 of 158, 113 context incomplete' unchanged; redReplay/redReplayCertain/planReplay 20/0 | twm6jh red-test and plan-reply fixtures committed at planning (b3059518); aaba10c9 t1-a3 NOT labelled good: the replay reports it 'context incomplete' (fixture missing 'files committed by earlier tasks'; with unknown files assumed existing, ../index resolves), so the replay's fixed check does not accept it; the direct check with existing files does (AC2) | Typecheck exit 0 (T1, T2, T1b verifiers); focused groups: 186/0 (8 files), 64/0 (5), 48/0 (6), 46/0 (5), 30/0 (2), replays 20/0

### Validation

- `cd server && bun test src/jobs/redTaskFileImport.test.ts src/jobs/redMissingImport.test.ts src/jobs/redTestShape.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redContentBareName.test.ts src/jobs/redContent.test.ts`
- `cd server && bun test src/http/jobsRedTaskFileImport.test.ts src/http/jobsRedMissingImport.test.ts src/http/jobsRedEndings.test.ts src/jobs/taskRedGreen.test.ts`
- `cd server && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedBareName.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsScenarioReview.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

Cycle 1 (2026-11-12): PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, whole milestone, diff b3059518..d7c0e0d9; AC1-AC6 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran focused groups 188/0, 31/0, 46/0, replays 20/0 (red replay score line matches Evidence after-line; plan replay unchanged), typecheck 0, no existing test file changed (.harness/evidence/M63zzzzp-review.log).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 6 (FR137 steps 3 and 4), run 2026-11-12T01-58-38-164Z-twm6jh, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 6 criteria; signals none; one outcome.
- Interpretation (recorded): both diagnosis parts taken. Found at planning, not in the diagnosis: the job's events show FR211 (2) rewrote attempt 3's "../index" to "./countWords" (red_test_paths_corrected at 2026-11-12T02:35:50.941Z), so the task-file rewrite runs before correctMissingImports and its rewrites are not offered to it. The package name comes from the worktree's package.json through a new optional input (the red replay has no file contents, so only the relative rule applies there). The longer send-back is a new function so usesNoTaskFileReason and its existing tests stay unchanged (FR150). New tests go in new files (e.g. src/jobs/redTaskFileImport.test.ts, src/http/jobsRedTaskFileImport.test.ts), added to the validation commands when written.
- No existing test is expected to need an assertion change: usesNoTaskFileReason is not changed; the FR211 tests' specifiers match no task code file by base name (features/word_count.feature is not importable; AC4's ./word_count vs task file src/greet.ts). If any existing expect line has to change, that is a stop for the owner (the e2e driver's session rule).
- The 2026-11-12T01-58-38-164Z-twm6jh red-test fixtures (aaba10c9 t0-a1, t1-a1, t1-a2, t1-a3) and plan-reply fixtures (aaba10c9 plan-1, split-1, split-2) are committed with this plan; labels.json is changed in the build (labelling t1-a3 good now would fail the replay gate before the fix).
- Size at pick-up (2026-11-12): 6 acceptance criteria (6-7: run it, size noted); shape: AC5 exercises the job API red stage (checkRedStage in a git worktree); operational-complexity signals: none.
- Interpretation (recorded at build): FR212 (2)'s 'relative or bare non-package import' is applied only to relative specifiers (./, ../, ., ..) and bare specifiers equal to the package name or @name; other bare specifiers (dependencies, built-ins) never get the named reason, to keep it certain.
- Interpretation (recorded at build): AC6's 'labelled good if the fixed check accepts it' — the red replay reports twm6jh aaba10c9 t1-a3 'context incomplete' (no earlier-task files in the fixture), so it was not added to labels.json; the direct check with existing files accepts it (AC2 test). labels.json and known-wrong.json unchanged.
- T1 noted two unlabelled src/main.test.tsx replay fixtures newly accepted because ../App is now rewritten to ./App (ids not identified); no labelled result changed.
- No direct unit test of checkRedStage's package.json fallbacks (missing/invalid/non-string name -> undefined); covered only by code reading and the AC5 job-API test.
