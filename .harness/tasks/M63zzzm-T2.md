TASK M63zzzm-T2 — red gate turns down a red test that has no checks or always throws (checkRedStage wiring, direct tests, job-API test)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring into checkRedStage with direct and job-API tests; existing made-up red tests in job-API tests may need made-up-answer edits".

Goal:
Wire the pure helpers alwaysThrowingTests, hasNoChecks, alwaysThrowsReason and noChecksReason (already in server/src/jobs/redTestShape.ts, commit 54137789) into the red stage: checkRedStage (server/src/jobs/taskRedGreen.ts), on the job path (taskFiles given, JS/TS test file), turns such a red test down before FR182's check and before lint and the unit run. Tests: direct tests appended to server/src/jobs/taskRedGreen.test.ts and a job-API test appended to server/src/http/jobsRedTestShape.test.ts. Do not touch redTestShape.ts. Built red, green, refactor.

Relevant Requirements:
FR183 (3), (4), (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3018-3052; AC182 (c), (d), (e) lines 4531-4541. Milestone M63zzzm-AC2 and AC3 in .harness/milestones.md section "## M63zzzm". Owner's standing class-level OK: job-API (or other) tests whose made-up red test has no checks or always throws may have that made-up model answer edited with assertions unchanged, each edit listed.

Specification:
1. In checkRedStage's existing FR181 block (taskFiles given, /\.(ts|tsx|js|jsx|mjs|cjs)$/ test file, file exists), AFTER the `if (onlyFixedValueChecks(source)) return ...` line and BEFORE the FR182 outOfTaskPaths check, add (comment citing FR183 (3)):
   const throwing = alwaysThrowingTests(source);
   if (throwing.length > 0) return { ok: false, runs, ...added, reason: alwaysThrowsReason(testFile, throwing) };
   if (hasNoChecks(source)) return { ok: false, runs, ...added, reason: noChecksReason(testFile) };
   (Always-throws first, so the rbu9pd fixture — caught by both — gets the more specific always-throws reason, as FR183 (4) says it is "turned down by (2)".) No lint, no unit command runs. Without taskFiles nothing changes; Python test files unchanged. Update the taskFiles doc comment on checkRedStage's input to mention FR183.
2. Nothing else changes: no prompt, the green stage, the loop guard, FR181's and FR182's checks and messages, jobs.ts (checkRed already passes taskFiles; its check_failed event detail is `task N: <first line of reason>` — unchanged code).
3. Direct tests appended to taskRedGreen.test.ts (new describe "checkRedStage tests with no checks or that always throw (FR183)"; follow the existing FR181/FR182 tests' worktree setup there). Use the rbu9pd fixture verbatim: import RBU9PD_MAIN_TEST from redTestShape.test.ts if it is exported, otherwise embed an exact copy of /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt. Write it as src/main.test.tsx in a worktree with no src/main.tsx, taskFiles ["src/main.tsx"]:
   a. ok false, reason exactly 'Red stage: src/main.test.tsx always throws in "should import the App component and render it into #root", so it can never pass. Check what the task\'s code does with expect(...).', runs empty, and the unit command did not run (use a unit command that leaves evidence if run, as existing FR181/FR182 tests do);
   b. the fixture with the line `throw new Error("src/main.tsx should not exist yet in the red stage");` replaced by `expect(await import("./main")).toBeDefined();` → accepted as a valid red (ok true) with a unit command that fails as a real red does, in the existing tests' style (ideally really running bun test on it in the worktree so "Cannot find module './main'" is the failure, if the existing tests do real runs; otherwise follow their fake-command style);
   c. a test with no checks and no throw (e.g. imports ./main and only calls it, no expect) → ok false, reason exactly noChecksReason("src/main.test.tsx") text: 'Red stage: src/main.test.tsx has no checks, so it can never pass. Check what the task\'s code does with expect(...).', no unit command ran;
   d. without taskFiles the rbu9pd fixture behaves as today (unit command runs; result as before this change).
4. Job-API test appended to server/src/http/jobsRedTestShape.test.ts (new describe citing FR183, AC182 (d); follow the file's FR181/FR182 job tests): a red/green job whose task's files include src/main.tsx and whose red worker writes the rbu9pd fixture as the task's test file → the job records a check_failed event whose detail contains 'always throws in "should import the App component and render it into #root"' and the test is not locked (use the same "not locked" assertion the FR181/FR182 job tests in that file use).
5. Run the focused groups below. If an existing test fails only because its made-up red test has no checks or always throws, edit that made-up model answer so it has a real check (e.g. add an expect on the task's code), every expect line of the test itself unchanged; list each edit (file:line, old, new). Any other needed change to an existing expect line: stop and report FAIL, do not change it.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage input ~line 46-62, FR181 block ~line 85-95)
- server/src/jobs/redTestShape.ts (new helpers ~line 360-425 — read only)
- server/src/jobs/taskRedGreen.test.ts, server/src/http/jobsRedTestShape.test.ts
- .harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt (fixture, read only)

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/taskRedGreen.test.ts (append new tests and imports only)
- server/src/http/jobsRedTestShape.test.ts (append new tests and constants only)
- server/src/http/*.test.ts and server/src/jobs/*.test.ts — ONLY made-up model answer text as described in 5, expect lines unchanged, each listed

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR183).
- Do not introduce dependencies. Do not weaken tests.
- The server suite is large: never run the whole suite; run only the groups below, each in the foreground.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.
- Other tasks of this milestone may be running at the same time in the same tree and may have uncommitted changes in files not on your list. Do not touch them and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/taskPlanDerive.test.ts && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts && bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts && bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts per group)
- Test result
- Made-up answer edits (or "none")
- Unresolved issues
