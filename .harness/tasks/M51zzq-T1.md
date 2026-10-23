TASK M51zzq-T1 — locked-check send-back rung and start-over (server)

Tier: Top (opus). Routing: reason_code DIFFICULT_CONCURRENCY/ARCHITECTURE — mid-job lifecycle change: resetting the job branch and worktree, re-running the FR67 step-definition chain after work started, restarting planning and FR71 ladders while the job time budget keeps running; interacts with stop/restart/throw-away.

Goal:
Add FR71's new rung (FR67 amended 2026-10-23): when a task's FR71 retry (attempt 2) and its fresh retry (attempt 3) both fail at the task's *scenario* check on the same approved scenario, and the job's send-back cap is not spent, the job sends its step definitions back to be rewritten (before the split), then the work starts over. Prove it through the server API with a scripted fake Ollama.

Relevant Requirements:
- .harness/requirements.md FR67 (read lines 606-665, especially "A locked check that keeps failing goes back", lines ~647-665), FR71 (lines ~710-720), FR69 (trimmed output, trimFailureOutput), AC77 (lines 1443-1459).

Acceptance Criteria (M51zzq-AC1..AC4; all through the server API with a scripted fake Ollama, no live Mac):
- AC1: when a task's retry and fresh retry both fail at the scenario check on the same approved scenario, the job sends its step definitions back before any split; the step-definition writer's request names the scenario and carries its trimmed failure output (FR69, trimFailureOutput), the worker's reason from its last finish, and the step-definition files being replaced (paths + contents).
- AC2: the rewrite passes the full FR67 chain again (FR79 lint and typecheck, FR78 step-definition review, the TypeScript extra-parameter refusal, the red gate run against the job's starting commit = job.worktree.base_commit) with a fresh 4 attempts (MAX_STEP_DEFINITION_ATTEMPTS); the approved `.feature` files are byte-identical afterwards, a rewrite reply that changes/writes a .feature file is refused (uses an attempt, with a reason), the owner approves nothing again (no new proposal, no waiting_for "approval"); job.frozen_checks is replaced with the new step files' hashes.
- AC3: after the rewrite the job branch and worktree are at the job's starting commit plus the re-committed checks (i.e. the earlier task commits are no longer on the branch); the discarded task commit shas (and their subjects) are kept in the job record; planning runs afresh (FR68's MAX_PLAN_ATTEMPTS = 3) and each task gets a fresh FR71 ladder and attempt cap; FR71's job time budget is NOT reset (the original budget start and paused time carry over — prove it with limits.clock / jobBudgetMs); the job record carries a send-back note naming the scenario and why (see Data contract) and the job does not wait for the owner (waiting_for stays null; it goes straight on).
- AC4: this send-back and FR67's mislabel send-back (sendBackMislabelled) share the cap of 2 per job (MAX_MISLABEL_SEND_BACKS) — count both kinds in both places; once the cap is spent the task goes on to the split, the owner question and the attempt cap as before; the rung does not fire when either of the two failures is a lint, typecheck or unit-test failure, or when the retry and fresh retry fail on different scenarios.

Data contract (fixed — a parallel mobile task depends on it; do not rename):
- In server/src/jobs/jobStore.ts add to Job: `locked_check_send_backs?: LockedCheckSendBack[]` (absent on older records; load() may default it to []), exported interface:
  `export interface LockedCheckSendBack { at: string; task: number; scenario: string; reason: string; output: string; worker_reason: string; replaced_files: string[]; discarded_commits: Array<{ sha: string; subject: string }>; }`
  `reason` is a short plain-words sentence naming the scenario and why, e.g. `Scenario "X" failed the same way on the retry and the fresh retry of task 1, so its step definitions were sent back to be rewritten.`; `output` is the trimmed failure output.
- Push an event `{ kind: "step_definitions_sent_back", detail: <reason> }` when it fires, and an event when the rewritten checks are frozen and work restarts (e.g. "checks_frozen" as today, then planning).

Design constraints (decisions already taken — follow them):
- Rung position in climbLadder (server/src/jobs/jobs.ts ~1849-1938): evaluate after attempt n === 3 fails (attempt 2 = "retry with failure output", attempt 3 = fresh retry after resetJobWorktree), before the split. Condition: the attempt-2 failure and the attempt-3 failure both have check === the scenarios check, and their `scenarios` lists share at least one scenario name (use the shared one; if several, the first of attempt 3's). Keep the previous failure (attempt 2's) available for comparison — today ladder.failure is overwritten. Subtasks of a split inherit their parent's ladder copy; the rung only applies on that task's own retry/fresh-retry pair.
- The worker's reason from its last finish: the reason the worker gave in its last finish action of attempt 3 (look at workTask / the finish action in workerActions; if not currently retained, retain it on the AttemptFailure). If the worker never finished, use an empty string and say so in the request ("the worker gave no reason").
- Reuse the existing step-definition stage (writeStepDefinitions, ~1250-1615) rather than copying it: parametrise it with an optional rewrite context (scenario, trimmed output, worker reason, replaced files) that adds a clearly-labelled section to the writer's request, and that refuses any reply writing a `.feature` file. Fresh 4 attempts. In rewrite mode, a mislabel streak must NOT send the job back to the proposer (that would change the approved features, which FR67 forbids here); treat it as an ordinary chain failure using an attempt; after 4 attempts the job is stuck as today.
- The rewrite runs after the branch/worktree are reset to job.worktree.base_commit (git reset --hard on the job branch inside the job worktree only; the job never touches other branches), so the red gate runs against the starting commit. Re-write the approved .feature files exactly as originally written and verify byte-identity against the old frozen hashes. Commit the checks as the original stage does. The old step-definition files are the ones replaced.
- Then start over: planning afresh and fresh ladders, carrying the job budget start/paused time (e.g. pass them into runJob, or persist them on the job). FR87 setup clock: the rewrite is not "setup" for FR87 purposes unless the existing code makes that natural — do not reset setup_ms.
- Phone: no mobile change in this task (separate task renders locked_check_send_backs).
- Make sure stop, throw-away and server restart (FR75 resume) of a job during the rewrite behave sensibly by following the existing patterns for a job in the "checking" stage; add no new owner-facing state.
- Any existing behaviour and tests for the mislabel send-back, red gate, ladder, split, stuck view and job budget must keep passing unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (climbLadder, workTask, writeStepDefinitions, sendBackMislabelled, runJob, planTasks, stuckWithView)
- server/src/jobs/jobStore.ts, server/src/jobs/worktree.ts, server/src/jobs/trimOutput.ts
- Test patterns: server/src/http/jobsLadder.test.ts, server/src/http/jobsMislabelSendBack.test.ts, server/src/http/jobsStuckReason.test.ts, server/src/http/jobsRedGate.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/jobs/worktree.ts
- server/src/jobs/workerActions.ts (only if needed to retain the finish reason)
- server/src/http/jobsLockedCheckSendBack.test.ts (new)
- .harness/evidence/M51zzq-T1-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- Do not introduce dependencies. Do not weaken or edit existing tests.
- Red -> Green -> Refactor (read /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/engineering-practices.md).
- Never run the full server suite (it takes ~16 min, over the shell cap). Never run anything in the background. No live Mac job, no server restart, do not touch .harness/evidence/M51zzi/.
- Commit nothing; the orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLadder.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsStuckReason.test.ts src/http/jobsRedGate.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
