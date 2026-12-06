# M40a cycle 1 review

Verdict: CHANGES REQUIRED (1 IMPORTANT, 1 OPTIONAL; AC1 PASS, AC2 PASS)
Validation: full command exit 0 (taskPlan+trim 13 pass; jobsPlan+jobsChecks 18 pass; server 705 pass; server tsc clean; mobile 850 pass; mobile tsc clean). Log .harness/evidence/M40a-review.log

Acceptance Criterion: M40a-AC1
Implementation Evidence: server/src/jobs/taskPlan.ts (PLAN_SCHEMA, validatePlan, pathInsideWorktree); server/src/jobs/jobs.ts planTasks (MAX_PLAN_ATTEMPTS=2, stuck), workTask (think:false, num_predict, num_ctx, keep_alive:-1), chatLogged (FR41 fields); jobModel.ts JobCallLog
Test Evidence: server/src/http/jobsPlan.test.ts (valid plan accepted; 5 bad-plan cases rejected+re-planned then stuck; worker request options and FR41 log fields asserted); server/src/jobs/taskPlan.test.ts
Result: PASS

Acceptance Criterion: M40a-AC2
Implementation Evidence: server/src/jobs/taskChecks.ts (planChecks order lint/typecheck/unit/scenarios, runTaskChecks stops at first non-zero exit); server/src/jobs/trimOutput.ts; server/src/jobs/jobs.ts workTask/checkTask (finish never trusted; failure output becomes next user message); no commit in this part
Test Evidence: server/src/http/jobsChecks.test.ts (lint/typecheck/unit failures stop the run with later checks absent; assertion text without node_modules frames in next worker request; "all tests pass" finish not believed, commit count unchanged; all four checks pass in order); server/src/jobs/trimOutput.test.ts
Result: PASS

Severity: IMPORTANT
Problem: No test shows the fourth check (the task's scenarios) ever failing. Every API test either stops at lint/typecheck/unit or passes all four. Separately confirmed: the kit's `bun run scenarios --name '^No such scenario$'` prints "0 scenarios" and exits 0, so a scenario filter that matches nothing passes silently and the test suite would not notice.
Evidence: server/src/http/jobsChecks.test.ts cases list (lines ~114-118) covers lint/typecheck/unit only; server/src/jobs/taskChecks.ts planChecks scenarios argv; reviewer run in a copy of kits/typescript: no-match filter exit 0, matching filter on broken greet.ts exit 1.
Why it matters: FR69/AC2 rely on the scenario check being what decides a task delivers its approved scenarios; its failure path and the feedback it sends are unproven at the API level, and a vacuous pass would let a task be marked task_checked without its scenario running.
Suggested correction: Add an API test in jobsChecks.test.ts where the edit passes lint, typecheck and the unit test but fails the "Shout at Ann" scenario (e.g. loud mode returns "HELLO ANN" without the comma), asserting checks == [lint:ok, typecheck:ok, unit:ok, scenarios:fail], no task_checked, and the next worker request containing the cucumber AssertionError. Optionally also treat a scenario run reporting 0 scenarios as a failure.

Severity: OPTIONAL
Problem: The model-chosen `unit_test_command` is executed as given (split on spaces, no shell) with no allow-list, so a plan can run any executable in the worktree.
Evidence: server/src/jobs/taskChecks.ts planChecks `words(task.unit_test_command)`; server/src/jobs/taskPlan.ts validatePlan does not inspect it. Recorded in milestones.md M40a notes as FR70/M44.
Why it matters: Until M44 lands, a bad plan can run arbitrary commands on the Mac.
Suggested correction: Cheap interim guard in validatePlan: reject a unit_test_command whose first words differ from the project's `commands.unit`; or leave for M44 as recorded.
