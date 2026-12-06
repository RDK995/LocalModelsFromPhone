## M51ze — A plan whose task runs a unit test file that does not exist yet and is not one of that task's files is sent back with the reason

Status: DONE

### Outcome

b-04-A (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis b option 04-A). In run 7 job 04 the plan gave task 1 the unit test command `pytest tests/test_farewell.py`, but that test file was task 2's and task 1 might only edit src/kit/farewell.py; every unit check exited 4 "file not found" (18 of 18) and the task hit its 5-attempt cap. validatePlan (server/src/jobs/taskPlan.ts) had no check. A plan is now sent back, through FR68's existing re-plan rule (one re-plan, then stuck), when a task's unit test command names a test file that is neither in the job's worktree at plan time nor one of that task's own files, with a reason naming the task and the path; and the planning prompt carries one sentence saying the unit test file must already exist or be one of the task's files. Read as within FR68 ("its unit test command" must run that task's unit tests; the same shape as M51l's send-back of a unit command the allow-list refuses, which needed no requirements change). A test name inside an existing file (`path::test_x`) is checked by its file only. After M51zd. Second of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 2 production files, taskPlan.ts and jobs.ts; about 1-2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC47, AC49, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51ze.md — RECORDED - 4/4 files attributed; component C16; 3 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51ze-AC1**: Through the server API with a scripted fake Ollama, a Python job whose first plan gives task 1 the unit test command `pytest tests/test_farewell.py` while `tests/test_farewell.py` is not in the worktree and is listed only in task 2's files (run 7 job 04 form) has that plan sent back with a reason naming task 1 and `tests/test_farewell.py`; the re-plan request the fake Ollama receives carries the reason, and a corrected re-plan is accepted and the job goes on to its tasks.
- [x] **M51ze-AC2**: In tests, the plan check accepts a unit test command whose test file is in the worktree or is one of that task's own files, checks a `path::test_name` or `-k`/`-v` form by its file path (accepting `uv run pytest tests/test_greet.py::test_greet_no_name -v` when tests/test_greet.py exists), applies the same rule to a TypeScript command (`bun test src/farewell.test.ts`), and leaves a command that names no test file to the existing rules; the existing plan rejections and the re-plan limit are unchanged.
- [x] **M51ze-AC3**: The planning request the fake Ollama receives contains one sentence saying that a task's unit test file must already exist or be one of that task's files.
- [x] **M51ze-AC4**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

06c7315cf0190c08272ede11ddd378e25e554771 on m51ze-plan-test-file-exists

### Evidence

- T1 (validatePlan: a task's unit test file must exist in the worktree or be one of its files; UNIT_TEST_FILE_RULE sentence; packet .harness/tasks/M51ze-T1.md): Mid (sonnet), attempt 3, routed ORDINARY_IMPLEMENTATION, PASS. Verifier (.harness/evidence/M51ze-T1-verifier.log, .harness/evidence/M51ze-T1-verifier-full.log): focused `bun test src/jobs/taskPlan.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsUnitCommandUvRun.test.ts` 25 pass / 0 fail EXIT=0; `bun run typecheck` EXIT=0; full suite as 7 foreground groups, union set-equal to all 112 test files, 1244 pass / 0 fail, every EXIT=0; changed files taskPlan.ts, jobs.ts (import + two sentence appends only), taskPlan.test.ts (additions only), new jobsPlanTestFile.test.ts; Tests Weakened NO. No existing fixture plan was refused by the new rule. Accepted and committed 435badf.
- T2 (AC1 test also asserts tests/test_farewell.py absent from the fixture project and that a `worker` model call follows plan_accepted; packet .harness/tasks/M51ze-T2.md): Cheap (haiku), attempt 1, PASS. Verifier (.harness/evidence/M51ze-T2-verifier.log): focused 24 / 0 + typecheck EXIT=0; group of 16 files including jobsPlanTestFile.test.ts 115 / 0 EXIT=0; only that test file changed, additions plus a title suffix; Tests Weakened NO. Accepted and committed d79ca57.
- M51ze-AC1: server/src/http/jobsPlanTestFile.test.ts it("M51ze-AC1: ... and the job goes on to its tasks").
- M51ze-AC2: server/src/jobs/taskPlan.test.ts M51ze-AC2 cases (~l.98-144); existing plan tests unchanged and passing.
- M51ze-AC3: server/src/http/jobsPlanTestFile.test.ts it("M51ze-AC3: ...").
- M51ze-AC4: typecheck EXIT=0 and full suite 1244 / 0 across 112 files (.harness/evidence/M51ze-T1-verifier-full.log).

### Validation

- Milestone validation for the reviewer: `cd server && bun test && bun run typecheck`. The full suite takes ~16 minutes, over the 10-minute per-call limit: run it as foreground groups of explicit files (the T1 verifier's 7 groups of 16 covered all 112 files, list in .harness/evidence/M51ze-T1-filelist.txt), never as a background run. Last result: PASS, 1244 pass / 0 fail, typecheck clean (.harness/evidence/M51ze-T1-verifier-full.log); after T2 the changed file's group re-ran 115 / 0 (.harness/evidence/M51ze-T2-verifier.log).

### Review

- Cycle 1: PASS (tier Mid -> reviewer sonnet; reason ORDINARY_IMPLEMENTATION; diff 06c7315..76e1d6b; whole-milestone scope). Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS. Findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. For AC4 the reviewer re-ran typecheck (clean), the 4 focused files (25/0) and verifier groups 3 and 4 (115/0, 121/0); a wider 68-file run hit the Bash cap with no failures and is not counted; the other 5 groups rest on the T1 verifier full run (1244/0, 112 files): .harness/evidence/M51ze-review.log.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md)). Size/shape: 4 criteria (run it); shape OK (AC1 and AC3 through the server API with the scripted fake Ollama); complexity signals for this part: none named; part 2 of a five-way plan split on MULTIPLE_OUTCOMES.
- Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended.

