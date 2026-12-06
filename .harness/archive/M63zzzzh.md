## M63zzzzh — A red test that keeps its own folder in a variable and climbs above the project is still caught, and a task carrying a "new" scenario may edit every file that scenario checks, so a task is never stuck on a test looking outside the project or a file it cannot change

Status: DONE

### Outcome

FR204 (AC203). Fix loop round 3's fix (FR137 steps 3 and 4). Run 2026-11-11T08-06-04-160Z-dv17lz, diagnosis `.harness/evidence/e2e/2026-11-11T08-06-04-160Z-dv17lz/diagnosis.md` (commit 33f25394), its proposed fix (fix_kind "code"; no prompt change), parts 1 and 2. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 7b19b353 (set up React, Vite and Tailwind) stopped on task 3 (test_file index.test.ts, files index.html, src/main.tsx) with a task question the runner does not answer. (a) The red test (fixture server/fixtures/red-tests/tests/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__t2-a1.json, the first worker reply on task 3, 08:21:51Z) wrote `const root = import.meta.dir;` and `join(root, "../index.html")` etc.; at the project root that climbs into worktrees/, ENOENT every green try; correctClimbingPaths (server/src/jobs/redPaths.ts, called from redContent.ts) only matches a literal first argument in DIR_ARGUMENT (line 12, check at ~96), so nothing was corrected or rejected. (b) The scenario "Project has a dev script and core entry files" (label new) on task 3 also checks `package.json has the script "dev"`; placeScenariosWhereTheirFilesAre (taskPlanScenarioFiles.ts) uses scenarioFilePaths (quoted paths only) and counts a file reachable when it exists or an earlier task lists it (task 1 listed package.json); checkedFilePaths (settledCommandScenarios.ts:90) finds package.json but planAccept.ts uses it only for gateSharedScenariosLate moves (carryCheckedFilesWithMovedScenarios); the worker's two "dev": "vite" edits were refused as not a task file. Fix (FR204 (1)-(2)): (1) redPaths.ts collects names bound at the top level by const|let|var NAME = import.meta.dir | import.meta.dirname | __dirname (and dirname(fileURLToPath(import.meta.url)) when a simple match) and treats a call whose first argument is such a name like DIR_ARGUMENT; a name assigned again anywhere in the file is not an alias; corrections and reasons as today; (2) acceptPlanReply (planAccept.ts), after placeScenariosWhereTheirFilesAre and before setPlaceholderTestFiles: for each approved scenario labelled "new", every checkedFilePaths path made canonical with projectPath (refused skipped) is added to the last task carrying it when not listed, even when the file exists or an earlier task lists it; one plan_files_added event in filesAddedDetail wording; keeps_working unchanged. Diagnosis part 1's output-based fallback (reject a red failure whose only errors are ENOENT outside the worktree) is not taken. Unchanged: every prompt and schema, the other red checks, the FR192 (2) carry and FR191 placement steps, validatePlan, the split, the ladder, the frozen scenarios, the runner's handling of task questions. Needs owner OK: none expected; a prototype of (2) at planning (removed again, planAccept.ts unchanged) passed the 72 existing tests of planAccept*, taskPlanCheckedFiles, taskPlanTestOnlyRedGreen and planReplay unchanged, and no existing climbing-path test uses an alias; the job-API tests that assert plan files (e.g. src/http/jobsPlanScenarioFiles.test.ts, jobsPlanRedGreen.test.ts) are run by the build, and any existing expect line that changes is a stop for the owner. Made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each listed in Evidence. Planned tasks: T0 archive M63zzzzf detail to .harness/archive/ (Cheap); T1 folder aliases in redPaths.ts with new unit tests (e.g. src/jobs/redClimbingAlias.test.ts) and the dv17lz t2-a1 red replay case (Cheap); T2 the "new" scenario files step in planAccept.ts with new tests (e.g. src/jobs/planAcceptNewScenarioFiles.test.ts) including the dv17lz plan-1 reply giving task 3 package.json (Mid); T3 the AC4 checks (Cheap). Signals: none. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run): group 1 `bun test src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redContent.test.ts` plus the new unit tests; group 2 `bun test src/jobs/planAccept.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/taskPlanScenarioFiles.test.ts`; group 3 `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`; group 4 `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreen.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is read-only as today and the fix-loop driver is not started. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR204. Traces to: FR204, AC203, FR189, FR192, FR191, FR196, FR118, FR137, FR150. Depends on: M63zzzzg.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzh.md — RECORDED; components C16; 5 of 20 files attributed, 0 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M63zzzzh-AC1**: A test path built from a top-level const/let/var alias of import.meta.dir, import.meta.dirname or __dirname that climbs above the project root is corrected when the named file is a task file or exists and gets today's plain reason otherwise; a reassigned name and an alias that does not climb are left alone; the existing climbing-path tests pass unmodified (AC203 (a), FR204 (1)).
- [x] **M63zzzzh-AC2**: Run dv17lz's first task 3 red test (server/fixtures/red-tests/tests/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__t2-a1.json, test file index.test.ts, task files index.html, src/main.tsx, index.css, tsconfig.json) comes back from the red content step with all six paths corrected and no ".." left (AC203 (b), FR204 (1), (4)).
- [x] **M63zzzzh-AC3**: Run dv17lz's plan reply (server/fixtures/plan-replies/replies/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__plan-1.json) with its approved scenarios through acceptPlanReply gives task 3 a files list containing package.json and one plan_files_added event naming it; a "new" scenario whose checked file an earlier task lists still gets it on its carrying task; a keeps_working scenario adds nothing (AC203 (c), FR204 (2), (4)).
- [x] **M63zzzzh-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; made-up model answer edits listed in Evidence; prompts and schemas unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; server typecheck and the focused test groups pass with counts recorded (AC203 (d), FR204 (3), (4)).

### Baseline

8c46cc8837dfc9bc542b22ed85cb23d02961918c on m63zzzzh-climbing-alias-new-scenario-files

### Evidence

Tasks (diff `git diff 8c46cc88 HEAD`; server files changed: redPaths.ts, planAccept.ts, plus 3 new test files):
- T0 archive M63zzzzf detail — Cheap haiku attempt 1 PASS — 27a0ec62 — .harness/evidence/M63zzzzh-T0-verifier.log
- T1 folder aliases in redPaths.ts (folderAliases: top-level const/let/var of import.meta.dir, import.meta.dirname, __dirname, dirname(fileURLToPath(import.meta.url)); reassigned or redeclared names excluded) — Cheap haiku attempt 1 PASS — ecfcf7c2 — .harness/evidence/M63zzzzh-T1-verifier.log
- T2 giveNewScenariosTheirCheckedFiles in planAccept.ts, after placement and before setPlaceholderTestFiles — Mid sonnet attempt 3 PASS (routed Mid: ORDINARY_IMPLEMENTATION) — ff5a8b17 — .harness/evidence/M63zzzzh-T2-verifier.log
- T3 AC4 checks — Cheap haiku attempt 1 PASS — .harness/evidence/M63zzzzh-T3-ac4.log, .harness/evidence/M63zzzzh-T3-verifier.log

Per criterion:
- AC1: src/jobs/redClimbingAlias.test.ts (15 tests: const, let, var, import.meta.dirname, __dirname, exists-only, plain reason, reassigned, non-climbing, function-body alias) pass; existing climbing-path tests unchanged and pass (group 49 pass).
- AC2: src/jobs/redClimbingAliasReplay.test.ts: dv17lz t2-a1 through the red content step, reason null, 6 paths corrected, no "../" left.
- AC3: src/jobs/planAcceptNewScenarioFiles.test.ts (5 tests): dv17lz plan-1 gives task 3 package.json with exactly one plan_files_added event naming it (the same event also adds vite.config.ts, which the "new" scenario checks via `the file {string} exists`; a separate existing FR191 event adds index.css); earlier-task file still added; keeps_working adds nothing.
- AC4: only 3 test files added, none modified or removed (0 removed expect lines); made-up model answer edits: none; server/fixtures, prompts and schemas unchanged; planReplay 5 pass (accepted 40 of 122, 77 context incomplete), red replays 15 pass (gateWrong empty), plan group 66 pass, new tests 5 pass, http group 20 pass, typecheck exit 0.

### Validation

From server/, each in the foreground:
- `bun test src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redContent.test.ts src/jobs/redClimbingAlias.test.ts src/jobs/redClimbingAliasReplay.test.ts` — 49 pass
- `bun test src/jobs/planAccept.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/taskPlanScenarioFiles.test.ts` — 66 pass
- `bun test src/jobs/planAcceptNewScenarioFiles.test.ts` — 5 pass
- `bun test src/jobs/planReplay.test.ts` — 5 pass; `bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` — 15 pass
- `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreen.test.ts` — 20 pass
- `bun run typecheck` — exit 0

### Review

PASS (cycle 1, whole milestone, diff 8c46cc88..76f47c57; reviewer tier Mid/sonnet, MID_ROUTED_TASK_IN_DIFF). AC1-AC4 PASS; findings 0 blocker, 0 important, 0 optional. Validation log .harness/evidence/M63zzzzh-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-11 from fix loop round 3 (FR137 steps 3 and 4), run 2026-11-11T08-06-04-160Z-dv17lz, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): diagnosis parts 1 and 2 are taken; part 1's output-based fallback (reject a red failure whose only errors are ENOENT outside the worktree) is left out to keep the change to the source-based check; a reassigned name is not an alias, to stay certain.
- The dv17lz plan-reply fixtures (7b19b353 plan-1, split-1, split-2) and red-test fixtures (7b19b353 t2-a1, t2-a4) are committed with this plan.
- T1 note: an alias name shadowed by a function parameter of the same name (e.g. `function f(root)`) is still treated as the alias; only reassignment and redeclaration are excluded. Not covered by FR204; candidate follow-up.
- T1 note: the replay test was not run red on its own before the change (the 9 failing new unit tests showed the same mechanism red).

