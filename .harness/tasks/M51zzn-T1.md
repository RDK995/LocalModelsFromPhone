TASK M51zzn-T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: small change to plan check and split prompt plus API-level tests with the existing fake-Ollama harness.

Goal:
In the server's FR71 split (server/src/jobs/jobs.ts splitTask, ~line 1946), (a) the plan check counts a test file as existing only when it is tracked at the job branch's last commit (HEAD of the job worktree), not merely present on disk, and (b) the split planning request's system prompt carries NEW_TEST_SAME_TASK_RULE exactly as the first planning request does (jobs.ts ~1788). Then a split that gives a test's code to one sub-task while its unit command runs a test file that a failed attempt left uncommitted (untracked) is refused with the existing fix-it reasons, and the planner is asked again.

Background (why): In live try 4, job 04-py-farewell's task (files src/kit/farewell.py + tests/test_farewell.py) failed; the failed attempt left tests/test_farewell.py on disk untracked. The split gave sub-task 1 only src/kit/farewell.py with unit command running tests/test_farewell.py. validatePlan (server/src/jobs/taskPlan.ts ~line 132 unit-test-file check and ~line 141 test-only-task "allNew" check) used existsSync, so it believed the test existed and accepted the split; then the FR69 guard (taskGuards.ts ~61-62, 89-91) reverts the untracked test, so no post-split attempt could pass. FR71 retries start from the last commit, so "exists" for the plan check must mean "tracked at the last commit".

Relevant Requirements:
- .harness/requirements.md FR68 (lines ~647-665), FR71 (lines 683-690), AC55 (lines 1147-1151).

Acceptance Criteria:
- M51zzn-AC1: Through the server API with a scripted fake Ollama, run without the live Mac: when a task's failed attempt leaves an uncommitted new test file and the planner's FR71 split gives that test's code to a sub-task whose unit command runs the test file but whose files do not include it, the split is refused by the plan check (the file counts as new because it is not tracked at the job branch's last commit) with a reason that says how to fix it, and the planner is asked again.
- M51zzn-AC2: Through the server API with a scripted fake Ollama: the split planning request contains the same new-test-same-task rule as the first planning request; a split whose sub-task holds both the code and its new test passes the plan check and the job carries on; a test file tracked at the last commit is still treated as existing; and first-plan checking (AC55) is unchanged.

Design (follow unless the code makes it impossible; say so if it does):
- validatePlan stays synchronous. Add an optional option, e.g. `trackedFiles?: ReadonlySet<string>` (paths relative to the worktree, no "./"). When given, both existence checks (unit-test-file check and the test-only-task allNew check) use membership in that set instead of existsSync; when absent, behaviour is exactly as today (existsSync). Document it in the JSDoc like checkUnitCommand.
- In splitTask, compute the set once per split from the job worktree with `git ls-tree -r --name-only HEAD` (Bun.spawn, as planTasks does with `git ls-files` at ~1755); if the command fails, pass undefined (fall back to today's behaviour). Pass it to validatePlan in splitTask only. Do NOT change planTasks' validatePlan call — first-plan checking must stay unchanged.
- Add NEW_TEST_SAME_TASK_RULE to the split system prompt next to UNIT_TEST_FILE_RULE (same spacing as the first-plan prompt).

Tests to write (Red first: run them against the unchanged code and see the AC1/rule assertions fail, then implement):
- New file server/src/http/jobsSplitNewTest.test.ts, modeled on server/src/http/jobsLadder.test.ts (same fake Ollama pattern, createServer with jobs options, a Python or TS starter project via createProject, driving a job through the HTTP API to a task that fails until a split). Read jobsLadder.test.ts fully first and reuse its helpers' approach (copy what you need; do not edit jobsLadder.test.ts). Cover:
  1. AC1: failing attempt writes a new test file (untracked) and the code file; split reply 1 gives sub-task 1 only the code file with unit command running the untracked test file -> recorded split model call is invalid with a reason naming the test file and how to fix ("Add ... to task 1's files" wording from the existing message), and a second split request is sent whose user message includes "Your previous split was rejected" with that reason.
  2. AC2: the split request's system content contains NEW_TEST_SAME_TASK_RULE (import the constant), and the first planning request's system content contains it too.
  3. AC2: a split whose sub-task 1 holds both the code and the new test passes and the job records a task_split and carries on to the next attempt.
  4. AC2: a split whose unit command runs a test file that IS tracked at the last commit (e.g. an existing test file of the starter kit, committed) and is not in the sub-task's files is still accepted.
- Unit tests in server/src/jobs/taskPlan.test.ts (add a new describe block; do not modify existing tests): with trackedFiles given, an on-disk-but-untracked test file counts as new for both checks; a tracked one counts as existing; without trackedFiles behaviour is unchanged.
- First-plan unchanged: existing tests in taskPlan.test.ts and the plan tests listed below must still pass untouched.

Relevant Files:
- server/src/jobs/taskPlan.ts, server/src/jobs/jobs.ts (planTasks ~1750-1830, ladder/split ~1890-2010), server/src/jobs/taskGuards.ts (isTracked, guard), server/src/http/jobsLadder.test.ts, server/src/jobs/taskPlan.test.ts, server/src/http/jobsPlanReplay01.test.ts (another plan test for patterns).

Files Allowed To Change:
- server/src/jobs/taskPlan.ts
- server/src/jobs/jobs.ts
- server/src/jobs/taskPlan.test.ts (add tests only)
- server/src/http/jobsSplitNewTest.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit existing tests. Do not commit. Never git stash. Run tests in the foreground only (never background); the full server suite takes ~16 min and must NOT be run — run only the files below.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitNewTest.test.ts src/jobs/taskPlan.test.ts src/http/jobsLadder.test.ts src/http/jobsPlanReplay01.test.ts && bun run typecheck

Return:
- Summary (including the Red evidence: which new assertions failed before the fix)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
