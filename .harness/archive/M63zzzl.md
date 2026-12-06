## M63zzzl — A red-stage test that reads a file this task may not create, and that does not exist yet, is turned down before it is locked, and a planned task's goal no longer names files given to another task

Status: DONE

### Outcome

FR182 (AC181). Fix loop round 2's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T18-33-53-308Z-tbjuyo, diagnosis `.harness/evidence/e2e/2026-11-09T18-33-53-308Z-tbjuyo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job ab1b6ec1 task 1 (files package.json, index.html) wrote red test package.test.ts whose checks included readFileSync("vite.config.ts") and readFileSync("src/main.tsx"), files the plan gave to tasks 2 and 3; FR181's red gate accepted it, so it was locked; green passed 4 of 6, every edit to the other two files was refused as outside the task, retry, fresh retry and the loop guard followed, the split got no usable answer, and the job asked a task_question the unattended runner does not answer. Task 1's goal also named vite.config.ts and src/main.tsx. Fix (FR182 (1)-(4)): (1) a pure helper in server/src/jobs/redTestShape.ts (e.g. outOfTaskPaths(testFile, source, taskFiles, exists)) collects string literals that look like project files (contain / or end in a file extension; not bare package specifiers, node:/bun: names or URLs), resolving relative import specifiers from the test file's folder as testUsesTaskFiles does and other literals (readFileSync / existsSync arguments and the like) from the project root, and returns, in order without repeats, those that are not a task file, not the test file, and not existing in the worktree (exists injected; extensionless import specifiers count as existing when a usual JS/TS extension or index file exists). (2) checkRedStage (server/src/jobs/taskRedGreen.ts), when given taskFiles and a JS/TS test file, after FR181's (1) and (2) checks and before the lint and unit run, turns red down on a non-empty list with `Red stage: <test file> reads <paths>, which this task may not create<owners>. Test only this task's files: <task files>.`; <owners> is ` (they belong to task N[, task M])` when an optional owner map is passed (jobs.ts checkRed passes one built from the job plan's other tasks' files), else empty; no unit command runs. Without taskFiles nothing changes. (3) In plan derivation (server/src/jobs/taskPlanDerive.ts, FR180), a goal naming a file path that is in another task's files and not its own has that path removed (leftover empty bracket / dangling comma tidied) and the change recorded with the other derived-field changes; no file is moved between tasks. (4) Run tbjuyo's package.test.ts is a fixture: turned down naming vite.config.ts and src/main.tsx with task files package.json, index.html; with those two checks removed it passes the step. Unchanged: prompts, the green stage, the loop guard, the Python red path, FR181's checks. Existing tests' assertions unchanged; job-API tests whose made-up red test reads a non-existent file outside the task, or whose made-up plan goal names another task's file, may have that made-up answer edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzj detail to .harness/archive/ (Cheap); T1 pure helper outOfTaskPaths and its reason in redTestShape.ts and the goal-path strip helper in taskPlanDerive.ts, with unit tests incl. the tbjuyo fixture (Cheap); T2 wiring in checkRedStage, jobs.ts checkRed (task files, exists, owner map) and the derivation step, direct tests in src/jobs/taskRedGreen.test.ts and a job-API test (e.g. in server/src/http/jobsRedTestShape.test.ts) for AC181 (c), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/redTestShape.ts, server/src/jobs/taskRedGreen.ts, server/src/jobs/taskPlanDerive.ts, server/src/jobs/jobs.ts (checkRed arguments); one outcome: a red test that cannot pass within its task is turned down before it is locked). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskRedGreen.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts`; group 3 `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts`; group 4 `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR182. Traces to: FR182, AC181, FR181, FR180, FR137, FR150, FR174, FR178. Depends on: M63zzzk.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzl.md` — RECORDED — 9/15 files attributed; components C16, C4, C9; 1 edge; 2 claim mismatches: C4 test server/src/http/jobsRedTestShape.test.ts not claimed; uncommitted C9 test server/scripts/e2e-runner-package.test.ts (others' uncommitted work)

### Acceptance Criteria

- [x] **M63zzzl-AC1**: Pure helper: with task files [package.json, index.html] and nothing existing, run tbjuyo's package.test.ts gives [vite.config.ts, src/main.tsx]; the task's own files, an existing file, the test file itself, react, bun:test, node:fs and URLs are not flagged; an extensionless relative import is not flagged when its .ts or index file exists; inputs are not mutated (AC181 (a), FR182 (1), (4)).
- [x] **M63zzzl-AC2**: checkRedStage given those task files turns the tbjuyo fixture down with the new reason naming vite.config.ts and src/main.tsx and runs no unit command for it, and accepts it (as a valid red) with those two checks removed; without taskFiles it behaves as today. Through the job API, a red/green job whose worker writes such a test records check_failed with the new reason naming the owning task(s) and the test is not locked (AC181 (b), (c), FR182 (2)).
- [x] **M63zzzl-AC3**: Plan derivation removes another task's file path from a task's goal and records the change, leaves a goal naming only its own files byte-for-byte as before, and moves no file between tasks (AC181 (d), FR182 (3)).
- [x] **M63zzzl-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the green stage and the loop guard unchanged; the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC181 (e), FR182 (5)).

### Baseline

fca375f791339b06c55467f8ef42a4da681e7f29 on m63zzzl-red-test-out-of-task

### Evidence

- Size check: 4 criteria; signals none; AC2 exercises the job API. Not split.
- T0 archive M63zzzj: Cheap (haiku) attempt 1 PASS; milestones.md 3835 -> 3787, `.harness/archive/M63zzzj.md` 83 lines, cmp identical; commit 98bcb6f2; `.harness/evidence/M63zzzl-T0-verifier.log`.
- T1 pure helpers outOfTaskPaths + outOfTaskReason (server/src/jobs/redTestShape.ts; tests appended to redTestShape.test.ts incl. the tbjuyo package.test.ts fixture, cmp identical to `.harness/tasks/M63zzzl-tbjuyo-package.test.ts.txt`): Cheap (haiku) attempt 1 PASS; verifier 42/0, typecheck 0; commit 4198906f; `.harness/evidence/M63zzzl-T1-verifier.log`. AC1.
- T3 goal strip in plan derivation (server/src/jobs/taskPlanDerive.ts DerivedChange, goal_paths_removed, derivedFieldsDetail "goal no longer names ..."; 11 tests appended to taskPlanDerive.test.ts incl. the tbjuyo plan): Mid (sonnet) attempt 3 PASS; verifier 50/0, 21/0, 54/0, and the six other plan_test_file_added job-API files 36/0, typecheck 0; commit 0d6e587c; `.harness/evidence/M63zzzl-T3-verifier.log`. AC3.
- T2 wiring (taskRedGreen.ts checkRedStage fileOwners + turn-down after FR181 checks, before lint; jobs.ts checkRed owner map from other plan tasks; 5 tests appended to taskRedGreen.test.ts, 1 job-API test appended to jobsRedTestShape.test.ts): Mid (sonnet) attempt 3 PASS; verifier 96/0, 19/0, 26/0, 36/0, typecheck 0; commit 11934550; `.harness/evidence/M63zzzl-T2-verifier.log`. AC2, AC4.
- Made-up answer edits: none. No existing expect line changed or removed (verifiers: 0 removed lines in every existing test file). Prompts, green stage and loop guard untouched (files changed: redTestShape.ts, taskPlanDerive.ts, taskRedGreen.ts, jobs.ts checkRed only). AC4.

### Validation

- `cd server && bun test src/jobs/redTestShape.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskRedGreen.test.ts` 96/0; `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts` 19/0; `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts` 26/0; `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts` 36/0; `bun run typecheck` 0. Artifact `.harness/evidence/M63zzzl-T2-verifier.log`. Reviewer reruns.

### Review

Cycle 1: PASS (tier Mid, reviewer sonnet, reason ORDINARY_IMPLEMENTATION; diff fca375f7..c882c8d6; AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL; log `.harness/evidence/M63zzzl-review.log`).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 2 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T18-33-53-308Z-tbjuyo, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Of the diagnosis's plan-wording options (move the file into the task, or strip it from the goal) only stripping is taken, so the 2-file cap is never broken.
- Still open from M63zzzk: sending a task back to red when the green loop guard fires on an error inside the locked test (its own plan).
- Task list re-cut at planning: the planned T1 (both helpers) was split into T1 (redTestShape helper, Cheap) and T3 (goal strip in taskPlanDerive, Mid) because derivePlanFields is already wired into plan acceptance; T0, T1, T3 ran concurrently on disjoint files.
- T2 worker reports it wrote the implementation before its new tests, so red-first was not observed for T2's tests (they pass; verifier confirmed they assert the exact reason and empty runs).
- jobsRedTestShape.test.ts new job-API test returns at the first check_failed while the job keeps running (later worker calls get {} replies); last test in the file and all groups pass, but the job is not stopped before afterAll.
- outOfTaskPaths treats a non-import literal with '/' but no known file extension (e.g. text/html, lodash/fp) as a bare package specifier and does not flag it; non-import candidates need one of a fixed list of project file extensions. Reason text lists task files as given (a ./ prefix is kept).
- goal strip tidies only commas and brackets (FR182 (3)); a removal like 'a.ts and b.ts.' leaves 'a.ts and.'.
- Untracked server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__{plan-1,split-1,split-2}.json and server/scripts/e2e-runner-package.test.ts are in the tree, not from this milestone; left uncommitted.
- Review cycle 1 OPTIONAL: outOfTaskPaths also flags a path the red test itself writes (e.g. writeFileSync("tmp/out.json")), so a red test creating its own temp file outside the task would be turned down; spec-conformant per FR182 (1); if seen live, skip write-target literals.

