TASK  M51ze-T2 — the M51ze-AC1 API test also shows the test file was absent and that the job went on to its tasks

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two assertions added to one existing new test, whose content this packet states; test file only".

Goal:
In server/src/http/jobsPlanTestFile.test.ts, the test `it("M51ze-AC1: a plan whose task 1 runs task 2's absent test file is sent back with the reason; the corrected re-plan is accepted", ...)` (l.102-115) currently stops at `plan_accepted`. Add, without removing or loosening any existing assertion:
1. Absence: before the job is created (or at the start of the test), assert that `tests/test_farewell.py` does not exist in the pydemo fixture project (`expect(existsSync(join(<pydemo project dir>, "tests/test_farewell.py"))).toBe(false)`). Find the project directory the same way the file's setup creates it (`createProject(configFile, { name: "pydemo", ... })` with `projects_root: join(base, "root")`, so likely `join(base, "root", "pydemo")`; confirm by reading createProject in server/src/jobs/createProject.ts or the response of createProject). Also assert, from the job record, that the job's worktree (`job.worktree.path`, if exposed on the job JSON) had no `tests/test_farewell.py` when the first plan was checked — only if that can be asserted reliably; the project-directory assertion is required, this one is optional.
2. Goes on to its tasks: after `plan_accepted`, wait until the job shows it started task 1's work, and assert it. Use whatever the server records when task 1 begins: e.g. a `model_calls` entry whose `step` is the worker-turn step (read server/src/jobs/jobs.ts to find the step name used for worker turns, and the event kinds such as `tasks_checked` at jobs.ts l.1259), or a fake-Ollama request after the accepted plan that is a worker-turn request. Wait with the file's existing `waitUntil(id, predicate, label)` helper. The fake Ollama returns `"{}"` once its scripted replies run out; that is fine — the assertion is only that task work began, not that it succeeded. Rename the test title to end "...; the corrected re-plan is accepted and the job goes on to its tasks" (keep the `M51ze-AC1:` prefix).

Relevant Requirements:
FR68 (.harness/requirements.md l.620-636). Milestone M51ze in .harness/milestones.md.

Acceptance Criteria:
- M51ze-AC1: Through the server API with a scripted fake Ollama, a Python job whose first plan gives task 1 the unit test command `pytest tests/test_farewell.py` while `tests/test_farewell.py` is not in the worktree and is listed only in task 2's files (run 7 job 04 form) has that plan sent back with a reason naming task 1 and `tests/test_farewell.py`; the re-plan request the fake Ollama receives carries the reason, and a corrected re-plan is accepted and the job goes on to its tasks.
- M51ze-AC4: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/http/jobsPlanTestFile.test.ts (whole file, ~126 lines; helpers `approved`, `waitUntil`, `planRequests`, `kinds`)
- server/src/jobs/jobs.ts (read only: worker-turn model-call step name; events around l.1259)
- server/src/jobs/createProject.ts (read only: project directory)

Files Allowed To Change:
- server/src/http/jobsPlanTestFile.test.ts

Constraints:
- Test file only; no production code change. Do not remove or loosen any existing assertion. No new dependencies.
- Do not use git stash; do not commit.
- Make sure the new waits do not make the test hang: the test's timeout stays 240000 ms, and the M51ze-AC3 test that follows must still pass (if the AC1 job's continuing task work interferes with AC3's `requests`/`replies` arrays, handle that within this file, e.g. by waiting for the AC1 job to settle or by filtering requests by job, without weakening AC3's assertions).
- If the server exposes no observable sign that task work began, stop and report it under Unresolved issues with Result FAIL.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanTestFile.test.ts src/jobs/taskPlan.test.ts src/http/jobsPlanAllowList.test.ts && bun run typecheck

(Only this test file changes, so the full suite is not needed for this task; run the focused files three times in a row to show the test is not flaky, and append each run's output and exit status to .harness/evidence/M51ze-T2-worker.log.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
