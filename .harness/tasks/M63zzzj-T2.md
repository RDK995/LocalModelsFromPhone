TASK M63zzzj-T2 — wire the derive step into the shared accept step; send the smaller form and prompt

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring into the plan/split accept path of jobs.ts plus new job-API tests; ordinary implementation".

Goal:
Every plan and split request sends PLAN_FORM_SCHEMA and a shorter system prompt, and M63zzzi's shared accept step (server/src/jobs/planAccept.ts acceptPlanReply) runs T1's derivePlanReply first, on both job kinds, so a goal/files/scenarios-only reply is filled, validated and accepted with its fills recorded. Add new job-API tests in server/src/http/jobsPlanDerive.test.ts. Red, green, refactor.

Relevant Requirements:
FR180 (1)-(4), AC179 (a)-(e): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2917-2944, 4392-4400. Milestone M63zzzj Outcome: .harness/milestones.md section "## M63zzzj" (paragraphs "(1) smaller form", "(2) derived by the server", "(3) recorded", "(4) still strict", and the Interpretation sentence about the 2-file cap).

Acceptance Criteria (this task):
- M63zzzj-AC1: both requests (jobs.ts ~line 2788 plan, ~3141 split) use `format: PLAN_FORM_SCHEMA` for both job kinds. Both system prompts drop "the command that runs its unit tests", unitRules.sentence (the allowed-commands sentence), UNIT_TEST_FILE_RULE and redGreenSentences(job); they keep the "1 or 2 files" wording, the coverage sentence ("Every approved scenario must be named by at least one task, using its exact name."), NEW_TEST_SAME_TASK_RULE and " Reply with JSON only.". Read the split prompt to see what it has; apply the same drops. The constants (UNIT_TEST_FILE_RULE, RED_GREEN_* in taskPlan.ts) stay exported. Remove redGreenSentences / unitRules uses only if they become unused (unitRules may still be used for checkUnitCommand / runner — keep whatever is still used). PLAN_SCHEMA and RED_GREEN_PLAN_SCHEMA unchanged. No model-specific wording.
- M63zzzj-AC2/AC3: acceptPlanReply replaces its `if (ctx.redGreen) fillRedGreenReply(...)` step with `derivePlanReply(content, { redGreen: ctx.redGreen, runner: ctx.runner, files: ctx.files, checkUnitCommand: ctx.checkUnitCommand, trackedFiles: ctx.trackedFiles })` for both job kinds; when changes are non-empty push ONE `{ kind: "plan_test_file_added", detail: derivedFieldsDetail(changes) }` event first (same position as today). Everything after (validatePlan, split checks, gateSharedScenariosLate, placeScenariosWhereTheirFilesAre, setPlaceholderTestFiles, addTsconfigForTsx and their events, in today's order) is unchanged. A rejected reply returns { ok:false, reasons } with no events, as today. validatePlan, its reasons, MAX_PLAN_ATTEMPTS, split checks and the stuck path unchanged.
- Two small corrections to T1's server/src/jobs/taskPlanDerive.ts (with a unit test each in taskPlanDerive.test.ts): (i) rule 3(a) applies to every well-formed task: in a red/green source task where no test file can be derived, a missing/non-string unit_test_command still becomes "" (recorded as a change, command ""), so validatePlan reports the real reason (e.g. the test-only-task reason) instead of the shape reason; (ii) derivedFieldsDetail writes a test_file change to "" as `test_file ""` (no trailing space). Do not change any other T1 behaviour.
- New file server/src/http/jobsPlanDerive.test.ts, following the patterns of server/src/http/jobsPlanFillTestFile.test.ts and server/src/http/jobsPlanRedGreen.test.ts (made-up job model replies through the job routes): (b) red/green job, first plan reply has only goal/files/scenarios → first plan call ok (one plan request, no plan_rejected), job.plan.tasks[0].test_file and unit_test_command filled (e.g. src/greet.test.ts / `bun test src/greet.test.ts`), exactly one plan_test_file_added event naming task 1 with those values; a .tsx source task also gets the existing plan_tsconfig_added event (see jobsPlanPlaceholderTsconfig.test.ts for how); (b') the same for a split (goal/files/scenarios-only split reply accepted on its first split call, one plan_test_file_added naming each filled sub-task) — see jobsLadder.test.ts / jobsSplitNewTest.test.ts for how a split is reached; (c) a reply carrying a usable test_file and command keeps them and records no plan_test_file_added; a reply carrying a refused command gets it replaced and recorded; (d) a job without the red/green rule (see how jobsAllowList.test.ts / jobsPlanTestFile.test.ts create one) with a goal/files/scenarios-only reply: unit_test_command "" and one event `task 1: command (the project's own unit tests)`, and the task's unit check runs the project's own unit command (FR169; see server/src/jobs/taskChecksBlankUnit.test.ts / its http counterpart for what to assert); (e) a goal/files/scenarios-only reply that leaves an approved scenario uncovered is re-planned MAX_PLAN_ATTEMPTS times and the job goes stuck as today, with no plan_test_file_added event; (a) the plan request's format equals PLAN_FORM_SCHEMA and its system prompt contains neither UNIT_TEST_FILE_RULE nor RED_GREEN_TEST_FILE_RULE nor "bun test", for both job kinds, and the split request's format equals PLAN_FORM_SCHEMA.

Relevant Files:
- server/src/jobs/planAccept.ts (acceptPlanReply, 100 lines)
- server/src/jobs/taskPlanDerive.ts, server/src/jobs/taskPlanDerive.test.ts (T1, committed 61beafbd)
- server/src/jobs/jobs.ts: redGreenSentences ~468, plan request ~2775-2792, split request ~3120-3145, MAX_PLAN_ATTEMPTS 153
- server/src/jobs/taskPlan.ts: PLAN_FORM_SCHEMA, the rule constants ~91-101
- server/src/jobs/taskPlanFillTestFile.ts (fillRedGreenReply, testFileAddedDetail — may become unused by planAccept; leave the module and its tests in place)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlanDerive.ts
- server/src/jobs/taskPlanDerive.test.ts
- server/src/http/jobsPlanDerive.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies (packages may be downloaded from the normal registry only if truly needed).
- Do NOT edit any existing test file other than taskPlanDerive.test.ts. This change is expected to break exactly these existing tests (their updates are T3, not yours): jobsAllowList.test.ts 'M44a-AC1 (M51l) ...'; jobsPlanAllowList.test.ts 'M51l-AC1 ...' and 'M51l-AC2 ...'; jobsLadder.test.ts 'M51l-AC1: a split whose unit_test_command the allow-list refuses ...'; jobsSplitNewTest.test.ts 'M51zzn-AC1 ...'; jobsPlanRedGreen.test.ts 'the plan request carries test_file in its format ...'; jobsRedGreenOldJob.test.ts 'M63p-AC4 (ii) ...'; jobsPlanTestFile.test.ts 'M51ze-AC1 ...' and 'M51ze-AC3 ...'; jobsPlanTestOnlyTask.test.ts 'M51zi-AC3 ...'. Also run the milestone's group commands below once each and REPORT, by file and test name with the failing expect, every failing test NOT in that list — do not fix it by editing tests; if you can fix it by correcting the production change while keeping the spec, do so.
- planReplay.test.ts may report more accepted replies; report its "accepted N of 51" line and any id in server/fixtures/plan-replies/accepted.json that is now rejected (that would be a defect to fix in production code). Do not edit accepted.json (T3 does).
- Hard rules: never push; do not commit (the orchestrator commits); never commit on, merge into or switch to main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (.harness/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) untouched; no shell polling loops or sleep-and-check; run each test command once in the foreground with a timeout, never backgrounded; never copy tokens into any file or message.

Tests (the task's own check):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanDerive.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Also run once each and report (expected failures only from the list above):
group 2: cd server && bun test src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlan.test.ts
group 3: cd server && bun test src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsAllowList.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsLockedCheckReplay02.test.ts
group 4: cd server && bun test src/http/jobsSplitNewTest.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsModelCallRequest.test.ts
group 1 rest: cd server && bun test src/jobs/taskPlan.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskChecksBlankUnit.test.ts

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts per command, and the replay line)
- Test result
- Every failing existing test, by file and name, and whether it is in the expected list
- Unresolved issues
