TASK M63zzzl-T2 — red gate turns down a test reading files its task may not create (checkRedStage, jobs.ts checkRed, job-API test)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring across checkRedStage and the job runner's checkRed with a job-API test; existing job-API made-up red tests may need made-up-answer edits".

Goal:
Wire the pure helpers outOfTaskPaths and outOfTaskReason (already in server/src/jobs/redTestShape.ts, commit 4198906f) into the red stage: checkRedStage (server/src/jobs/taskRedGreen.ts) turns down a JS/TS red test that reads paths this task may not create and that do not exist, before lint and unit run; jobs.ts checkRed passes an owner map from the job plan's other tasks. Tests: direct tests appended to server/src/jobs/taskRedGreen.test.ts and a job-API test appended to server/src/http/jobsRedTestShape.test.ts. Do not touch redTestShape.ts or taskPlanDerive.ts. Built red, green, refactor.

Relevant Requirements:
FR182 (2), (4), (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2985-3017; AC181 (b), (c), (e) lines 4486-4496. Milestone M63zzzl-AC2 and AC4 in .harness/milestones.md section "## M63zzzl". Owner's class-level OK: job-API tests whose made-up red test reads a non-existent file outside the task may have that made-up answer edited with assertions unchanged.

Specification:
1. checkRedStage input gains optional `fileOwners?: ReadonlyMap<string, number>` (path without "./" -> 1-based task number of the planned task that owns it); doc comment cites FR182 (2).
2. In checkRedStage, inside the existing FR181 block (taskFiles given, JS/TS test file, file exists), AFTER the testUsesTaskFiles and onlyFixedValueChecks checks and before lint: `const outside = outOfTaskPaths(testFile, source, input.taskFiles, (p) => existsSync(join(worktree, p)))`; when non-empty return `{ ok: false, runs, ...added, reason: outOfTaskReason(testFile, outside, input.taskFiles, input.fileOwners) }` — no lint, no unit command runs. Without taskFiles nothing changes; Python test files unchanged.
3. jobs.ts checkRed (around line 3820-3836, the only checkRedStage call): build fileOwners from job.plan.tasks: for every other task j (j !== taskIndex), each of its files (without "./") that is not one of this task's files gets j + 1; first owner wins. Pass it as fileOwners. Its check_failed event detail is already `task N: <first line of reason>` (unchanged code).
4. Direct tests in taskRedGreen.test.ts (append; follow the existing FR181 tests' worktree setup there): the tbjuyo fixture (verbatim from /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzl-tbjuyo-package.test.ts.txt, or import the TBJUYO_PACKAGE_TEST constant pattern used in redTestShape.test.ts if it is exported; otherwise embed a copy) written as package.test.ts with taskFiles ["package.json", "index.html"] and no vite.config.ts/src/main.tsx in the worktree → ok false, reason exactly "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create. Test only this task's files: package.json, index.html." and runs empty (no unit command ran — use a unit command that would leave evidence, as existing tests do); with fileOwners {vite.config.ts→2, src/main.tsx→3} the reason has " (they belong to task 2, task 3)"; the fixture with the two out-of-task `it` blocks removed → accepted as a valid red (ok true, with a unit command that fails as a real red does in the existing tests' style); when vite.config.ts and src/main.tsx exist in the worktree → not turned down for this reason; without taskFiles → behaves as today (unit command runs).
5. Job-API test appended to server/src/http/jobsRedTestShape.test.ts (follow the file's FR181 job tests): a red/green job with a 3-task plan like tbjuyo (task 1 files package.json, index.html, test_file package.test.ts; task 2 vite.config.ts; task 3 src/main.tsx) whose red worker writes the tbjuyo fixture → job records a check_failed event whose detail contains "reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3)" and the test is not locked (use the same "not locked" assertion the FR181 job tests in that file use, e.g. no red_passed / locked event for that attempt).
6. Run the focused groups below. If an existing job-API test fails only because its made-up red test reads a non-existent file outside its task, edit that made-up model answer so it does not, every expect line unchanged; list each edit (file:line, old, new). Any other needed change to an existing expect line: stop and report, do not change it.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage input ~line 45-57, FR181 block ~line 81-87)
- server/src/jobs/redTestShape.ts (outOfTaskPaths, outOfTaskReason — read only)
- server/src/jobs/jobs.ts (checkRed line 3820)
- server/src/jobs/taskRedGreen.test.ts, server/src/http/jobsRedTestShape.test.ts

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts (checkRed only)
- server/src/jobs/taskRedGreen.test.ts (append new tests only)
- server/src/http/jobsRedTestShape.test.ts (append new tests only)
- server/src/http/*.test.ts and server/src/jobs/*.test.ts — ONLY made-up model answer text as described in 6, expect lines unchanged, each listed

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR182).
- Unchanged: every prompt, the green stage, the loop guard, the Python red path, FR181's checks and messages.
- Do not introduce dependencies. Do not weaken tests.
- The server suite is large: never run the whole suite; run only the groups below, each in the foreground.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.
- Other tasks of this milestone may be running at the same time in the same tree and may have uncommitted changes in files not on your list. Do not touch them and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskRedGreen.test.ts && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts && bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts && bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts per group)
- Test result
- Made-up answer edits (or "none")
- Unresolved issues
