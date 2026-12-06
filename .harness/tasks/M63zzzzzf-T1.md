TASK — M63zzzzzf T1 (Top tier: opus; reason_code AMBIGUOUS — deciding which plan checks/repairs exist *only* to enforce per-task file ownership is a judgement across several modules, with an owner stop rule on test changes)

Goal:
Plan acceptance (job plan mode AND split mode) stops enforcing per-task file ownership: a plan or split whose check, scenario, goal or unit test needs a file another task in the same job lists is accepted as written — no send-back, no scenario/check moved to the last task, no other-task path stripped. A check/test/goal needing a file OUTSIDE the job is still turned down exactly as today. Every per-task-ownership check, repair or send-back in the plan path is listed as removed, relaxed or kept, with file and reason, in `.harness/evidence/M63zzzzzf-T1-inventory.md`.

Background (not obvious from the code):
- M63zzzzze (already DONE, HEAD dfb634b3) made the job's allowed files the boundary for a task's edits, reads-as-own and checks at run time (see `jobFiles(job, ownFirst?)` in server/src/jobs/jobs.ts:259). This task does the same for the PLAN path. Do not touch the worker/guard/red-stage run-time checks (workerTurn.ts, taskGuards.ts, redRules.ts) — they are M63zzzzze's and are out of scope.
- Requirement FR224 (.harness/requirements.md lines 4566–4573) and AC223 (lines 6400–6402). Read them.
- Each task's own red test must still fail before its work begins. The rule in taskPlan.ts validatePlan (~line 243, "a test added after its code cannot fail first") is a red-first rule, not an ownership rule: expected KEPT, unless you find its only effect is ownership — say which in the inventory.
- "The job's files" = the union of all tasks' files in the plan being accepted (job plan mode), and the job's allowed files for split mode (where today the split is limited to the failing task's files — check whether the job's file list is available in the acceptance context; if it is not, thread it through from the callers in jobs.ts:2991 planTasks / jobs.ts:3534 splitTask).

Candidate sites (from a navigator; verify each yourself):
- server/src/jobs/taskPlan.ts:144 validatePlan — unit-test file "must already exist or be one of task N's files" (~223–226, UNIT_TEST_FILE_RULE at 118) → expected RELAX to "exists or is one of the job's files".
- server/src/jobs/taskPlan.ts:265 gateSharedScenariosLate (doc comment 262–263 says it exists so a task "is never gated on files it may not touch") → expected REMOVE from the acceptance path (planAccept.ts:254).
- planAccept.ts:257 gateProjectCommandScenariosLast — locate its definition; decide whether it exists only for ownership.
- server/src/jobs/taskPlanScenarioFiles.ts:18 placeScenariosWhereTheirFilesAre — moves a scenario to a later task listing a path (ownership → expected REMOVE the move); adds unlisted paths to the carrying task and refuses paths outside the job (pathsRefusedDetail) — the outside-job refusal must be KEPT.
- server/src/jobs/splitScenarioPlace.ts:15 placeSplitScenarios (split mode) — same judgement.
- server/src/jobs/planAccept.ts:219 (split: "names the file ... which is not one of the failing task's files") and :240 ("goal names the file ... which is not one of task N's files") → expected RELAX to the job's files.
- server/src/jobs/taskPlanDerive.ts:122 removeOtherTaskPaths (FR182 (3)) → expected REMOVE/RELAX (strip only paths outside the job).
- planAccept.ts:76 carryCheckedFilesWithMovedScenarios, :108 giveNewScenariosTheirCheckedFiles — decide; they may become no-ops once nothing moves.

Relevant Requirements:
FR224, AC223 (also FR221 gate corpus, FR179 plan replay).

Acceptance Criteria:
- M63zzzzzf-AC1: Tests over the job and feature HTTP routes with a stub model show a plan (or split) whose check or scenario needs another task's file in the same job accepted with no send-back and no check moved to the last task; each per-task-ownership check, repair or send-back removed, relaxed or kept is listed in Evidence with file and reason.
- M63zzzzzf-AC2: A plan check that needs a file outside the job is still turned down as today.
- M63zzzzzf-AC3: Changed existing assertions and relabelled corpus cases are only per-task-ownership ones, each listed in Evidence; the FR221 gate corpus test passes; the plan replay keeps every accepted id; server typecheck and the focused tests pass with counts recorded.

Concretely, add a NEW HTTP-level test file `server/src/http/jobsPlanJobWideChecks.test.ts`, following the pattern of server/src/http/jobsJobWideFiles.test.ts (stub model, job HTTP routes), with at least:
  (a) job plan: task 1's scenario/check needs a file only task 2 lists → plan accepted as written (scenario stays on task 1; no plan_path_refused / moved detail; no send-back);
  (b) job plan: task 1's unit_test_command runs a not-yet-existing test file that task 2 lists → accepted;
  (c) split: a split task's goal/file names another file of the same job (not the failing task's) → accepted;
  (d) AC2: a plan check / unit test / goal needing a file outside the job → turned down with the same message as before this change.
Red first: run (a)–(c) before the production change and record that they fail (save the output to `.harness/evidence/M63zzzzzf-T1-red.log`).

Relevant Files:
- server/src/jobs/taskPlan.ts, planAccept.ts, taskPlanScenarioFiles.ts, splitScenarioPlace.ts, taskPlanDerive.ts, jobs.ts (planTasks ~2938, splitTask ~3488, jobFiles ~259)
- server/src/http/jobsJobWideFiles.test.ts (pattern)
- Existing tests that may assert per-task ownership: jobs/taskPlan.test.ts, taskPlanSharedScenario.test.ts, taskPlanScenarioFiles.test.ts, taskPlanCheckedFiles.test.ts, taskPlanDerive.test.ts, planAccept.test.ts, planAcceptSplitGoalFiles.test.ts, planAcceptSplitScenarios.test.ts, planAcceptProjectCommand.test.ts, planAcceptCheckedFilesReplay.test.ts, planAcceptNewScenarioFiles.test.ts, http/jobsPlan.test.ts, http/jobsPlanTestOnlyTask.test.ts
- server/src/jobs/gateCorpus.test.ts (FR221 corpus) and its case data; server/src/jobs/planReplay.ts / planReplay.test.ts (FR179 plan replay)

Files Allowed To Change:
- server/src/jobs/taskPlan.ts, planAccept.ts, taskPlanScenarioFiles.ts, splitScenarioPlace.ts, taskPlanDerive.ts, jobs.ts (only to thread the job's file list into plan/split acceptance)
- server/src/http/jobsPlanJobWideChecks.test.ts (new)
- The existing test files listed above, and the FR221 corpus case data / plan replay corpus — ONLY under the owner rule below
- .harness/evidence/M63zzzzzf-T1-inventory.md, .harness/evidence/M63zzzzzf-T1-red.log (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- OWNER RULE (hard): an existing assertion, or a corpus case label, that checks exactly per-task file ownership (a refusal/move/strip because a file belongs to another task in the same job) may be updated as one class; list EACH one in the inventory file as `file:line — old expect → new expect — why it is per-task ownership`. Any OTHER assertion or label change is forbidden: if one would be needed, stop, do not make it, and return BLOCKED naming the test, line, old and new expectation.
- Deleting a test that only checked a removed ownership rule counts as an assertion change: list it the same way.
- The plan replay must keep every accepted id (no previously accepted plan becomes refused).
- Tests from server/, focused only, each bun test run at most ~8 files, in the FOREGROUND, never backgrounded, never the full suite. The owner's server at 127.0.0.1:7789 is read-only; do not start the fix-loop driver.
- Never git stash, never commit (the orchestrator commits).

Tests:
cd server && bun test src/http/jobsPlanJobWideChecks.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptSplitScenarios.test.ts
cd server && bun test src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts
cd server && bun run typecheck   (or the repository's server typecheck script — use the one in server/package.json)

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail/expect counts)
- Test result
- Inventory file path, and the list of changed existing assertions (file:line old → new)
- Unresolved issues
