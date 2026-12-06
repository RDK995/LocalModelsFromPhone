TASK  M51zi-T2 — the planning request says a new test goes in the same task as its code, and API tests prove the plan check's new reason and fix wording reach the planner's retry

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one sentence appended to the planner system prompt from an exported constant, plus API tests copied from an existing test file's pattern with every assertion stated in this packet".

Goal:
M51zi-T1 (already committed) changed server/src/jobs/taskPlan.ts: every validatePlan reason now ends with how to fix it, a new rule sends back a later task that only adds new test files for code an earlier task changes (reason contains "Put a new test in the same task as the code it tests"), and it exports `NEW_TEST_SAME_TASK_RULE` (read its exact text in taskPlan.ts next to UNIT_TEST_FILE_RULE).

1. server/src/jobs/jobs.ts, planner system prompt (l.1326-1342; the rule sentences at l.1332-1335 end with `+ unitRules.sentence + " " + UNIT_TEST_FILE_RULE + " Reply with JSON only."`): add `" " + NEW_TEST_SAME_TASK_RULE` directly after UNIT_TEST_FILE_RULE (before " Reply with JSON only."), importing it from "./taskPlan" alongside UNIT_TEST_FILE_RULE. Change nothing else in jobs.ts.

2. NEW test file server/src/http/jobsPlanTestOnlyTask.test.ts. Copy the set-up of server/src/http/jobsPlanTestFile.test.ts (l.1-91: temp base dir, fake Ollama with `replies`/`requests`, createServer with the same jobs options, post/get/waitUntil, pyProposal, pySteps, `approved()`, `planRequests()`, `kinds()`, and the "setup: a ready Python project" test creating project "pydemo"). Use your own temp-dir prefix ("jobs-plan-testonly-"). Then, in `describe("plan check fix wording and test-only tasks (M51zi)")`:
   Plans (Python project "pydemo", approved scenario name "A scenario"):
   - codeOnly = { goal: "write farewell", files: ["src/kit/farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["A scenario"] }
     NOTE: with this command codeOnly is itself also rejected for running an absent test file; that is fine — assertions below use toContain only.
   - testOnly = { goal: "test farewell", files: ["tests/test_farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: [] }
   - good = { goal: "write farewell", files: ["src/kit/farewell.py", "tests/test_farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["A scenario"] }
   - invented = { ...good, scenarios: ["A scenario", "Invented"] }
   Tests (name each with its AC id):
   a. `M51zi-AC1: a later task that only adds a new test file for code an earlier task changes is sent back with the reason, the retry request carries it, and a plan with the test in the code's task is accepted`:
      id = await approved([plan(codeOnly, testOnly), plan(good)]); job = waitUntil plan_accepted.
      calls = job.model_calls.filter(c => c.step === "plan"); expect calls[0].outcome "invalid"; calls[0].detail toContain "Task 2 only adds the new test file(s)" and toContain "Put a new test in the same task as the code it tests".
      plans = planRequests(); expect plans[1].messages[1].content toContain "Your previous plan was rejected" and toContain "Put a new test in the same task as the code it tests".
      expect job.plan.tasks.length 1 and job.plan.tasks[0].files toContain "tests/test_farewell.py".
      Then let the job settle exactly like jobsPlanTestFile.test.ts l.118-120 (wait for a worker turn, then for state not queued/running).
   b. `M51zi-AC2: the retry request after a rejected plan contains how to fix it`:
      id = await approved([plan(invented), plan(good)]); waitUntil plan_accepted; plans = planRequests();
      expect plans[1].messages[1].content toContain 'Task 1 names the scenario "Invented", which is not one of the approved scenarios.' and toContain 'Use the exact name of an approved scenario, or remove "Invented" from task 1.'
      (If T1's committed wording for that path differs, use the committed taskPlan.ts text verbatim and say so in your return.) Settle the job as in (a).
   c. `M51zi-AC3: the planning request says a new test goes in the same task as the code it tests`:
      id = await approved([plan(good)]); waitUntil plan_accepted; const [p] = planRequests(); system = p.messages[0].content;
      expect(system).toContain(NEW_TEST_SAME_TASK_RULE); expect(system).toContain("same task as the code it tests"); expect(system).toContain(UNIT_TEST_FILE_RULE).
   Timeouts 240000 per test, as in the copied file.

Red first: write the test file, run it, see (c) fail before step 1 (a and b should already pass after T1 — record that). Then make the jobs.ts change and rerun.

Relevant Requirements:
AC55 (.harness/requirements.md l.1079-1083). Milestone M51zi in .harness/milestones.md (search "## M51zi").

Acceptance Criteria (this task's part):
- M51zi-AC1 (API part): through the server API with a scripted fake Ollama, the test-only-later-task plan is sent back with the reason and the retry request carries it; the plan with the test in the code's task is accepted.
- M51zi-AC2 (API part): the retry request after a rejected plan contains the fix wording.
- M51zi-AC3: the planning request the fake Ollama receives contains the one sentence; existing plan-check tests still pass unchanged.

Relevant Files:
- server/src/http/jobsPlanTestFile.test.ts (pattern to copy; read only)
- server/src/jobs/jobs.ts l.1290-1390 (planner prompt and retry loop)
- server/src/jobs/taskPlan.ts (NEW_TEST_SAME_TASK_RULE, reason texts; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts (only the import and the one prompt concatenation)
- server/src/http/jobsPlanTestOnlyTask.test.ts (new)
- .harness/evidence/M51zi-T2-worker.log (your log: commands run and their output tails)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken, delete or edit any existing test or assertion. If an existing test fails, do not edit it — report it under Unresolved issues and return FAIL.
- No real Ollama, no live server outside the test, nothing under ~/Projects/ken-code or ~/.phone-models.
- Do not use git stash; do not commit (the orchestrator commits). Do not change files under .harness/ except your worker log.
- Never run plain `bun test` with no files (the full suite takes ~16 minutes, over the 10-minute shell cap). Run the focused files below in the foreground.

Tests:
cd server && bun test src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanAllowList.test.ts src/jobs/taskPlan.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
