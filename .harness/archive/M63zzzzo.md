## M63zzzzo — A red-stage test that imports code under a name that does not exist is corrected to the one existing file that has that code or sent back before it is protected, and an import is never matched to a task file that cannot be imported, so a task is not stuck on a test it can never pass

Status: DONE

### Outcome

FR211 (AC210). Fix loop round 5's fix (FR137 steps 3 and 4). Run 2026-11-11T23-41-14-309Z-7ucvha, diagnosis `.harness/evidence/e2e/2026-11-11T23-41-14-309Z-7ucvha/diagnosis.md` (commit 2f4d4ada), its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job eefe21e4 ("Define word count scenarios") task 2 (files features/word_count.feature, package.json; test features/word_count.test.ts) red test imported ./word_count (features/word_count), which does not exist and no task may create; matchesCandidate in server/src/jobs/redTestShape.ts strips any ending from a task file, so ./word_count matched features/word_count.feature and the out-of-task check never listed it; red passed, the test was protected, every green try failed with "Cannot find module './word_count'" and the worker asked a task question. The task's earlier red test (t0-a2, ../src/word_count.ts) was only warned about under certain_only. Fix (FR211 (1)-(3)): (1) for import specifiers, ending-stripped matching against task files only for importable endings (.ts .tsx .js .jsx .mjs .cjs plus .svelte .vue .json), in importCandidate and testUsesTaskFiles; (2) redContentCheck rewrites a relative import of a missing module to the one existing committed code file that exports every imported name (new optional existing-file inputs from checkRedStage; new importsCorrected field written back and reported as a red_test_paths_corrected event by jobs.ts); (3) under certain_only an uncorrected relative-import flag is certain and the test is turned down with the FR211 (3) reason naming the exporting files. Non-specifier literals keep FR197's warning. Prompts, schemas, FR189/FR200 corrections, FR185's checker-fault drop, the worker file guard, the protected test, the ladder and the split are unchanged.

Owns: FR211. Traces to: FR211, AC210, FR197, FR181, FR182, FR185, FR186, FR189, FR200, FR137, FR150. Depends on: M63zzzzn.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzo.md — RECORDED; components C16 (C9 observed only via an uncommitted file not in this milestone's diff; C4 context); 36 of 44 files attributed, 1 edge; claim mismatches 2 (that uncommitted C9 file; C16 defined in D-M36-1 not in ## Components)

### Acceptance Criteria

- [x] **M63zzzzo-AC1**: Run 2026-11-11T23-41-14-309Z-7ucvha's eefe21e4 t1-a1 red test (import("./word_count") twice, task files features/word_count.feature and package.json) through redContentCheck with outOfTask certain_only is turned down with the FR211 (3) reason naming ./word_count, both without existing-file inputs and with inputs holding src/word-counter.ts exporting countWords (names read by key cannot be read, so no correction) (AC210 (a), FR211 (1), (3)).
- [x] **M63zzzzo-AC2**: The eefe21e4 t0-a2 red test (import { countWords } from "../src/word_count.ts") with existing-file inputs where only src/word-counter.ts exports countWords is rewritten to ../src/word-counter.ts with one importsCorrected entry and reason null; with two existing files exporting countWords it is turned down naming both; without the inputs it is turned down (AC210 (b), FR211 (2), (3)).
- [x] **M63zzzzo-AC3**: Still matching: ./word_count against task file features/word_count.ts, ./+page.svelte against src/routes/+page.svelte, ./App against src/App.tsx; testUsesTaskFiles is false for a test whose only specifier is ./word_count against task file features/word_count.feature and true when it also reads features/word_count.feature in a string; a non-specifier missing literal is still only a warning under certain_only (AC210 (c), (e), FR211 (1), (3)).
- [x] **M63zzzzo-AC4**: A job-API test (red stage through checkRedStage in a git worktree) whose red test imports a misnamed module that one committed file exports ends with the rewritten import in the test file and one red_test_paths_corrected event naming the before and after specifiers (AC210 (d), FR211 (2)).
- [x] **M63zzzzo-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; schemas and prompts unchanged; run 2026-11-11T23-41-14-309Z-7ucvha red-test fixtures committed and eefe21e4 t0-a2 and t1-a1 added to labels.json as fake with the diagnosis; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC210 (e), FR211 (4), (5)).

### Baseline

c63190359eeada4e848187b473c67fcc8fa628c4 on m63zzzzo-missing-import-red (branched from m63zzzzn-run-together-plan-paths; tree had only others' untracked files and .harness/evidence/e2e changes, none committed). Replay scores before the fix: red tests: good accepted 33 of 37, fake turned down 4 of 4, unlabelled accepted 41 of 64, 2 context incomplete; plan replay: accepted 40 of 155, 110 context incomplete.

### Evidence

- T1 — import specifiers match only importable task files (matchesCandidate specifier flag in importCandidate and testUsesTaskFiles); new redMissingImport.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: packet group 142 pass/0 fail, replays 20 pass/0 fail, scores unchanged from baseline, typecheck 0; files in allowed list; tests weakened NO; red-first not checkable); commit f0c55bc0; .harness/evidence/M63zzzzo-T1-verifier.log
- T2 — missing imported module corrected (existingFiles input, importsCorrected result, redMissingImport.ts) or sent back under certain_only with the FR211 (3) reason: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3: worker FAIL-as-anticipated, verifier FAIL only because 7ucvha eefe21e4 t0-a2 (auto-labelled good) was now turned down (the planned relabel, FR211 (5)); group 1 150 pass/0 fail, typecheck 0, tests weakened NO; worker did not see tests fail first. Accepted after T3's relabel made the replay gate green (T3 verifier).; commit fd035757; .harness/evidence/M63zzzzo-T2-verifier.log
- T3 — run 7ucvha eefe21e4 t0-a2 and t1-a1 labelled fake in labels.json: Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: 34 pass/0 fail, typecheck 0, labels.json +10/-0, red gate green, plan replay accepted id set identical to c6319035); commit 87a47f4a; .harness/evidence/M63zzzzo-T3-verifier.log
- T4 — checkRedStage supplies committed code files (git ls-files) as existingFiles, writes back importsCorrected, jobs.ts red_test_paths_corrected event and feedback; new src/http/jobsRedMissingImport.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3: verifier FAIL (narrow) - all commands exit 0 (46 pass/0 fail, replays 20/0, typecheck 0) but packet's append-only rule broken by a whitespace change to an existing import line of redMissingImport.test.ts; tests weakened NO. Fixed by T4b; committed together.; commit e943bb61; .harness/evidence/M63zzzzo-T4-verifier.log
- T4b — restore the space in redMissingImport.test.ts's redTestShape import (T4 append-only fix): Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: 15 pass/0 fail, typecheck 0, numstat 14/0); commit e943bb61; .harness/evidence/M63zzzzo-T4b-verifier.log
- M63zzzzo-AC1: src/jobs/redMissingImport.test.ts:63 (t1-a1 verbatim fixture text, certain_only, without and with existingFiles src/word-counter.ts: turned down with the FR211 (3) reason naming ./word_count; no importsCorrected) (T2 fd035757) - .harness/evidence/M63zzzzo-T2-verifier.log
- M63zzzzo-AC2: src/jobs/redMissingImport.test.ts:75 (t0-a2 rewritten to ../src/word-counter.ts, one importsCorrected entry, reason null), :82 (two exporting files: turned down naming both), :89 (no existingFiles: turned down), :95 (extensionless -> ../src/word-counter) (T2 fd035757) - .harness/evidence/M63zzzzo-T2-verifier.log
- M63zzzzo-AC3: src/jobs/redMissingImport.test.ts T1 block (./word_count vs features/word_count.ts, ./+page.svelte, ./App vs src/App.tsx still match; testUsesTaskFiles false for only ./word_count vs .feature, true with a string read; outOfTaskPaths flags features/word_count; ./styles.css exact match not flagged) (T1 f0c55bc0) and :127 (non-specifier data/missing.txt only in outOfTaskWarnings, reason null) (T2) - .harness/evidence/M63zzzzo-T1-verifier.log, .harness/evidence/M63zzzzo-T2-verifier.log
- M63zzzzo-AC4: src/http/jobsRedMissingImport.test.ts "AC4: the import is corrected, locked corrected, and one event records it" (git worktree job; worktree src/greet.test.ts reads ./word-counter; exactly one red_test_paths_corrected event detail `task 1: src/greet.test.ts: "./word_count" -> "./word-counter"`; red_passed) and redMissingImport.test.ts importsCorrectedDetail exact text (T4 e943bb61) - .harness/evidence/M63zzzzo-T4-verifier.log
- M63zzzzo-AC5: git diff c6319035..e943bb61: no pre-existing test file modified (0 removed expect lines), no prompt/schema file changed; 7ucvha fixtures committed at c6319035; labels.json +2 fake entries (T3 87a47f4a); replay before: 'red tests: good accepted 33 of 37, fake turned down 4 of 4, unlabelled accepted 41 of 64, 2 context incomplete' / 'accepted 40 of 155, 110 context incomplete'; after: 'red tests: good accepted 32 of 36, fake turned down 5 of 5, unlabelled accepted 40 of 63, 3 context incomplete' / 'accepted 40 of 155, 110 context incomplete' (plan replay accepted id set identical to c6319035; red gate none wrong outside known-wrong.json); typecheck 0; focused groups 142/0, 150/0, 34/0, 46/0, replays 20/0 - .harness/evidence/M63zzzzo-T3-verifier.log, .harness/evidence/M63zzzzo-T4-verifier.log

### Validation

- `cd server && bun test src/jobs/redMissingImport.test.ts src/jobs/redTestShape.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redClimbingAliasReplay.test.ts`
- `cd server && bun test src/http/jobsRedMissingImport.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedClimbingPaths.test.ts src/jobs/taskRedGreen.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

Cycle 1 (2026-11-12): PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, whole milestone, diff c6319035..17fdc21c; AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran focused groups 151/151, 31/31, replays 20/20 (red replay score line matches Evidence after-line), typecheck clean (.harness/evidence/M63zzzzo-review.log).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 5 (FR137 steps 3 and 4), run 2026-11-11T23-41-14-309Z-7ucvha, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 5 criteria; signals none; one outcome.
- Interpretation (recorded): all three diagnosis parts taken; .svelte, .vue and .json kept as importable endings beside IMPORT_EXTENSIONS so component and ./App-style imports that match today still match; no correction when the imported names cannot be read (dynamic import read by key), only the send-back (FR150). New tests go in new files (e.g. src/jobs/redMissingImport.test.ts, src/http/jobsRedMissingImport.test.ts); the job-API test file is added to the validation commands when written.
- No existing test is expected to need an assertion change: the FR197 warning tests use non-specifier literals (readFileSync paths) and their specifiers resolve to task code files; the red replay's only good fixture with a flagged relative import is this run's eefe21e4 t0-a2, which is relabelled fake (it imports a module that does not exist). If any existing expect line has to change, that is a stop for the owner (the e2e driver's session rule).
- The 2026-11-11T23-41-14-309Z-7ucvha red-test fixtures (da59b177 t0-a1, eefe21e4 t0-a2, t1-a1) are committed with this plan; labels.json is changed in the build (labelling them fake now would fail the replay gate before the fix). checkRedStage's write-back condition must include importsCorrected.
- t1-a1 is now 'context incomplete' in the red replay (its fixture lacks earlier tasks' files; the known-files verdict turns it down, the unlisted-files allowance accepts it), so the fake score counts t0-a2 only (fake turned down 5 of 5). Not an error under the gate.
- importsCorrectedFeedback (the model-facing sentence in jobs.ts) has no dedicated test; optional per the T4 packet.
- milestones.md is 4291 lines: 301 of 306 milestones are already archived stubs; the remaining unarchived settled ones (M63zzzzl, M63zzzzm) are small, so archiving now would not bring it near 400. The stub list itself is the size; a different archive layout is a harness decision.
- Implementation 2026-11-12: T1 Mid, T2 Mid, T3 Cheap, T4 Mid, T4b Cheap; no existing test's assertions changed; the 2026-11-08 standing rule was not used.

