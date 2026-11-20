TASK  M63zzzzzzw T3 — a locked check that says it is impossible stops the task at once
Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one new early exit in the task ladder next to an existing analogous rule (FR246 (3)), with an existing HTTP-level test to copy.

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzw-rules.txt first.

Goal:
In a menu job, a task attempt that ends with an approved (locked) scenario failing at a step whose message says the check itself cannot run makes the job stuck straight away, after that one attempt, with an event and a plain reason — before any red send-back, dispute, split, task question, retry or further attempt.

Relevant Requirements:
FR259 (3) and (4); AC258. Full text: .harness/requirements.md lines 5670-5712 (part (3) at ~5706-5711). Milestone: .harness/milestones.md section "## M63zzzzzzw" (criterion M63zzzzzzw-AC5).

Acceptance Criteria:
- The four "impossible check" message fragments (from the TypeScript and Python menu step files): "no project command was run before this step", "nothing was opened before this step", "no component was rendered and no page was read before this step", "no function was called before this step". Put them in one exported constant (e.g. in server/src/jobs/lockedFailure.ts, next to lockedFailureOf, with a small exported helper `impossibleCheckOf(output)` returning the LockedFailure when lockedFailureOf(output) parses and its message contains one of the fragments, else null). Do NOT change lockedFailureOf's existing behaviour.
- In server/src/jobs/jobs.ts, in the task attempt loop (the failure handling around lines ~3355-3480; FR246 (3) is at ~3470): when `this.isMenuJob(job)` and `result.check === "scenarios"` and the failing scenarios include one of the task's approved scenarios (scenariosOf(result, task.scenarios) non-empty — use the same helper sameLockedScenario uses) and impossibleCheckOf(result.output) is non-null:
  push an event `{ kind: "task_locked_check_impossible", detail: "task <n>: <reason>" }`, save, and make the job stuck via `this.stuckWithView(job, ctx, task, reason, stuck); return false;` (same as FR246 (3) does).
  Reason (plain words): `The approved check "<scenario>" failed at step "<step>" with "<message>": this check cannot run in this order, so it cannot be passed by changing the code.` (naming scenario, step, message).
  Placement: on the FIRST such attempt, before the `result.sendBack` red send-back block, before attemptEndFixedRules / decideOffLimits / disputeRedTest, before the attempt cap, retries, locked-check rung, forced red send-back, split and task question. Make sure what the stuck view / job record reports reflects this attempt (read stuckWithView and what it reads from ctx/ladder — e.g. record ladder.failure / ctx.last / the ctx.steps line for this attempt first if the stuck view relies on them; mirror the order the existing code records an attempt).
- Every other failure keeps today's path exactly, FR246 (3) included (jobsLockedSameFailure.test.ts must still pass unchanged). A non-menu job is unaffected.
- New test file server/src/http/jobsImpossibleCheck.test.ts, built like server/src/http/jobsLockedSameFailure.test.ts (copy its set-up): a menu job whose task's scenarios check fails with THIS RUN's output (below) ends stuck after exactly ONE task attempt, with a `task_locked_check_impossible` event whose detail names the scenario "Submitting the form logs the typed value to the console", the step `Then the command output contains "Test Value 123"` and the message; no task question was asked (no task question event / no question model call), no split asked for (no split model call / task_split events), no second attempt (worker called once). A second case: the same set-up with an ordinary scenario failure message (e.g. `AssertionError [ERR_ASSERTION]: the page has no element matching "#x"`) does NOT stop after one attempt (today's path: a retry follows). Also unit cases for impossibleCheckOf in the new test file or in a new server/src/jobs/impossibleCheck.test.ts (each of the four messages matches; an ordinary message and unparsable output give null).
  This run's scenarios check output (job 00d3735b, run 2026-11-20T08-09-54-946Z-h2jqf4; use verbatim, worktree paths may be shortened):
```
.........F.

Failed scenarios:
  1) Submitting the form logs the typed value to the console # features/job-00d3735b-c48a-49c1-b71d-105433c03e7a.feature:8
       Then the command output contains "Test Value 123" # features/steps/ken-menu.steps.ts:165
           AssertionError [ERR_ASSERTION]: the command output contains "Test Value 123": no project command was run before this step
               + expected - actual
           
               -false
               +true
           
               at commandNow (/tmp/worktree/features/steps/ken-menu.steps.ts:79
```

Relevant Files:
- server/src/jobs/jobs.ts (~3340-3500 task ladder; sameLockedScenario / scenariosOf ~554; stuckWithView)
- server/src/jobs/lockedFailure.ts
- server/src/http/jobsLockedSameFailure.test.ts (set-up to copy)
- server/src/jobs/lockedFailure.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/lockedFailure.ts (additions only)
- server/src/http/jobsImpossibleCheck.test.ts (new)
- server/src/jobs/impossibleCheck.test.ts (new, optional)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No existing test file edited.
- No prompt text, reply schema, check name, attempt cap or turn cap changes.

Tests:
- cd server && bun test src/http/jobsImpossibleCheck.test.ts src/http/jobsLockedSameFailure.test.ts src/jobs/lockedFailure.test.ts (plus src/jobs/impossibleCheck.test.ts if you create it)
- cd server && bun test src/jobs/planReplay.test.ts
- cd server && bun test src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Unresolved issues
