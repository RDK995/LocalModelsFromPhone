TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "optional argument on usesRedGreen plus a check-only branch in the job task loop, proven through the job API with the fake model; clear oracle".

Goal:
FR199 (2): a red/green-job task whose scenarios are all approved keeps-working scenarios is not a red/green task, and runs as a check-only task: its checks run once before any worker turn; all pass -> done with no change and no commit; any fail -> today's single flow.

Relevant Requirements:
- FR199: /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3673-3712 (read (2), (3), (4)). AC198 (c), (d): lines 5333-5340.
- Milestone criteria M63zzzzc-AC3, M63zzzzc-AC4: .harness/milestones.md section "## M63zzzzc —".

Design (decided; implement this):
1. server/src/jobs/taskRedGreen.ts: `usesRedGreen(taskRule, task, keepsWorkingNames?: ReadonlySet<string> | readonly string[])`. When keepsWorkingNames is given AND the task names at least one scenario AND every scenario the task names is in it, return false. Otherwise today's value exactly (no names given, a task naming a new scenario, or a task naming no scenario -> unchanged).
2. server/src/jobs/jobs.ts ~3275 (workTask): pass the job's approved keeps-working names: `(job.approved_scenarios ?? []).filter(s => s.label === "keeps_working").map(s => s.name)` (check the real field shape). Also check every other usesRedGreen call site / any place that decides red/green for a task (e.g. a ctx.redTests lookup, a split, the run report) and pass the names consistently where the decision is the same "is this task red/green" question; list each site you changed.
3. Check-only flow, in jobs.ts: when `job.task_rule === "red_green"` and the task is keeps-working-only by the rule in (1) (a helper like `isKeepsWorkingOnlyTask(task, names)` exported from taskRedGreen.ts is fine), then ONCE per task, before the task's first worker turn (first attempt only; e.g. at the start of climbLadder for that task, or at the top of workTask on the first attempt), run the task's checks once on the task's starting commit (the worktree as it is, nothing changed). Reuse the existing finished-task checks (runTaskChecks via checkTask or directly; it runs the task's unit test command and its scenarios; the lint/typecheck it also runs on an unchanged tree are acceptable). Do not emit check_failed for this pre-check.
   - All pass: the task is done with no worker turn, no change and no commit; push exactly one event `{ at: now(), kind: "task_check_only_passed", detail: `task ${index + 1}: its keeps-working scenarios pass already; nothing to build` }`, save, and continue with the next task / the job's final checks as a passed task would. Make sure the downstream code (next task, job final checks, run report, anything expecting a task_committed or a commit sha per task) copes with a task that produced no commit; follow how the code treats any task that ends without a commit, if such a case exists.
   - Any fail: continue into today's single flow for that task (stage "single", no red stage, no red check record) exactly as a non-red/green task.
   - If the Job event kind is a typed union, add "task_check_only_passed".
4. A task outside a red/green job is unchanged. Nothing else changes: validatePlan, planTasks text, every prompt and schema, the split, the red checks, the job's final checks.

Acceptance Criteria:
- New unit test file server/src/jobs/taskRedGreenKeepsWorking.test.ts: usesRedGreen false for a red/green task whose scenarios are all in the given names; today's value (true for a source task with a test file) when names are not given, when the task names one new scenario too, and when the task names no scenario; false for non-red_green rule as today.
- New job-API test server/src/http/jobsCheckOnlyTask.test.ts (bun:test; copy setup from server/src/http/jobsRedGreen.test.ts and server/src/http/jobsScenarioLabels.test.ts, made-up fake model answers): a red/green job whose plan has a lone keeps-working-only task (e.g. a one-task plan whose only scenario is a keeps-working scenario that already passes in the project), run through the job API:
  * passing case: the job finishes with exactly one task_check_only_passed event with the detail above, no "red" check record in job.checks, no worker turn for that task (the fake model received no worker request for it — assert via the recorded requests the existing tests inspect), and no new commit on the job branch for that task;
  * failing case (the scenario or unit test fails on the starting commit): the task runs the single flow — a worker turn happens, no red check record, no task_check_only_passed event.
  If the plan path makes a lone keeps-working-only plan impossible to set up through the API (e.g. the fold in T1 only drops tasks when a new-scenario task exists, so a lone one is kept — that is exactly the case to test), say how you set it up.
- All tests listed in Tests pass, with NO edit to any existing test file. If an existing test fails because its red/green task names only keeps-working scenarios, STOP and report it (file:line and why) under Unresolved issues instead of changing assertions; a made-up model answer may be edited only if assertions stay unchanged, each such edit listed.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (usesRedGreen line 21)
- server/src/jobs/jobs.ts (climbLadder ~2855, workTask ~3265-3290, checkTask ~4015, guardAndCommit ~4045; task loop caller of climbLadder — grep)
- server/src/jobs/taskChecks.ts (runTaskChecks)
- Tests for style: server/src/http/jobsRedGreen.test.ts, server/src/http/jobsScenarioLabels.test.ts, server/src/jobs/taskRedGreen.test.ts

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts
- server/src/jobs/taskRedGreenKeepsWorking.test.ts (new)
- server/src/http/jobsCheckOnlyTask.test.ts (new)
- (if the Job event kind union lives in another file, that one file for the kind only — say which)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Keep existing tests' assertions unchanged.
- Red, green, refactor: write the new tests first and see them fail.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work. Leave other uncommitted files alone (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, .harness/evidence/**, reports/** are not yours; if typecheck fails only because of one of them, report it).
- Another worker is editing server/src/jobs/planAccept.ts (and maybe a new server/src/jobs/keepsWorkingFold.ts) at the same time (task T1); do not touch them. If typecheck fails only in their files, report it rather than fixing.
- Never contact 127.0.0.1:7789 (127.0.0.1:7799 is the test server); never launchctl; never copy tokens. Run tests in the foreground only, never backgrounded; no sleep/poll loops; no full test suite (groups of at most ~8 files).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskRedGreenKeepsWorking.test.ts src/jobs/taskRedGreen.test.ts && bun test src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedGreen.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsPlanThirdAttempt.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (per command: pass/fail counts)
- Unresolved issues
