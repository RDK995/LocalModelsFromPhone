TASK (M63zzzzzzi T3, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a fixed parse of check output plus one new stop rung in the task ladder, route-tested)

Goal:
In a menu job, at the point the task ladder would ask the task question, when the task's last two attempts that reached a check both failed the scenarios check on the same scenario at the same failing step with the same assertion message, no question is asked: the job becomes stuck with a plain reason naming the scenario, the step and the message, saying the approved check cannot be passed by changing the code. A different message keeps today's path (the question is asked).

Relevant Requirements:
.harness/requirements.md FR246 part (3) and (4) (lines 5178-5224), AC245 (lines 7158-7164). Milestone: .harness/milestones.md section "## M63zzzzzzi" (### Outcome, "Fix (FR246 (3))"). Diagnosis: .harness/evidence/e2e/2026-11-16T22-57-15-970Z-7wci94/diagnosis.md; the run folder's jobs/ holds job 56651339's real scenarios-check output (failing step, `no "button" element has this text (found: ["Add"])`) — use it as the realistic sample for the parser test.

Context (already committed): T1 9f6a7492 (browser-part set-aside), T2 79292337 (removed-item refusal in the scenario review). Do not change their behaviour.

Design (agreed at planning):
- A pure exported helper (new small module server/src/jobs/lockedFailure.ts, e.g. lockedFailureOf(output: string): { step: string; message: string } | null). Fixed parse of a scenarios-check (cucumber) output: step = the failing step line (the step marked failed in cucumber's output, e.g. the line with the ✖ / "failed" marker, trimmed of the marker and location suffix); message = the first line starting with "AssertionError" or otherwise the first assertion/error message line following the failing step (trimmed). Null when either cannot be found. Read real outputs (the run folder, and how server/src/jobs/jobs.ts failingScenarios() parses the same output) to choose the markers; state your rule in the module's doc comment.
- server/src/jobs/jobs.ts ladder (~line 3359), right BEFORE `if (!ladder.asked) {`: when this.isMenuJob(job), and the current failure `result` and `prior` (the local captured at ~3257 = the latest EARLIER attempt that reached a check; note ladder.checked has already been overwritten with `result` by then, so use `prior`) both have check "scenarios", share a failing scenario (reuse sameLockedScenario(prior, result, task.scenarios) or an equivalent), and lockedFailureOf(...) of both outputs is non-null with equal step and equal message: record an event (kind "task_locked_check_same_failure", detail naming the scenario, step and message), then this.stuckWithView(job, ctx, task, <plain reason>, stuck) and return false. Plain reason, e.g.: `The approved check "<scenario>" failed twice at the same step "<step>" with the same message "<message>"; it cannot be passed by changing the code.` No task question is asked. Only applies while !ladder.asked (the place the question would be asked); otherwise unchanged.
- Everything else in the ladder (attempt cap, retries, split, question, stop answers) unchanged.

Acceptance Criteria (M63zzzzzzi-AC3):
- New unit test server/src/jobs/lockedFailure.test.ts: the real run's output parses to its step and `no "button" element has this text (found: ["Add"])`-style message; two outputs differing only in message give different messages; an output with no failing step gives null.
- New route test server/src/http/jobsLockedSameFailure.test.ts in the style of the menu ladder test in server/src/http/jobsCheckMenuGate.test.ts (~lines 220-246; copy its helpers, do not edit that file), with an attempt cap high enough to reach the question (e.g. 6): (a) a menu job's task that fails the same locked scenario step with the same message on every attempt goes through split and then becomes stuck at the question point with the reason naming the scenario, step and message; there is no task_question event and the event task_locked_check_same_failure is recorded; (b) the same but the last attempt before the question point fails with a different message -> the task question is asked as today (task_question event present).
- Red first: save the failing output to .harness/evidence/M63zzzzzzi-T3-red.log.
- Every existing test in the Tests line passes with no expect line changed.

Relevant Files:
- server/src/jobs/jobs.ts (sameLockedScenario ~544, failingScenarios, ladder ~3250-3370)
- server/src/http/jobsCheckMenuGate.test.ts, server/src/http/jobsLadder.test.ts, server/src/http/jobsStopAnswer.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/lockedFailure.ts (new)
- server/src/jobs/lockedFailure.test.ts (new)
- server/src/http/jobsLockedSameFailure.test.ts (new)
- .harness/evidence/M63zzzzzzi-T3-red.log (new), .harness/evidence/M63zzzzzzi-T3-worker.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzi-rules.txt and follow every line.
- No prompt, reply schema, menu phrase or known-good reply change.

Tests:
cd server && bun test src/jobs/lockedFailure.test.ts src/http/jobsLockedSameFailure.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsLadder.test.ts src/http/jobsStopAnswer.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsLockedCheckSendBack.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
