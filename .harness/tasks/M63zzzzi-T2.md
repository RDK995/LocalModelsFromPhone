TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new branch in the job runner's red stage reusing existing check and commit steps, proven by a new job-API test".

Goal:
FR205 (1) "already done". Today, in server/src/jobs/jobs.ts workTask's red branch (~line 3572-3590), `this.checkRed(...)` (~4183-4240) calls `checkRedStage` (server/src/jobs/taskRedGreen.ts:64); when the new test passes at once the `r.code === 0` branch (taskRedGreen.ts:146-148) returns ok false with reason "Red stage: the new test passed before any code was written, ...". checkRed then resets the worktree (resetJobWorktree) and records a check_failed event, and the attempt fails.
Change: when a red attempt of a red/green task gets that "passed before any code was written" outcome, AND the task is not the job's first task (index > 0), AND an earlier task of the same job (job.plan.tasks[j], j < index) lists at least one of this task's files (compare with pathKey from ./projectPath), then — BEFORE the worktree is reset, with the new test file in place — run the task's checks once through the existing `checkOnlyTaskPasses(job, index)` (jobs.ts ~4272; lint, typecheck, the task's unit command, the task's scenarios).
  - All pass: push exactly one event `{ kind: "task_already_done", detail: "task N: its checks already pass after an earlier task's commit; nothing to build; the new test is kept" }` (N = index + 1), commit the new test file alone through `this.guardAndCommit(job, index, [], testFile)` (passing the red test file, so fail-first is not repeated — confirm in guardAndCommit / runGuard that a redTestFile is exempt from fail-first; if it is not, STOP and report), run no green stage, no further worker turn, and workTask returns true so the task counts as passed. If guardAndCommit fails, fall back to today's turn-down (same reason text, reset, check_failed event).
  - Any check fails: today's turn-down exactly (same reason text, same reset, same check_failed event).
Do not change the reason text. Mark the outcome distinctly rather than by string match if cleanly possible (e.g. add an optional field such as `passedAtOnce: true` to the RedResult returned from that branch in taskRedGreen.ts); the reset must not happen before the already-done check. Single-task jobs and the first task of a job are unchanged. Also record, per task, that a red attempt was turned down with this outcome (e.g. a new `ctx.passedAtOnceTurnDowns: Set<PlannedTask>` on RunContext, ~line 480, initialised where `redGoBacks: new Set()` is, ~2667) — the next task (T3) will use it; it must not change behaviour now.

Unchanged: every prompt and schema, the red gate's reason texts, FR199 (2) (the keeps-working-only step in climbLadder ~2880), the other red content checks, validatePlan, the split, the frozen scenarios, the runner's handling of task questions.

Acceptance Criteria (M63zzzzi-AC1 in .harness/milestones.md section "## M63zzzzi"; FR205 (1), (5) in .harness/requirements.md lines 3901-3943):
- New job-API test file server/src/http/jobsRedAlreadyDone.test.ts (patterns: server/src/http/jobsCheckOnlyTask.test.ts for a ready TypeScript project with scenarios and scripted model replies, and server/src/http/jobsRedGreen.test.ts ~line 206 for a red test that passes at once), written first and seen failing, then passing:
  (a) a two-task red/green job whose task 1 commit already makes task 2's lint, typecheck, unit and scenario checks pass (task 2 lists a file task 1 lists), and whose task 2 red test passes at once: exactly one task_already_done event for task 2 with the exact detail text; the job's commit for task 2 contains only task 2's test file (check with git in the job worktree, e.g. `git show --name-only`); no green worker turn for task 2 (count worker model calls / scripted replies consumed); no task_question event; job completes.
  (b) the same job, but task 2 has a scenario that still fails: today's "passed before any code was written" turn-down for task 2's red attempt (check_failed event with that text), no task_already_done event.
  (c) a single-task job whose red test passes at once is unchanged (today's turn-down; no task_already_done) — the existing jobsRedGreen.test.ts:206 test also covers this and must keep passing unchanged.
- Existing tests' assertions unchanged. If an existing test fails, STOP and report the test, the failing expect and the actual value; do not change any existing expect line. An existing test's made-up model answer may be edited only if its assertions stay exactly unchanged (owner's standing class-level OK) — list every such edit.

Relevant Files:
- server/src/jobs/jobs.ts (change)
- server/src/jobs/taskRedGreen.ts (change, small)
- server/src/http/jobsCheckOnlyTask.test.ts, jobsRedGreen.test.ts, jobsRedSendBack.test.ts (patterns, read only)
- Diagnosis: .harness/evidence/e2e/2026-11-11T08-48-27-072Z-zuagv3/diagnosis.md (part 1)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/taskRedGreen.ts
- server/src/http/jobsRedAlreadyDone.test.ts (new)

Constraints:
- Do not edit any existing test file (other than a made-up model answer with assertions unchanged, listed), any fixture, any prompt or schema file.
- No git commands that change the main repository (no add, commit, stash, checkout, reset, restore, clean, push in /Users/ryankenny/Projects/CodingHarnessv2). Git inside temporary test projects created by the tests is fine. Never discard uncommitted work; others' uncommitted files are not yours.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you need none); 127.0.0.1:7799 is a test server. Never copy tokens anywhere.
- Run each test command once in the foreground with a timeout of 600000 ms; never background; no sleep/poll loops; no full test suite; at most ~8 files per bun test run.
- Another worker is editing server/src/jobs/redContent.ts / redTestShape.ts and adding redUnrenderedProps*.test.ts at the same time; typecheck errors located only in those files are not yours — report them, do not fix them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedGreen.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedSendBack.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedIsolationClash.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Made-up model answer edits (list, or "none")
- Unresolved issues
