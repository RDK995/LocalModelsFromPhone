TASK M63zzzj-T3 — change exactly the 11 listed existing tests; grow accepted.json; run the focused groups

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "edits to 11 named existing job-API tests under recorded owner OKs, each with stated old/new assertions; needs reading of each test's made-up reply flow".

Goal:
T1/T2 (commits 61beafbd, 6c982624) made the server derive test_file / unit_test_command and send a smaller plan form. Exactly 11 existing tests now fail, all listed below. Update each one EXACTLY as the milestone record says (old -> new), add the newly accepted replay ids to server/fixtures/plan-replies/accepted.json, and make the four focused groups and typecheck pass. Production code is done; do not change it unless a listed test cannot pass with the spec'd new assertions, and then report rather than invent.

Relevant Requirements:
FR180 (5), (6); AC179 (f), (g): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "FR180" and "AC179").
The authoritative list of changes, with old and new assertions per test, is in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md section "## M63zzzj": the paragraph "**Existing tests whose assertions change, under the owner's group OK**" (4 bullets) and "**Needs owner OK**" (7 bullets, owner OK recorded). Read those two lists in full before editing (roughly lines 3299-3316).

Acceptance Criteria (this task):
- M63zzzj-AC4: Only these tests' assertions change, each exactly as its bullet says:
  Group OK (each must now check the fill happened AND was recorded — a plan_test_file_added event naming the task(s) and the replaced command):
  (G1) server/src/http/jobsAllowList.test.ts 'M44a-AC1 (M51l): ...' (~190-219) — renamed to "... is replaced at planning and never run"; first plan call ok, no plan_rejected; job.plan.tasks[0].unit_test_command ""; one plan_test_file_added naming task 1 and the replaced command; marker file never exists; no recorded command or unit check contains `touch`; drop the 2 extra copies of the bad plan reply, add the replies needed for the job to finish.
  (G2) server/src/http/jobsPlanAllowList.test.ts 'M51l-AC1: ...' (~121-135) — calls[0] ok, one plan request, no plan_rejected; unit_test_command ""; one plan_test_file_added naming task 1 and the replaced command; name updated; drop the now-unused planOf(good) reply.
  (G3) server/src/http/jobsLadder.test.ts 'M51l-AC1: a split whose unit_test_command ...' (~270-290, lines 281-288) — plans.length 2; splitCalls[0] ok; task_splits has one entry with into[0] and into[1] unit_test_command ""; one plan_test_file_added naming tasks 1 and 2 and the replaced command; name updated; replies after the split adjusted so the job settles.
  (G4) server/src/http/jobsSplitNewTest.test.ts 'M51zzn-AC1: ...' (~144-158) — splitCalls[0] ok; plans.length 2; task_splits[0].into[0].unit_test_command ""; one plan_test_file_added naming task 1; task_split recorded; name updated; drop the now-unused codeAndTestSplit reply.
  Owner OK (7):
  (N1) jobsPlanRedGreen.test.ts 'the plan request carries test_file in its format ...' (lines 103, 104, 107): format has no test_file / unit_test_command property and required equals ["goal","files","scenarios"]; system prompt contains none of RED_GREEN_TEST_FILE_RULE, RED_GREEN_TEST_COMMAND_RULE, RED_GREEN_TEST_NOT_COUNTED_RULE, RED_GREEN_CONFIG_ONLY_RULE. (Test name may be updated to match.)
  (N2) jobsRedGreenOldJob.test.ts 'M63p-AC4 (ii) ...' (line 214): the plan request format does NOT contain "test_file" (and job.plan.tasks[0].test_file is still set by the server).
  (N3) jobsPlanAllowList.test.ts 'M51l-AC2 ...' Python and TypeScript (lines 141, 142, 151): the plan system prompt names no unit test command (e.g. not.toContain "uv run pytest"/"pytest"/"bun test"); lines 143 and 152 unchanged.
  (N4) jobsPlanTestFile.test.ts 'M51ze-AC3 ...' (lines 127-129): system does not contain UNIT_TEST_FILE_RULE.
  (N5) jobsPlanTestOnlyTask.test.ts 'M51zi-AC3 ...' (line 137 only): system does not contain UNIT_TEST_FILE_RULE; lines 135-136 unchanged.
  (N6) jobsLadder.test.ts same test as G3, lines 279-280: neither plans[0] nor plans[1] system prompt names a unit test command.
  (N7) jobsPlanTestFile.test.ts 'M51ze-AC1 ...' (lines 107-113): calls[0] still invalid, detail contains "Task 2 only adds the new test file(s)" and does NOT contain task 1's command reason; re-plan accepted as before.
- No other expect line in any existing test file changes or is removed. Assertion-preserving edits (made-up reply lists, test names in the listed tests) are fine; list every one in your return.
- server/fixtures/plan-replies/accepted.json: add every id that src/jobs/planReplay.test.ts now accepts but accepted.json lacks (after T2 the replay is "accepted 40 of 51"; accepted.json has 38 ids, so 2 should be new). Follow the file's existing format and order convention. No existing id removed. Report the ids added.
- Do not change server/src/jobs/planReplay.test.ts's assertions.

Relevant Files:
- the 7 test files above (server/src/http/)
- server/fixtures/plan-replies/accepted.json; server/src/jobs/planReplay.test.ts (how it reports and how accepted.json is read)
- server/src/http/jobsPlanDerive.test.ts (T2's new tests: patterns for asserting plan_test_file_added detail)
- server/src/jobs/taskPlanDerive.ts derivedFieldsDetail (exact detail format, e.g. `task 1: command (the project's own unit tests)`)

Files Allowed To Change:
- server/src/http/jobsAllowList.test.ts
- server/src/http/jobsPlanAllowList.test.ts
- server/src/http/jobsLadder.test.ts
- server/src/http/jobsSplitNewTest.test.ts
- server/src/http/jobsPlanRedGreen.test.ts
- server/src/http/jobsRedGreenOldJob.test.ts
- server/src/http/jobsPlanTestFile.test.ts
- server/src/http/jobsPlanTestOnlyTask.test.ts
- server/fixtures/plan-replies/accepted.json

Constraints:
- Keep existing tests' assertions unchanged except exactly the tests and lines listed above. Any other needed assertion change => do NOT make it; stop and report it (the milestone goes BLOCKED).
- Do not edit production code. If a listed test cannot reach its new assertion without a production change, report it.
- Hard rules: never push; do not commit (the orchestrator commits); never commit on, merge into or switch to main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (.harness/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) untouched; no shell polling loops or sleep-and-check; run each test command once in the foreground with a timeout, never backgrounded; never copy tokens into any file or message. Builds may download packages from the normal registry if truly needed.

Tests (the task's own check), from /Users/ryankenny/Projects/CodingHarnessv2/server, each in the foreground:
group 1: bun test src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planReplay.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskChecksBlankUnit.test.ts
group 2: bun test src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlan.test.ts
group 3: bun test src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsAllowList.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsLockedCheckReplay02.test.ts
group 4: bun test src/http/jobsSplitNewTest.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsModelCallRequest.test.ts
then: bun run typecheck
All must exit 0.

Return:
- Summary
- Files changed
- For each of G1-G4 and N1-N7: the old and new expect lines (verbatim) and any assertion-preserving edits (renames, reply-list changes)
- Ids added to accepted.json
- Tests run (pass/fail counts per group, the replay "accepted N of 51" line), typecheck exit
- Any assertion change needed outside the list (not made)
- Unresolved issues
