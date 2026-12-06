TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one new ending of the job runner's task attempt loop reusing the existing finish path, proven by a new job-API test".

Goal:
FR206 (1) "Finish at the cap": in the task attempt loop of the job runner, when a red/green task's attempt reaches its turn cap in the green stage and the worker's last action was a passing `check` of `unit`, the server runs the finish path once instead of failing straight away.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3944-3983 (FR206; read part (1), (3) and (4)), and lines 5662-5669 (AC205 (a), (c)).
- Behaviour, precisely:
  - Where: server/src/jobs/jobs.ts, method `workTask` (~3342). The loop is `for (let turn = 1; turn <= turnCap; turn++)` (~3432-3695); after it, ~3696, `return failed(\`${label} did not pass its checks within ${turnCap} turns.\`);`.
  - Condition (all must hold): the loop ended by running out of turns (not budget, wall clock, loop guard, or any other return); `stage === "green"` and `redTest !== null` (a red/green task whose red test was accepted); the worker's LAST action in this attempt was `{"action":"check","check":"unit"}` (the named-check form, not the `command` form) and it exited 0 (the result was ok and not failed — confirm from runCheckAction's result shape what "exit 0 / passed" is; a failing or invalid unit check does not qualify). Track this with a variable set in the `check` branch (~3509-3535) and cleared by any other action/turn.
  - Then, once per attempt: push one event `{ kind: "turn_cap_finish", detail: \`task ${index + 1}: the last turn's unit check passed; running the task's checks as a finish\` }` (save the job), and run the same steps the green `finish` branch runs (~3626-3640): `domPreloadForTest(job, index, worktree, testFile)` (push its files into manifestFiles), `checkTask(job, index)`, and on ok `guardAndCommit(job, index, manifestFiles, redTest?.path, failedEditSync)` with the same single-use failedEditSync handling, the green `recordStage(..., "green", "passed", sha7)`, the `task_checked` event, save, `refactorTask` when `this.limits.refactor`, and `return true` — the task is done exactly as after a finish.
  - When checkTask or guardAndCommit fails: record the green stage failure as the finish branch does (recordStage "green" "failed"), set `lastCheck` from that failure the same way the finish branch does, and return the unchanged turn-cap failure `failed(\`${label} did not pass its checks within ${turnCap} turns.\`)`. Do NOT run the scenariosClash / isolationClash send-back logic, and do not loop again.
  - Prefer extracting the shared success part (guardAndCommit -> recordStage -> task_checked -> refactor -> true) into a small local helper/closure used by both the finish branch and the cap finish, so the finish branch's behaviour stays byte-for-byte identical. Do not change the finish branch's behaviour.
  - Unchanged: a passing unit check before the last turn (no early finish), the red stage at the cap, single-flow (non red/green) tasks, the wall-clock and loop-guard endings, MAX_TASK_TURNS, every prompt, every schema, every existing reason text.

Acceptance Criteria:
- New job-API test file server/src/http/jobsTurnCapFinish.test.ts (model it on an existing red/green job-API test with a scripted fake model and a small taskTurnCap, e.g. server/src/http/jobsRedGreen.test.ts and the turn-cap test server/src/http/jobsWorkerActions.test.ts:207-214) showing:
  (a) a red/green job whose last allowed turn is a green `check` `unit` that passes ends with the task's checks run and the task committed (job not stuck on that task; a commit exists for it), exactly one `turn_cap_finish` event, and no "did not pass its checks within" text in the events;
  (b) the same job but with a scenario that fails ends with today's "did not pass its checks within N turns" failure (in the attempt failure / events as today) and one `turn_cap_finish` event;
  (c) a red/green job whose last allowed turn is in the red stage, and one whose passing green unit check is before the last turn followed by other non-finish actions to the cap, keep today's turn-cap failure with no `turn_cap_finish` event.
  The test must fail before your jobs.ts change (red first: run it before implementing and keep the failing output in your return) and pass after.
- Existing tests pass with assertions unchanged: server/src/http/jobsWorkerActions.test.ts, jobsRedGreen.test.ts, jobsRedSendBack.test.ts, jobsCheckOnlyTask.test.ts.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/jobs.ts (workTask ~3342-3697)
- server/src/jobs/workerActions.ts or wherever runCheckAction is defined (find it)
- server/src/http/jobsRedGreen.test.ts, server/src/http/jobsWorkerActions.test.ts (test patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsTurnCapFinish.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests: no existing test file may change.
- Built red, green, refactor.
- Hard rules (no exception): never push; never commit, merge into or switch to main/master — and in fact make no git commits or branch changes at all (the orchestrator commits). Never run git stash, git reset --hard, git checkout -- <path>, git restore, git clean, or anything that discards uncommitted work; the tree has others' uncommitted files under .harness/evidence/, reports/, server/fixtures/ and server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts — leave them alone. Never restart the owner's server com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you have no reason to make any). No shell polling: no while/until loops, no sleep-and-check; run each command once in the foreground with a timeout; never background a test run. Never copy tokens into any file, log or message. Do not run the full server suite; run only the focused tests below, at most about 8 files per run. Downloads from the normal package registry are allowed if needed.
- Another worker may later edit jobs.ts for FR206 (2) (package restore after a reset); do not implement that part.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsTurnCapFinish.test.ts src/http/jobsWorkerActions.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsCheckOnlyTask.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
