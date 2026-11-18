TASK (M63zzzzzzp T1b, Cheap / haiku, reason_code BOUNDED_LOW_RISK: a new route test written from assertions this packet states, copying an existing route test's pattern; no production code)

Read first: .harness/tasks/_M63zzzzzzp-rules.txt.

Goal:
Prove through the jobs HTTP route that when a red test has a floating user-event call, the job records a red_test_paths_corrected event from row user-event-awaited and the worker's red-held feedback contains the sentence "user-event calls return promises; they were awaited". T1 (committed f6c3e957) built this; only the route-level test is missing.

Relevant Requirements:
FR253 (1); AC1 of milestone M63zzzzzzp in .harness/milestones.md (~line 4440).

Acceptance Criteria (verbatim, the part this task covers):
- M63zzzzzzp-AC1: ... a red_test_paths_corrected event from row user-event-awaited is recorded and the worker told in one sentence ...

Required design:
- New file server/src/http/jobsRedUserEvent.test.ts, copying the structure of server/src/http/jobsRedMatcherMessage.test.ts or server/src/http/jobsRedContainerText.test.ts (pick whichever is closest; read both briefly) — same fake model/worker setup, same way of reading job.events and the feedback the worker gets next.
- The red test the fake worker writes imports `userEvent from "@testing-library/user-event"`, does `const user = userEvent.setup();` and a floating `user.click(...)` inside a non-async test callback. If the existing pattern's project cannot run a user-event test, it is enough that the red stage's content check rewrites it: assert on the events and feedback, not on green passing.
- Assert: (a) job.events has an event with kind "red_test_paths_corrected" whose detail equals ruleReason("user-event-awaited", 1, <test file>, <awaited list>) or at least contains the text that ruleReason produces for it (import ruleReason from server/src/jobs/redRules.ts and compare like the pattern test does); (b) the feedback delivered to the worker contains ruleFeedback("user-event-awaited"); (c) the locked test file on disk contains `await user.click(`.
- If that red reaches the red-held feedback path only under conditions the pattern test sets up, use those same conditions.

Files Allowed To Change:
- server/src/http/jobsRedUserEvent.test.ts (new)

Constraints:
- Test only; no production change. If the test cannot pass without a production change, return FAIL naming what is missing.
- See the rules file.

Tests:
cd server && bun test src/http/jobsRedUserEvent.test.ts src/http/jobsRedMatcherMessage.test.ts
(once at the end: cd server && bun run typecheck ; cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
