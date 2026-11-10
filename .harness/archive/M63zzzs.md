## M63zzzs — A red-stage test whose file path climbs above the project is corrected by the server, or turned down with a plain reason, before it is locked

Status: DONE

### Outcome

FR189 (AC188). Fix loop round 4's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T02-21-40-896Z-i35hy6, diagnosis `.harness/evidence/e2e/2026-11-10T02-21-40-896Z-i35hy6/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 16812996 task 1 (add vite.config.ts and index.html) had a red test vite.config.test.ts at the project root reading `resolve(import.meta.dir, '..', 'vite.config.ts')` and `resolve(import.meta.dir, '..', 'index.html')`; '..' points above the project, so every run failed with ENOENT on /Users/ryankenny/.phone-models-test/worktrees/vite.config.ts; redContentCheck (server/src/jobs/redContent.ts, helpers in redTestShape.ts) saw the task file names as plain literals and passed it, checkRedStage (server/src/jobs/taskRedGreen.ts) took any failure as a valid red and the test was locked; about 15 green runs failed the same way, the split was unusable, and the job asked a task_question the unattended runner does not answer. Fix (FR189 (1)-(5)): (1) a pure helper (e.g. climbingPaths / correctClimbingPaths in redTestShape.ts or a new redPaths.ts) finds resolve/join/path.resolve/path.join/posix.* calls whose first argument is import.meta.dir, import.meta.dirname or __dirname and whose other arguments are all string literals (same tokenizer as the other red checks; comments and plain strings ignored), works out the target from posix.dirname(testFile), and when the leading '..' climb above the project root and the left-over path is a task file or exists, removes the extra '..' arguments; redContentCheck returns the rewritten source in result.source (like the missing-import repair) and lists each correction (before/after); paths that stay inside the project are unchanged; (2) a climbing path matching no task file and no existing file is turned down with a plain reason naming the test file, the path, that it is outside the project, and the form to use; (3) checkRedStage writes the corrected source back when (1) changed it, and jobs.ts records red_test_paths_corrected (task number, test file, each before/after) with one plain feedback sentence, beside red_test_imports_added (~jobs.ts:3950); (4) in checkRedStage, a failing unit run whose only failures are ENOENT on absolute paths outside the worktree is not a valid red and is sent back with a plain reason; other failures or an in-worktree ENOENT stay a valid red; (5) tests: run i35hy6's root-level test corrected to `resolve(import.meta.dir, 'vite.config.ts')`, the same test in src/ unchanged, a climbing path to an unknown file turned down, out-of-worktree-ENOENT-only red not accepted while in-worktree ENOENT is, and through the job API a red/green job whose red test climbs gets the corrected locked test and the event. Unchanged (FR189 (6)): prompts, other red gate checks (FR181-FR183, FR185), FR184/FR188 set-up, the check menu, the Python path, tests whose paths stay inside the project; the red replay keeps its score and the plan replay every accepted id; the side issue (job ending on a task question) is not taken. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzq detail to .harness/archive/ (Cheap); T1 climbing-path helper, correction and turn-down in redContentCheck with unit tests (e.g. new src/jobs/redClimbingPaths.test.ts) (Mid); T2 checkRedStage write-back and out-of-worktree ENOENT safety net with tests (e.g. appended new cases in a new src/jobs/taskRedGreenClimbing.test.ts) (Mid); T3 jobs.ts event and feedback with a job-API test (e.g. new src/http/jobsRedClimbingPaths.test.ts) (Mid). Signals: none (production files server/src/jobs/redContent.ts, redTestShape.ts or a new helper file, taskRedGreen.ts, jobs.ts; one outcome: a red test whose path climbs out of the project is never locked as it is). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts` plus the new unit test files; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedCrash.test.ts` plus the new job-API test file; group 3 `bun test src/http/jobsRedGreen.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR189. Traces to: FR189, AC188, FR181, FR182, FR183, FR185, FR186, FR137, FR150, FR70. Depends on: M63zzzr.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzs.md` — RECORDED; 2 claim mismatches: NEW-e2e-runner-tests observed but not claimed (uncommitted server/scripts/e2e-runner-package.test.ts, not this milestone's); C16 has no entry under ## Components (only deviation D-M36-1).

### Acceptance Criteria

- [x] **M63zzzs-AC1**: The red content check, for a test file at the project root using `resolve(import.meta.dir, '..', 'vite.config.ts')` (and join/path.resolve/path.join, import.meta.dirname, __dirname forms) with that file as a task file or existing, returns the source with the extra '..' removed and lists each correction; the same test in src/ is unchanged; the same words in a comment or plain string are ignored; inputs are not mutated (AC188 (a), FR189 (1)).
- [x] **M63zzzs-AC2**: A climbing path whose left-over path is neither a task file nor an existing file is turned down with a plain reason naming the test file, the path as written, that it is outside the project, and the form to use (AC188 (b), FR189 (2)).
- [x] **M63zzzs-AC3**: The red stage writes the corrected test back before lint and the unit run, and a red run whose only failures are ENOENT on absolute paths outside the worktree is not accepted as red and comes back with a plain reason, while a run with an in-worktree ENOENT or other failures is still a valid red; through the job API a red/green job whose red test climbs records red_test_paths_corrected with the before/after paths, the worker feedback says so, and the locked test has the corrected path (AC188 (c), (d), FR189 (3), (4), (5)).
- [x] **M63zzzs-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the other red gate checks and the Python path unchanged; the red replay keeps its score and the plan replay every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC188 (e), FR189 (6)).

### Baseline

98c058daba49b0dc566175ae25d1bec7fb0a7daf on m63zzzs-red-climbing-paths

### Evidence

- M63zzzs-AC1: T1 commit c283d678; server/src/jobs/redClimbingPaths.test.ts (8 call forms corrected, exists-not-task-file, src/ unchanged, comment/string ignored, inputs not mutated); .harness/evidence/M63zzzs-T1-verifier.log
- M63zzzs-AC2: T1 commit c283d678; server/src/jobs/redClimbingPaths.test.ts turn-down test (Red stage: reason names file, call as written, outside the project, suggested form); .harness/evidence/M63zzzs-T1-verifier.log
- M63zzzs-AC3: T2 commit 7879af9c; server/src/jobs/taskRedGreenClimbing.test.ts (on-disk correction before run, outside-only ENOENT turned down, in-worktree ENOENT and mixed failure stay valid red); .harness/evidence/M63zzzs-T2-verifier.log
- M63zzzs-AC3: T3 commit 7a0b6903; server/src/http/jobsRedClimbingPaths.test.ts (locked corrected test, red_test_paths_corrected event before/after, feedback sentence); .harness/evidence/M63zzzs-T3-verifier.log
- M63zzzs-AC4: Verifiers T1-T3: git diff HEAD -- 'server/src/**/*.test.ts' empty at each task (no existing test file changed; no made-up model answer edits); planReplay+redReplay 16 pass at each task; typecheck exit 0; no prompt text changed (T3 feedback is a conditional suffix). Full milestone groups to be re-run by the reviewer.
- Tasks: T0 archive M63zzzq (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS, 44a1b6d8. T1 climbing-path correction/turn-down (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, c283d678. T2 red-stage write-back + out-of-worktree ENOENT net (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, 7879af9c. T3 event + feedback + job-API test (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, 7a0b6903.

### Validation

- `cd server && bun test src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redPathsDetail.test.ts` (reviewer runs once, each in the foreground)
- `cd server && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedClimbingPaths.test.ts` (reviewer runs once, each in the foreground)
- `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` (reviewer runs once, each in the foreground)
- `cd server && bun run typecheck` (reviewer runs once, each in the foreground)

### Review

- Cycle 1: PASS — harness:reviewer, tier Mid, model sonnet (ORDINARY_IMPLEMENTATION), range 98c058da..40e1d7e9, 2026-11-10. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer validation: group 1 190/0, group 2 33/0, group 3 31/0 (planReplay, redReplay included), typecheck clean; test-file diff from baseline additions only (4 new files, 443 insertions). Log `.harness/evidence/M63zzzs-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 4 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T02-21-40-896Z-i35hy6, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): only calls whose first argument is the test's own folder and whose other arguments are all string literals are corrected; the left-over path must be a task file or exist; the safety net applies only when every failure is ENOENT outside the worktree.
- Seen in the run, not the cause: the task split was unusable and the job asked a task_question the unattended runner does not answer; left for its own plan.
- Process note: T3's worker wrote the implementation before its tests (red not observed); verifier reasoned from code that the event and feedback assertions depend only on the new jobs.ts lines.
- T3 scope note: the feedback sentence reaches the model only when the red stage passes after a correction; when the corrected test fails red for another reason only the failure reason is sent (as with imports-added); the event is still recorded.
- T2 note: the out-of-worktree ENOENT safety net recognises only bun's ENOENT message format; pytest output is unaffected (returns null).

