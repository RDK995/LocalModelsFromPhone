## M63zzzzr — The red check turns down a red run when any failing test reads a missing file outside the project, with relative paths resolved against the folder bun test runs in, and names that test and path, so a test that can never pass is rewritten before it is locked

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzr.md — RECORDED; component C16 (C9 uncommitted, not claimed); 6 of 41 files attributed, 0 edges; claim mismatches 1 (uncommitted server/scripts/e2e-runner-package.test.ts citing M63zx, outside this milestone's commits)

### Acceptance Criteria

- [x] **M63zzzzr-AC1**: A relative ENOENT path ('../package.json' and '../x.txt') in bun red output, mixed with genuine failures (an expect failure and a TypeError), with worktree /work is turned down: the helper returns the outside reads with their test names (the next "(fail)" line after each ENOENT) and the reason starts "Red stage:", names the test file, each test name and each path as written, and says the path is outside the project folder (AC213, FR214 (1), (2)).
- [x] **M63zzzzr-AC2**: A relative ENOENT path inside the project ('package.json', 'src/x.txt') mixed with genuine failures is a valid red (helper null); an absolute ENOENT path outside every root mixed with genuine failures is turned down naming its test and path; a path inside either spelling of the root (as given or real path) and a sibling folder with the same prefix behave as FR189 (4) does today (AC213, FR214 (1), (2)).
- [x] **M63zzzzr-AC3**: Run 2026-11-12T08-02-22-353Z-vs5mqp's real red output for job 78026487 task 1 (from the run folder's job JSON, the 12-test run with 5 pass 7 fail) is turned down with a reason naming "package.json start script > package.json contains a start script" and ../package.json (AC213, FR214 (2)).
- [x] **M63zzzzr-AC4**: checkRedStage in a git worktree on a test with a Bun.file("../<name>").json() or readFileSync("../<name>") read plus an assertion failure returns ok false with the new reason and records the run, so nothing is protected; a test with a read of a missing file inside the worktree plus an assertion failure stays ok true; a test whose only failure is an absolute outside read is still turned down with a reason containing "Red stage:", the test file, the path and "outside" (AC213, FR214 (2), (3)).
- [x] **M63zzzzr-AC5**: git diff of existing test files from Baseline shows only the expect lines the owner's one-off OK names changed (server/src/jobs/taskRedGreenClimbing.test.ts "keeps an outside read plus an assertion failure as a valid red", and only the mixed-error and relative-path parts of "is null when another error is mixed in, when nothing failed, or when the path is relative"), each listed by file:line, old -> new, in follow_ups and Evidence; no other expect line changed or removed; prompts and schemas unchanged (AC213, FR214 (4)).
- [x] **M63zzzzr-AC6**: Run 2026-11-12T08-02-22-353Z-vs5mqp red-test and plan-reply fixtures committed; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC213, FR214 (4)).

### Baseline

a4a5bc490273bf0ce3ad78323c6ade568ef2ee66 on m63zzzzr-red-outside-read-any-fail

### Evidence

- T1 — outsideEnoentReads + outsideReadsReason (redCrash.ts) wired into checkRedStage; new src/jobs/redOutsideRead.test.ts; owner-OK'd taskRedGreenClimbing.test.ts change; red-output fixture: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: 119/0, http 21/0, replays 20/0, typecheck 0); commit e2f09238 — .harness/evidence/M63zzzzr-T1-verifier.log
- M63zzzzr-AC1: T1 (e2f09238): src/jobs/redOutsideRead.test.ts 'returns relative outside reads with their test names, mixed with genuine failures' ('../package.json', '../x.txt' with an expect failure and a TypeError, worktree /work; reason starts 'Red stage:', names file, test names, paths, 'outside'); passing (verifier group 1 119/0) — .harness/evidence/M63zzzzr-T1-verifier.log
- M63zzzzr-AC2: T1 (e2f09238): src/jobs/redOutsideRead.test.ts 'is null for a relative path inside the project', 'turns down an absolute path outside every root', 'treats a path inside either spelling of the root ... same-prefix sibling as outside' (/work2 vs /work, /var/w vs /private/var/w); passing (119/0) — .harness/evidence/M63zzzzr-T1-verifier.log
- M63zzzzr-AC3: T1 (e2f09238): src/jobs/redOutsideRead.test.ts 'turns down the real red output of run vs5mqp job 78026487 task 1' on committed fixture server/fixtures/red-outputs/2026-11-12T08-02-22-353Z-vs5mqp__78026487__t0-a1.txt (verifier: byte-for-byte .checks[0].output of the run's job JSON, worker_command bun test src/index.test.ts exit 1, 12 tests 5 pass 7 fail, ENOENT '../package.json' and '(fail) package.json start script > package.json contains a start script'); passing — .harness/evidence/M63zzzzr-T1-verifier.log
- M63zzzzr-AC4: T1 (e2f09238): src/jobs/redOutsideRead.test.ts checkRedStage in a temp git repo: Bun.file('../x').json() + assertion failure -> ok false, new reason, r.runs non-empty; readFileSync('../x') + assertion failure -> ok false; missing file inside worktree + assertion failure -> ok true; absolute outside read only -> ok false with 'Red stage:', file, path, 'outside'; existing taskRedGreenClimbing.test.ts 'turns down a test whose only failure is a read outside the project' unchanged and passing; crash (taskRedGreen.ts:190-191) and broken-runner (193-194) checks precede the new check (203-204) — .harness/evidence/M63zzzzr-T1-verifier.log
- M63zzzzr-AC5: T1 (e2f09238): only owner-OK'd lines changed: server/src/jobs/taskRedGreenClimbing.test.ts:110 title `it("keeps an outside read plus an assertion failure as a valid red"` -> `it("turns down an outside read plus an assertion failure"`; server/src/jobs/taskRedGreenClimbing.test.ts:113 `expect(r.ok).toBe(true);` -> `expect(r.ok).toBe(false);`; added :114 `expect(r.reason).toContain("/tmp/no-such-dir-zzq/gone.txt");` and :115 `expect(r.reason).toContain("outside");`; lines 42 and 44 (outsideEnoentOnly case) unchanged because outsideEnoentOnly is unchanged; no other existing expect line changed or removed (verifier: git diff a4a5bc49 over server/src/jobs/*.test.ts and server/src/http/*.test.ts); prompts and schemas not in the diff — .harness/evidence/M63zzzzr-T1-verifier.log
- M63zzzzr-AC6: vs5mqp red-test (2) and plan-reply (5) fixtures committed in a4a5bc49; T1 red-output fixture committed e2f09238. Replay score lines BEFORE (worker, at a4a5bc49 before the change) and AFTER (worker and verifier) identical: red 'red tests: good accepted 35 of 39, fake turned down 5 of 5, unlabelled accepted 43 of 70, 5 context incomplete'; plan 'accepted 40 of 168, 123 context incomplete' (every accepted id kept; replay group 20/0). Verifier: group 1 (7 files incl. redOutsideRead.test.ts) 119 pass 0 fail; http group 21/0; replays 20/0; typecheck exit 0 — .harness/evidence/M63zzzzr-T1-verifier.log

### Validation

- `cd server && bun test src/jobs/redOutsideRead.test.ts src/jobs/redCrash.test.ts src/jobs/redCrashJest.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redClimbingAlias.test.ts src/jobs/taskRedGreen.test.ts`
- `cd server && bun test src/http/jobsRedCrash.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedGreen.test.ts src/http/jobsFailFirst.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (WHOLE_MILESTONE, a4a5bc49..181abc7b): PASS — tier Mid, model sonnet (MID_ROUTED_TASK_IN_DIFF); AC1-AC6 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran 8 focused files 130/0, typecheck 0, red replay score unchanged — .harness/evidence/M63zzzzr-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 8 (FR137 steps 3 and 4), run 2026-11-12T08-02-22-353Z-vs5mqp, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 6 criteria; signals none; one outcome.
- OWNER OK FOR THIS RUN (owner, 2026-11-12, top session, word for word): "Catch it early (Recommended)" (recorded in run 2026-11-12T08-02-22-353Z-vs5mqp's round log entry, Owner's answer): a one-off OK to change what the existing tests in server/src/jobs/taskRedGreenClimbing.test.ts check where they accept an outside-the-project ENOENT read mixed with real failures, or a relative outside path: "keeps an outside read plus an assertion failure as a valid red" and the outsideEnoentOnly case "is null when another error is mixed in, when nothing failed, or when the path is relative" (only its mixed-error and relative-path parts). Each changed expect line must be listed by file:line, old -> new, in this milestone's follow_ups and Evidence. Any OTHER existing test assertion change is still a stop for the owner.
- Expected changed expect lines (to be confirmed and listed by file:line, old -> new, when built): server/src/jobs/taskRedGreenClimbing.test.ts:113 `expect(r.ok).toBe(true);` -> `expect(r.ok).toBe(false);` (plus reason checks) in "keeps an outside read plus an assertion failure as a valid red" (its title may be renamed to say turned down); taskRedGreenClimbing.test.ts:42 and :44 (mixed-error and relative-path parts of the outsideEnoentOnly case) change only if outsideEnoentOnly itself is changed rather than a new helper added. If the build keeps outsideEnoentOnly unchanged (preferred), lines 42 and 44 stay as they are.
- Interpretation (recorded): diagnosis steps 1 and 2 taken; step 3 (green-stage send-back) not planned, as the owner chose to catch it early. The ENOENT is matched to the next (fail) line because bun prints the error before its fail line (seen in the vs5mqp job JSON). New tests go in a new file (e.g. src/jobs/redOutsideRead.test.ts), added to the validation commands when written. The red replay checks content only (no bun test run), so this runtime rule does not move its score; job 78026487 t0-a1 is not labelled in labels.json at planning.
- The 2026-11-12T08-02-22-353Z-vs5mqp red-test fixtures (373d08a4 t0-a1, 78026487 t0-a1) and plan-reply fixtures (373d08a4 plan-1, plan-2; 78026487 plan-1, split-1, split-2) are committed with this plan.
- Secondary (diagnosis follow-up, not in scope): a plan "file" that is not a path (process.argv) was added to the task files, and a scenario the reviewer failed on every review for checking source text was approved unchanged; worth a separate look if it blocks the next run.
- Changed existing expect lines (owner one-off OK "Catch it early (Recommended)", 2026-11-12): server/src/jobs/taskRedGreenClimbing.test.ts:110 title `it("keeps an outside read plus an assertion failure as a valid red"` -> `it("turns down an outside read plus an assertion failure"`; server/src/jobs/taskRedGreenClimbing.test.ts:113 `expect(r.ok).toBe(true);` -> `expect(r.ok).toBe(false);`; added :114 `expect(r.reason).toContain("/tmp/no-such-dir-zzq/gone.txt");` and :115 `expect(r.reason).toContain("outside");`; lines 42 and 44 (outsideEnoentOnly case) unchanged because outsideEnoentOnly is unchanged; no other existing expect line changed or removed (verifier: git diff a4a5bc49 over server/src/jobs/*.test.ts and server/src/http/*.test.ts).
- Housekeeping: M63zzzzp detail archived unchanged to .harness/archive/M63zzzzp.md (milestones.md 4289 -> 4229 lines; 60-line section body moved, heading/Status/Outcome kept with Detail pointer) by the orchestrator, not a worker task. File stays far above 400 lines because of ~300 archived stubs.
- 6 criteria (size 6-7 band): run as one milestone, one Mid task.
