## M63zza — In the red stage a failing unit-test run is called a success and the worker is told to send finish, and the repeat guard ignores run timings, so a worker no longer re-runs the same failing test until its turns run out

Status: DONE

### Outcome

FR147 (AC145 test part). Fix loop round 1's fix (FR137 step 4; round labels restarted at 1 per FR137 as amended 2026-11-07). Run 2026-11-07T20-44-47-033Z-1ouptl, diagnosis `.harness/evidence/e2e/2026-11-07T20-44-47-033Z-1ouptl/diagnosis.md`, its proposed fix parts 1 and 2 (part 3 optional, not included). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Signals: none (one subsystem, the server jobs module C16: the task attempt loop in server/src/jobs/jobs.ts around lines 2847-3016 (red-stage opening message ~2848, check action ~2935-2950, isError/outcome ~2985) and detectLoop/samePair in server/src/jobs/loopGuards.ts; tests beside server/src/jobs/loopGuards.test.ts and the red/green job tests in server/src/http/jobsRedGreen.test.ts; 2 production files, 2 test files; 1-2 worker tasks; one outcome). Part 1: while stage === "red", a check action that runs the unit tests (check "unit", or a command matching the task's unit_test_command) and exits non-zero keeps its output and gains the sentence "This is the red stage: the test failing now is what is wanted. Send {"action":"finish","summary"} to have the red stage checked and move on to the green stage, where you write the code."; that turn is not an error turn for the loop guards; the red-stage opening message gains "When your test fails because the code is missing, send finish."; red is still checked only on finish. Part 2: detectLoop compares results with run timings removed (bracketed ms/s figures like [0.41ms], [25.00ms], [1.20s], and 0m 0.010s style figures), in samePair and the same-error check; feedback text sent to the model is unchanged; thresholds unchanged. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature 9c1d0154, job ccb172d3) are moved aside and the test server is restarted on this code.

Owns: FR147. Traces to: FR147, AC145, FR68, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zza.md — RECORDED: C16, C9, C4 (context) observed, 5 of 8 files attributed, 1 edge; 1 claim mismatch (C9 observed not claimed: uncommitted server/scripts/e2e-runner-package.test.ts, tagged M63zx).

### Acceptance Criteria

- [x] **M63zza-AC1**: A job test shows: in a red-stage attempt, a worker that writes a failing test and then runs the unit check (both the check "unit" form and a command running the task's unit test command) gets feedback holding the red-stage "send finish" sentence, the turn is not counted as an error turn, and a following finish passes red and moves to green; the red-stage opening message holds "When your test fails because the code is missing, send finish." (AC145 (a), FR147 (1)).
- [x] **M63zza-AC2**: A job test shows a failing unit check in the green stage gets no red-stage note and is still an error turn (AC145 (a), FR147 (1), (3)).
- [x] **M63zza-AC3**: Unit tests beside loopGuards.test.ts show: 4 turns with the same action whose results differ only in timing figures ([0.41ms], [25.00ms], 0m 0.010s) trigger repeat; 3 such error turns trigger same_error; results that differ in more than timings still do not trigger (AC145 (b), FR147 (2)).
- [x] **M63zza-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests pass with counts recorded (AC145, FR147 (3), FR137).

### Baseline

f15a82d8277689c2a020c6901c52a265707b1ed7 on m63zza-red-finish-loop-timings

### Evidence

- M63zza-AC1: server/src/http/jobsRedGreen.test.ts 'M63zza-AC1: red stage, check form: ...' and 'M63zza-AC1: red stage, command form: ...' (opening sentence in first worker request; 'exited 1' plus red-stage note in feedback of 3 failing unit checks; no loop_guard event; one red check on finish; green stage request after); verifier .harness/evidence/M63zza-T1-verifier.log.
- M63zza-AC2: server/src/http/jobsRedGreen.test.ts 'M63zza-AC2: green stage: ...' (no 'This is the red stage' in feedback; loop_guard event detail holds same_error); verifier .harness/evidence/M63zza-T1-verifier.log.
- M63zza-AC3: server/src/jobs/loopGuards.test.ts 'M63zza-AC3 (a)' repeat on [0.41ms]/[25.00ms]/0m 0.010s/[1.20s]-only differences, '(b)' same_error on 3 timing-only error turns, '(c)' null when results differ beyond timings; verifier .harness/evidence/M63zza-T2-verifier.log.
- M63zza-AC4: git diff f15a82d8 -- '*.test.ts': additions only, 0 removed expect lines (both verifiers); jobsRedGreen.test.ts 12 pass 0 fail, loopGuards.test.ts 9 pass 0 fail, bun run typecheck exit 0 (verifier runs).
- Tasks: T1 (Mid/sonnet, ORDINARY_IMPLEMENTATION: attempt loop change plus job tests), attempt 3 PASS, verifier PASS, 039e3ec7. T2 (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS, verifier PASS, d2da0483.

### Validation

- `cd server && bun test src/jobs/loopGuards.test.ts src/http/jobsRedGreen.test.ts && bun run typecheck` -> loopGuards 9 pass 0 fail, jobsRedGreen 12 pass 0 fail, tsc exit 0 (verifier runs); reviewer runs once. Artifacts: .harness/evidence/M63zza-T1-worker.log, M63zza-T1-verifier.log, M63zza-T2-worker.log, M63zza-T2-verifier.log.

### Review

- Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_MID; diff f15a82d8..c4877ebd). AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran loopGuards.test.ts + jobsRedGreen.test.ts 21 pass 0 fail, typecheck exit 0; test diff additions only. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 by the FR141 driver's plan-fix session (run 2026-11-07T20-44-47-033Z-1ouptl, fix loop round 1 under the owner's 2026-11-07 FR137 amendment of at least 5 more rounds). 4 criteria; shape OK (behaviour reached through the task attempt loop's feedback); signals none; one outcome, not split.
- Seen in the diagnosis, not this milestone's work: the red test built its page path with '..' from a test file at the project root (diagnosis part 3, optional prompt note, left out); the worker asked for a needless package (fs-extra) and the runner allowed it.
- Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (this run's leftovers: feature 9c1d0154, job ccb172d3); test server started on HEAD; re-run the same test feature live as round 1.
- milestones.md is ~3450 lines, past the ~400-line archiving threshold; not archived this phase (no settled milestone moved) - the next phase should archive older settled milestones per milestones-template.md.

