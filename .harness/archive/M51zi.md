## M51zi — A plan the plan check sends back is told how to fix it, and a task that only adds a test for code an earlier task wrote is sent back

Status: DONE

### Outcome

Run-8 fixes a-1 and a-2 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC55; within FR68, no requirement amended). Run 8 job 01 was told twice that its plan was wrong but not how to fix it and ran out of plan attempts (MAX_PLAN_ATTEMPTS = 2, jobs.ts:59); job 04 put the implementation in task 1 and a test-only task 2 after it, which could never fail first (taskFailFirst.ts:92-108). The plan check (validatePlan, taskPlan.ts) now gives, with each fault, the change that fixes it, and sends back a plan in which a task only adds a new test for code an earlier task changes ("put a new test in the same task as the code it tests"), with one planning-prompt sentence saying so. First of seven milestones from that decision; split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF (see ordering). Signals counted for this part: none named (one subsystem, server/src/jobs plan check; about 2-3 files, taskPlan.ts, jobs.ts planner prompt, a test; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC55, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zi.md - RECORDED: 4/4 files attributed; component C16; 1 edge; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zi-AC1**: Through the server API with a scripted fake Ollama, a plan whose later task only adds a new test file for code an earlier task changes is sent back with a reason saying to put the new test in the same task as the code it tests, and the planner's retry request carries that reason; a plan with each new test in the same task as its code is accepted.
- [x] **M51zi-AC2**: Every reason the plan check returns (taskPlan.ts reject paths) states how to fix the plan as well as the fault; a test per reject path asserts the fix wording, and through the server API with a scripted fake Ollama the retry request after a rejected plan contains it.
- [x] **M51zi-AC3**: The planning request the fake Ollama receives says, in one sentence, that a new test goes in the same task as the code it tests; existing plan-check tests (M51f, M51l, M51za, M51ze) still pass unchanged.
- [x] **M51zi-AC4**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

97111b1a907c41de6b3c114109544ff9ecc8b1f4 on m51zi-plan-check-fix-hints

### Evidence

Tasks (routing: entered tier, then each rung):
- M51zi-T1 — fix wording on all nine reject paths + test-only-later-task rule + NEW_TEST_SAME_TASK_RULE export   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS (.harness/evidence/M51zi-T1-verifier.log); commit f461f57
- M51zi-T2 — planner prompt sentence + API tests (fake Ollama)   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS (.harness/evidence/M51zi-T2-verifier.log); commit 389b447

- M51zi-AC1: server/src/http/jobsPlanTestOnlyTask.test.ts "M51zi-AC1" (API): plan [code task, test-only task] sent back with "Task 2 only adds the new test file(s) ..." and "Put a new test in the same task as the code it tests"; retry request carries it; one-task code+test plan accepted. Unit: 7 M51zi-AC1 tests in server/src/jobs/taskPlan.test.ts (TS/Python rejection, combined accepted, four not-rejected shapes).
- M51zi-AC2: 9 M51zi-AC2 unit tests, one per reject path (fault + fix sentence); API test "M51zi-AC2": retry request contains 'Use the exact name of an approved scenario, or remove "Invented" from task 1.'
- M51zi-AC3: API test "M51zi-AC3": planning system prompt contains NEW_TEST_SAME_TASK_RULE (red before the jobs.ts change per worker log); existing plan-check tests pass unchanged; no removed line in any test file vs 97111b1.
- M51zi-AC4: typecheck exit 0; focused + dependent files 82 pass 0 fail. Full suite deliberately NOT run (owner instruction 2026-10-18); 86/114 files ran before the instruction arrived, all pass.

### Validation

- `cd server && bun test src/jobs/taskPlan.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsAllowList.test.ts src/http/jobsLadder.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRules.test.ts && bun run typecheck` -> PASS (verifier: 82 pass, 0 fail; tsc exit 0) — .harness/evidence/M51zi-T2-verifier.log
- Full server `bun test`: deliberately NOT run for this milestone per owner instruction 2026-10-18 (focused tests only; full suite runs once after the current milestone batch).

### Review

Cycle 1: PASS - tier Mid, reviewer sonnet (reason ORDINARY_IMPLEMENTATION), diff 97111b1..93933fb, whole milestone; AC1-AC4 all PASS; findings 0/0/0; log .harness/evidence/M51zi-review.log. Full suite not run per owner instruction 2026-10-18 (deferred to M51zo-AC4).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 4 criteria (run it); shape OK (AC1-AC2 through the server API with the scripted fake Ollama); part 1 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.
- Follow-up: the split-a-failing-task prompt (server/src/jobs/jobs.ts ~l.1513) also feeds validatePlan (jobs.ts:1529) but does not carry NEW_TEST_SAME_TASK_RULE; outside M51zi-AC3 (planning request only).
- Follow-up: validatePlan's "earlier task lists this test file" check ignores malformed earlier tasks (verifier note, taskPlan.ts ~l.138); only adds an extra reason to a plan already rejected.
- Follow-up: AC4 full-suite run deferred by owner instruction 2026-10-18 to the end of the current milestone batch.
