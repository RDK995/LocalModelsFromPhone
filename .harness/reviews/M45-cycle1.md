# M45 review, cycle 1

Verdict: CHANGES REQUIRED
Diff: e96480074bf4964a64fb8297f2a0f8a55cddb807..aed7663 (branch m45-failing-task-ladder)
Validation re-run by reviewer: .harness/evidence/M45-review.log (server 919/0, mobile 850/0, both typechecks exit 0)
Architecture: no drift; all changes inside C16 (server/src/jobs) and its route file.

## Acceptance criteria and findings

Acceptance Criterion: M45-AC4 all existing tests pass
Implementation Evidence: whole tree at aed7663
Test Evidence: re-run by reviewer: server 919 pass 0 fail (exit 0), tsc exit 0; mobile 850 pass 0 fail, tsc exit 0 — .harness/evidence/M45-review.log
Result: PASS

Acceptance Criterion: M45-AC1 ladder order: retry with real failure output, retry with thinking, one split, MC question answered via API
Implementation Evidence: server/src/jobs/jobs.ts climbLadder/splitTask/askTaskQuestion/answerTaskQuestion; server/src/http/jobRoutes.ts POST /v1/jobs/{id}/task-question
Test Evidence: server/src/http/jobsLadder.test.ts tests 1-2 (event order, think flags, failure output in fresh conversation, split plan call, 400/404/409 on question route)
Result: PASS

Acceptance Criterion: M45-AC2 attempt cap / job time budget / same scenario across tasks -> stuck with view; branch, commits, worktree kept
Implementation Evidence: jobs.ts climbLadder + stuckWithView, workTask budget check; jobModel.ts MAX_TASK_ATTEMPTS=5, MAX_JOB_MS=60min; taskChecks.ts failingScenarios
Test Evidence: jobsLadder.test.ts tests 1 (default cap 5; 1h owner wait under default 60-min budget not counted), 3 (budget), 4 (3 tasks same scenario); expectKept checks worktree, branch, commits
Result: PASS

Acceptance Criterion: M45-AC3 from stuck: send back counts toward FR72 limit of 2; throw away (confirmed) deletes worktree and branch
Implementation Evidence: jobs.ts sendBack (accepts stuck, clears stuck view), throwAway
Test Evidence: server/src/http/jobsStuckExits.test.ts (stuck->send-back->sign-off->send-back->limit; stuck->stuck->limit; throw away confirm)
Result: PASS (tested path is ladder-stuck jobs; see IMPORTANT finding F1 for stuck jobs without frozen checks)

Severity: IMPORTANT
Problem: sendBack now accepts any stuck job that has a worktree, but a job that became stuck before its checks were frozen (red gate / step-definition failure in writeAndProveChecks) has frozen_checks null. scheduler.add -> startJob(job) takes the `fresh` branch and calls createWorktree, whose `git worktree add -b ken-code/<id>` fails because the branch already exists. The job goes straight back to stuck ("Could not create the job's worktree") and a send-back round (of the 2 allowed) has been used for nothing; no planning round with the note runs.
Evidence: server/src/jobs/jobs.ts sendBack (line ~306 state check), startJob (line ~561 `fresh = !job.frozen_checks` -> createWorktree), createWorktree (line ~645), server/src/jobs/worktree.ts:35 (`git worktree add -b`)
Why it matters: FR71/FR72 promise that from stuck a send-back starts one more round; for this class of stuck job the owner is told it was accepted, loses a round and gets nothing. Not covered by any test.
Suggested correction: in sendBack, refuse with 409 wrong_state when `!job.frozen_checks` (message: only throw away is possible before the checks are frozen), and add an API test driving a red-gate-stuck job to that 409. (Alternative: route such a job to writeAndProveChecks on the existing worktree, but FR72's round is defined as FR68-FR69 with frozen scenarios, so refusing is the simpler and more faithful fix.)

Severity: OPTIONAL
Problem: The same-scenario rule counts split subtasks as different tasks from their parent (ctx.scenarioTasks keyed by PlannedTask object), so a parent plus two of its own subtasks failing the same scenario makes the job stuck as "failed in 3 different tasks", skipping the second subtask's question step.
Evidence: server/src/jobs/jobs.ts climbLadder, scenarioTasks loop (SAME_SCENARIO_TASKS)
Why it matters: "across tasks" in FR71 plausibly means across planned tasks, not one task and its split pieces; could stop jobs earlier than intended.
Suggested correction: when splitting, record the subtasks under the parent's identity for the scenario count (e.g. map subtask -> root task), or document the intended reading in the FR71 Decisions.

Severity: OPTIONAL
Problem: The 8 pre-existing job test files now set taskAttemptCap: 1. Assertions are unchanged and still prove what they were written for (each failure ends a task attempt and, with one attempt allowed, the job); the only lost guarantee is that those specific failure kinds (turn cap, wall clock, loop guard, guards) enter the ladder under defaults, which is covered generically by jobsLadder.test.ts via the scenarios check only.
Evidence: server/src/http/jobs{AllowList,Checks,FailFirst,Guards,LoopGuards,Packages,Plan,WorkerActions}.test.ts createServer taskLimits
Why it matters: not a weakening; noted for the record as requested.
Suggested correction: none required; optionally one ladder test where the attempt failure is a loop guard or wall-clock limit rather than a scenarios check.
