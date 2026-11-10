## M63zzzy — A red-stage test that names its task's own file with a "./" path next to it is not turned down as reading a file outside the task

Status: DONE

### Outcome

FR195 (AC194). Fix loop round 5's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T09-50-36-124Z-q4z53o, diagnosis `.harness/evidence/e2e/2026-11-10T09-50-36-124Z-q4z53o/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 0005d750 ("Build the form screen layout and styles") stopped on its first task (files src/App.css, src/App.tsx; test file src/App.test.ts); the red stage turned the test down at 10:15:15 and 10:17:26 with "src/App.test.ts reads App.css, which this task may not create", then the fresh-conversation try (10:18:02) for fixed values, and the worker asked a task question (10:18:15) the runner does not answer. The tests held `const cssPath = "./App.css";` and `vi.mock('./App.css', ...)`, non-specifier literals (SPECIFIER_PREFIX), so literalCandidate (server/src/jobs/redTestShape.ts) read them root-relative as App.css; the FR185 (2) next-to-test fallback runs only for literals with no "/", and splitOutOfTaskPaths (FR185 (3)) compares exactly. Fix (FR195 (1)-(3)): (1) in literalCandidate, a literal starting with "./" or "../" is resolved with resolveSpecifier(testFile, literal) as importCandidate does; not a candidate when that path is the test file, a task file or exists, or when its root-relative reading is a task file or exists; a flagged one is named by its test-folder path (./Other.css in src/App.test.ts is src/Other.css); literals without a leading ./ or ../ are read as before; (2) outOfTaskDecision also drops, as a checker fault (recorded, never sent to the worker), a flagged path whose reading next to the test file (resolveSpecifier(testFile, "./" + path)) is a task file; splitOutOfTaskPaths keeps its existing behaviour and signature (a new optional argument or a separate step is allowed); (3) tests: test file src/App.test.ts, task files src/App.css, src/App.tsx: `const cssPath = "./App.css";`, `vi.mock('./App.css', () => ({}))` and `mock.module("./App.css", ...)` give no out-of-task paths; "./Other.css" (not a task file, not existing) is still flagged as src/Other.css; outOfTaskDecision drops a flagged App.css for that test and task; replaying server/fixtures/red-tests/tests/2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a{1,2}.json through outOfTaskPaths with the fixture's test file and task files gives no out-of-task path. Unchanged (FR195 (4)): importCandidate, test-title skipping, bare-name handling (FR185 (2), FR191), every prompt and schema, the other red-stage checks (including "compares fixed values"), the split and the runner's handling of task questions; the red replay gets none wrong outside known-wrong.json and the plan replay keeps every accepted id. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzw detail to .harness/archive/ (Cheap); T1 the literalCandidate change and the outOfTaskDecision backstop with unit tests (e.g. new src/jobs/redTestShapeDotSlash.test.ts) (Mid); T2 the q4z53o red-test replay (in the same or a new test file) (Mid); T3 AC4 evidence (Cheap). Signals: none (one production file, server/src/jobs/redTestShape.ts; one outcome: a "./" literal naming the task's own file next to the test is not out of task). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/redTestShapeBareName.test.ts` plus the new unit test files; group 2 `bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts`; group 3 the red-stage route tests that use the out-of-task check (found with `grep -l outOfTask src/http/*.test.ts src/jobs/*.test.ts`, in groups of at most 8 files); then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR195. Traces to: FR195, AC194, FR182, FR185, FR191, FR137, FR150, FR70. Depends on: M63zzzx.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzy.md — RECORDED; 1 claim mismatch (untracked server/scripts/e2e-runner-package.test.ts outside baseline..HEAD, header names M63zx)

### Acceptance Criteria

- [x] **M63zzzy-AC1**: With test file src/App.test.ts and task files src/App.css, src/App.tsx, outOfTaskPaths gives no paths for `const cssPath = "./App.css";`, `vi.mock('./App.css', () => ({}))` and `mock.module("./App.css", ...)`; "./Other.css" (not a task file, not existing) is still flagged as src/Other.css; literals without a leading ./ or ../ are read as before (AC194 (a), FR195 (1)).
- [x] **M63zzzy-AC2**: outOfTaskDecision drops a flagged path whose reading next to the test file is a task file (App.css for src/App.test.ts and task file src/App.css) into dropped, with reason null when nothing else is left; splitOutOfTaskPaths keeps its existing behaviour (AC194 (b), FR195 (2)).
- [x] **M63zzzy-AC3**: Replaying run q4z53o's red tests (server/fixtures/red-tests/tests/2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a{1,2}.json) through outOfTaskPaths with the fixture's test file and task files gives no out-of-task path (AC194 (c), FR195 (3)).
- [x] **M63zzzy-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; the red replay gets none wrong outside known-wrong.json and the plan replay keeps every accepted id; prompts and schemas unchanged; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC194 (d), FR195 (4)).

### Baseline

baef7139df5ec7c08c2f25f08888f8c79b4391d6 on m63zzzy-dot-slash-literal-test-folder

### Evidence

- T0 — archive M63zzzw detail: Cheap (haiku), attempt 1, PASS. Commit 4b0d0d88. Worker `.harness/evidence/M63zzzy-T0-worker.log`, verifier `.harness/evidence/M63zzzy-T0-verifier.log` (check-state OK; archive byte-identical; 4006 -> 3942 lines).
- T1 — literalCandidate ./ and ../ literals from the test folder, outOfTaskDecision backstop, unit tests and q4z53o replay: Mid (sonnet), attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Commit 9424e916. Verifier `.harness/evidence/M63zzzy-T1-verifier.log`. Red (8 of 13 new tests failing before the change) is the worker's claim, not re-run by the verifier.
- M63zzzy-AC1: redTestShapeDotSlash.test.ts (a)-(d): ./App.css as const, vi.mock and mock.module give []; ./Other.css gives [src/Other.css]; ../App.css from src/components gives []; src/Other.css, src/App.css, bare Other.css read as before; pass (verifier log); commit 9424e916
- M63zzzy-AC2: redTestShapeDotSlash.test.ts (e)-(f): outOfTaskDecision(src/App.test.ts, [App.css], [src/App.css, src/App.tsx]) gives {reason: null, dropped: [App.css]}; with src/Other.css kept the reason names src/Other.css only; splitOutOfTaskPaths([App.css],[src/App.css]) still {kept:[App.css], dropped:[]}; pass (verifier log)
- M63zzzy-AC3: redTestShapeDotSlash.test.ts (g) reads the q4z53o 0005d750 t0-a1 and t0-a2 fixtures (test_file, text, task_files, files) and outOfTaskPaths gives [] for both; pass (verifier log)
- M63zzzy-AC4: git diff baef7139 -- server/src/**/*.test.ts empty (no existing test changed); made-up model answer edits: none; server diff only redTestShape.ts + new test file (no prompt or schema touched); redReplay + planReplay 16/0; typecheck exit 0; group 1 129/0, route group 8/0 (verifier log)
- Made-up model answer edits: none. Existing test files changed: none.

### Validation

- `cd server && bun test src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShape.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts` — 129 pass, 0 fail, exit 0
- `cd server && bun test src/http/jobsOutOfTaskFault.test.ts src/http/jobsRedTestShape.test.ts` — 8 pass, 0 fail, exit 0
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts` — 16 pass, 0 fail, exit 0
- `cd server && bun run typecheck` — exit 0

### Review

- Cycle 1: PASS (reviewer tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: only code task T1, routed Mid; whole-milestone scope, diff range baef7139..d71e0394; every criterion graded: AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; no report written; validation re-run by reviewer: dot-slash/shape/bare-name/content group 129/0, jobsOutOfTaskFault+jobsRedTestShape 8/0, redReplay+planReplay 16/0, typecheck clean; .harness/evidence/M63zzzy-review.log holds group 1 summary and the outOfTask grep only)

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 5 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T09-50-36-124Z-q4z53o, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): the diagnosis's fixes (1)-(3) are all taken; the third rejection ("compares fixed values") and the worker's task question follow from the two false rejections and are not separate fixes; the runner not answering task questions is a side issue left for its own plan.
- The q4z53o plan-reply fixtures (0005d750 plan-1, split-1, split-2; ffb8f642 plan-1) and red-test fixtures (0005d750 t0-a1..a3; ffb8f642 t0-a1, t1-a1, t1-a2) are committed with this plan.
- Implementation 2026-11-10: planned T2 (q4z53o replay) was folded into T1 (test (g) in redTestShapeDotSlash.test.ts) and planned T3 (AC4 evidence) was recorded by the orchestrator from the T1 verifier log rather than a separate worker task.
