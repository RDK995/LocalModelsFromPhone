TASK

Goal:
Give a job up to three plan attempts (FR68 amended) and make every planning request name each approved scenario with its label and state the coverage rule, with Red-first server-API tests.

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "behaviour change in the job planning loop plus new API-level tests with a scripted fake Ollama".

Relevant Requirements:
FR68 (amended) and AC65 (a) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR68\|AC65' to find them; read those entries in full).

Acceptance Criteria:
- M51zz-AC1: Through the server API with a scripted fake Ollama, a job whose first two plans each leave an approved scenario uncovered gets a third plan attempt, and a third plan that covers every approved scenario carries the job on to its tasks; a job whose three plans all leave a scenario uncovered ends *stuck* with a reason saying the plan was rejected 3 times. These tests fail on the code at c1a14fa.
- M51zz-AC2: The planning request names every approved scenario (by name, with its label) and states that each one, *keeps working* scenarios included, must be listed under a task; a re-plan request still carries the earlier rejection reasons.
- M51zz-AC4: Existing tests that use MAX_PLAN_ATTEMPTS or the planning request still pass in focused subsets run from server/ in the foreground (at least jobsPlan*.test.ts, jobsAllowList.test.ts, taskPlan.test.ts, jobsProposalPlainWords.test.ts), with an expectation of 2 plan attempts changed only to the amended 3; `bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/jobs.ts — MAX_PLAN_ATTEMPTS at ~line 87-88 (doc comment says "One planning attempt plus one re-plan (FR68)" — update it); planTasks() at ~1497-1580 (the loop, the user-message parts, the stuck reason).
- The approved scenario objects: job.approved_scenarios!.proposal.scenarios (find the type and its label field, e.g. in server/src/jobs/ — labels are like new behaviour / keeps working / failure; use the existing label wording the code already uses for scenarios, grep for "keeps_working" or "keeps working").
- Existing tests to imitate and keep green: server/src/http/jobsPlan.test.ts, jobsPlanAllowList.test.ts, jobsPlanTestFile.test.ts, jobsPlanTestOnlyTask.test.ts, jobsStuckReason.test.ts, jobsAllowList.test.ts, server/src/jobs/taskPlan.test.ts (if present), server/src/http/jobsProposalPlainWords.test.ts (style of a scripted fake Ollama).

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlanThirdAttempt.test.ts (new; the AC1/AC2 tests go here)
- existing tests under server/src/ whose expectation of 2 plan attempts (or "rejected 2 times", or an exact planning-request text that now gains the scenario list) must change to the amended behaviour — change ONLY that expectation, nothing else, and list every such file and line in your return.

Constraints:
- Follow existing repository patterns (Bun test, the fake Ollama helpers the existing http job tests use).
- Red first: write the new test, run it against the unchanged jobs.ts and record that it fails (paste the failing line), then implement.
- Keep the earlier rejection reasons in the re-plan request (they are already there; keep them).
- Do not change unrelated behaviour (the system prompt's other rules, other MAX_* constants, the proposer, the red gate).
- Do not introduce dependencies. Do not weaken tests.
- Owner instruction: NEVER run the full `bun test` (it takes ~16 minutes and exceeds the 10-minute shell limit). Run only focused test files, from /Users/ryankenny/Projects/CodingHarnessv2/server, in the FOREGROUND (never run_in_background, never &).
- Do not git commit, git stash, or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsStuckReason.test.ts src/http/jobsAllowList.test.ts src/http/jobsProposalPlainWords.test.ts $(ls src/jobs/taskPlan.test.ts 2>/dev/null) && bun run typecheck
Also grep server/src for any other test that asserts the plan attempt count, "rejected 2 times", or the planning request text, and add those files to the run.

Return:
- Summary
- Files changed
- Tests run (exact command)
- Test result (including the Red failure seen before implementing)
- Unresolved issues
