# M63zzzzzp review, cycle 1

Diff: `git diff fd27e5ca5c0546e0d55962e6636a15d598b6ec51 818ba62d`. Production files: server/src/jobs/jobs.ts, server/src/jobs/interactionDeps.ts. New tests: server/src/http/jobsRedScenariosClashWorkerRuns.test.ts, server/src/http/scenarioReviewRenderStep.test.ts.

## Validation (re-run by reviewer, log `.harness/evidence/M63zzzzzp-review.log`)

- jobsRedScenariosClashWorkerRuns: 10 pass / 0 fail
- jobsRedScenariosClash + jobsRedSendBack + redRules + jobsRedGreen: 36 / 0
- jobsWorkerActions + jobsTurnCapFinish: 19 / 0
- jobsSplitNewTest + jobsSplitReplay04 + jobsSplitReset: 11 / 0
- jobsWorkerEdits + jobsLoopGuards + jobsAllowList: 18 / 0
- scenarioReviewRenderStep + menu/unanswerable/send-back/untestable/retry/put-in group: 54 / 0
- planReplay + redReplay: 16 / 0
- typecheck: exit 0
- Full server suite not run: the owner's standing rule (2026-10-18) is focused groups per milestone, full suite once at batch end.

## Acceptance criteria

Acceptance Criterion:
M63zzzzzp-AC1 - worker runs count; send-back inside the attempt; green-check half + worker half fires; an edit between runs does not pair; a second clash takes today's path.

Implementation Evidence:
server/src/jobs/jobs.ts workerRunClash, recordClashRun, clashIfComplete, sendBackScenariosClash; call at the worker_command push in the check branch; ctx.tree++ at edits, resets, installs, attempt start.

Test Evidence:
server/src/http/jobsRedScenariosClashWorkerRuns.test.ts: replay test (line 198, next turn 9 is red, one clash event, one attempt, no cap), named check actions (236), green+worker (261), worker+green (287), edit between (311), second clash (332).

Result:
PASS

Acceptance Criterion:
M63zzzzzp-AC2 - same-shape re-lock keeps the half across a split; different shape starts empty.

Implementation Evidence:
server/src/jobs/jobs.ts sameTestShape, carryClashMemory (called where red holds).

Test Evidence:
server/src/http/jobsRedScenariosClashWorkerRuns.test.ts lines 452, 482, 493.

Result:
PASS (the stated behaviours are proven; see finding F1 for a scope defect outside the tested cases)

Acceptance Criterion:
M63zzzzzp-AC3 - render-step objection set aside in feature job 1 with a React answer; rewrite with no render step gets the check put back; single job, later job, no framework take today's path.

Implementation Evidence:
server/src/jobs/jobs.ts B1 block before FR217 (1), B2 block where the proposal is accepted, isFirstRenderJob; server/src/jobs/interactionDeps.ts isRenderStepScenario, holdsRenderStep, namesUiFramework, handoffAnswersNameUiFramework.

Test Evidence:
server/src/http/scenarioReviewRenderStep.test.ts lines 203, 216, 226, 245, 257, 266, 275, 286.

Result:
PASS

Acceptance Criterion:
M63zzzzzp-AC4 - no existing expect line changed; prompts and schemas unchanged; typecheck and focused groups pass.

Implementation Evidence:
`git diff --name-status` Baseline..HEAD under server/: only the two new test files added, jobs.ts and interactionDeps.ts modified; no prompt or schema text in the production diff.

Test Evidence:
All focused groups above pass; typecheck exit 0.

Result:
PASS

## Findings

### F1

Severity:
IMPORTANT

Problem:
carryClashMemory takes its source from any other task whose locked red test sits at the same path (the latest such entry in ctx.redTests), not only from the task being re-locked or the task that a split sub-task was made from. ctx.redTests and ctx.clashMemory are never cleared when a task completes (they are deleted only in returnTestToRed, the isolation-clash send-back and sendBackScenariosClash), so a later, independent task of the same job that locks a same-shape test at the same path (for example src/App.test.tsx, with the same imports and the same `App(` / `<App` calls) inherits the earlier task's leftover half, such as unitPassScenariosFail from one of its failed green checks, about that task's scenarios. It also inherits the earlier task's scenarioClashes mark, which moves the mark off the earlier task.

Evidence:
server/src/jobs/jobs.ts, carryClashMemory: `const before = [...ctx.redTests].reverse().find(([other, test]) => other !== task && test.path === locked.path);`. FR232 A3 (requirements.md ~4733) limits the carry to "the task, or a sub-task made from it".

Why it matters:
With a stale half inherited, one real observation in the later task (unit fails while that task's scenarios pass on one tree, which is an ordinary "fix your code" state) completes a false clash. That deletes the locked test, resets the worktree and sends the task back to red. If the mark is inherited instead, the later task's clash guard is turned off before it ever fires. Both behaviours go beyond what FR232 A3 asks for and change FR200 (2) for tasks that have nothing to do with a split.

Suggested correction:
Only carry from the split parent. That is the `original` of the job.task_splits entry whose `into` holds `task`; the split code would need to hand the parent's PlannedTask or its ctx.redTests entry to the sub-task, for example through a ctx map from sub-task to parent. Otherwise start empty. Add a test: two planned tasks in one job with same-shape tests at the same path; the first leaves a half behind; the second must start with no memory and no mark.
