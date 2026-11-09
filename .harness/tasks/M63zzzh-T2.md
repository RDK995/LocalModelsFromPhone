TASK M63zzzh-T2 — run the test-file fill on both plan-accept paths of the job runner for red/green jobs, with job-API tests and the owner-approved test change

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — wiring a settled pure helper into two existing call sites in a large file (server/src/jobs/jobs.ts) plus scripted-model job-API tests and one owner-approved test rewrite.

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (TypeScript, Bun; server code under server/). Branch m63zzzh-fill-test-file; T1 is committed (89d93d66).

Settled by T1 (do not change): server/src/jobs/taskPlanFillTestFile.ts exports
```ts
interface TestFileFill { index: number; test_file?: string; unit_test_command?: string }
fillRedGreenReply(reply: string, opts: { worktreePath: string; runner: string }): { reply: unknown; changes: TestFileFill[] }  // non-JSON / no tasks array: original string back, no changes
testFileAddedDetail(changes): string   // "task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx; task 1: command ..."
```

Goal (FR178 (3)-(4)):
In server/src/jobs/jobs.ts:
1. unitCommandRules (~line 2756) additionally returns `runner: allowedUnitTestCommands(commands, language)[0]` (allowedUnitTestCommands is in ./allowList; import it if not already imported). Nothing else in it changes.
2. Job plan path (~line 2819): ONLY when `job.task_rule === "red_green"`, call `fillRedGreenReply(content, { worktreePath: worktree, runner: unitRules.runner })` on the reply before validatePlan and pass the filled `reply` to validatePlan instead of `content` (validatePlan accepts a parsed object). Keep the changes. Otherwise (no red/green rule) validatePlan gets `content` exactly as today. When the plan is accepted and changes is non-empty, push ONE event `{ at, kind: "plan_test_file_added", detail: testFileAddedDetail(changes) }` immediately after the plan_accepted event (before gateSharedScenariosLate's plan_normalised). A rejected plan records no plan_test_file_added event; an accepted plan with no changes records none.
3. Split re-plan path (~line 3166): same: only for red_green jobs, fill before validatePlan, pass the filled reply; when the split is accepted (`into` set) and changes is non-empty, push ONE plan_test_file_added event (at: now()) first in the `if (into) {` block, before the gated plan_normalised. The split's own checks (2+ tasks, files subset of the failing task's files) run on the filled tasks as today.
4. If job event kinds are declared in a type union anywhere, add "plan_test_file_added" next to "plan_files_added" (grep for plan_files_added; name the file in your return). The steps after acceptance (gateSharedScenariosLate, placeScenariosByFiles, fixPlaceholderAndTsconfig) are unchanged.
5. Unchanged: every prompt, validatePlan and its reasons, the plan schema, the allow-list, MAX_PLAN_ATTEMPTS.

Relevant Requirements:
FR178 (3)-(5); AC177 (d)-(f). Read .harness/requirements.md lines 2850-2895 and 4318-4332.

Acceptance Criteria:
- M63zzzh-AC3: Through the job API, a red/green job given eufiln's attempt-1 reply records plan_accepted on the first plan call (one plan call, outcome ok, no plan_rejected) with one plan_test_file_added event naming task 2 and src/main.test.tsx; the split re-plan path fills the same way; a job without the red/green rule is unchanged and records no such event.
- M63zzzh-AC4: The owner-approved change (2026-11-09, answer "A"): server/src/http/jobsPlanRedGreen.test.ts 'a source task without test_file is re-planned with the reason' now checks that the plan with no test_file is accepted on the first plan call with test_file tests/test_farewell.py and command uv run pytest tests/test_farewell.py, and that one plan_test_file_added event names task 1 and tests/test_farewell.py; git diff of existing test files from Baseline shows no other changed or removed expect line, with any made-up model answer edits listed in Evidence; validatePlan and its direct tests unchanged; server typecheck and the focused test groups pass with counts recorded.

Tests required:
A. New file server/src/http/jobsPlanFillTestFile.test.ts, modelled on server/src/http/jobsPlanPlaceholderTsconfig.test.ts (TypeScript red/green project, scripted fake model; read it first and copy its harness). For the split case look at server/src/http/jobsSplitNewTest.test.ts / jobsSplitReset.test.ts / jobsSplitFreshLadder.test.ts for how a split is driven. Test names contain "M63zzzh-AC3":
 1. eufiln attempt 1: the plan reply has task 1 {files ["package.json","src/App.tsx"], test_file "kit-placeholder.test.ts", unit_test_command "bun test"} and task 2 {files ["src/main.tsx"], test_file "", unit_test_command ""} (scenarios as the approved ones need; adjust only what validatePlan's other rules need, e.g. whether kit-placeholder.test.ts exists in the kit project). Assert: exactly one plan model call (step "plan") with outcome "ok"; no plan_rejected event; one plan request; exactly one plan_test_file_added event whose detail contains "task 2" and "src/main.test.tsx"; the stored plan's task 2 test_file is src/main.test.tsx and command "bun test src/main.test.tsx". (FR173's placeholder step will afterwards rename task 1's kit-placeholder test file — that is intended; assert task 1 only as far as it holds after that step, or not at all.)
 2. split path: drive a red/green job to a split whose scripted split reply has a sub-task with test_file "" and command "" (files within the failing task's files) → the split is accepted on its first split call (no split call with outcome invalid) and a plan_test_file_added event naming that sub-task's derived test file appears; the sub-task carries the derived test_file. If driving a split this way is impractical, explain why in your return and cover the split path with the closest existing split-test pattern; do not skip it silently.
 3. no red/green rule: a job without task_rule "red_green" (see server/src/http/jobsRedGreenOldJob.test.ts for how an old/non-red-green job is made) given a plan without test_file records no plan_test_file_added event and its plan's task has no test_file added.
B. Owner-approved change, the ONLY existing-assertion change allowed: in server/src/http/jobsPlanRedGreen.test.ts, the test 'a source task without test_file is re-planned with the reason' (lines 115-127): give it only `[plan(noTestFile)]` (drop the now-unused second reply plan(good)); rename it to e.g. 'a source task without test_file has it filled in and is accepted on the first plan call'; its expects become: the first plan call's outcome is "ok"; exactly one plan request (planRequests().length === 1); kinds(job) does not contain "plan_rejected"; job.plan.tasks[0].test_file is "tests/test_farewell.py"; job.plan.tasks[0].unit_test_command is "uv run pytest tests/test_farewell.py"; exactly one plan_test_file_added event, whose detail contains "task 1" and "tests/test_farewell.py". Keep the final settle wait. Update the file's doc comment ("... and re-plans a source task without one") to say the server fills it in (FR178). No other line of that file changes.
C. No other existing test file may change. If any existing focused test fails because of the new behaviour and passing it would need an existing expect line changed, STOP: do not change it; return BLOCKED naming the test, file:line and the expect. Changing only a made-up model answer in an existing test (assertions unchanged) is allowed under the owner's standing class-level OK — list each such edit (file:line, old -> new) in your return.

Relevant Files:
- server/src/jobs/jobs.ts (~2756 unitCommandRules; ~2805-2850 plan path; ~3150-3195 split path)
- server/src/jobs/taskPlanFillTestFile.ts (T1; do not change), server/src/jobs/allowList.ts (allowedUnitTestCommands; do not change)
- server/src/http/jobsPlanRedGreen.test.ts (part B only)
- server/src/http/jobsPlanPlaceholderTsconfig.test.ts, jobsSplitNewTest.test.ts, jobsSplitReset.test.ts, jobsSplitFreshLadder.test.ts, jobsRedGreenOldJob.test.ts (patterns; do not change)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlanFillTestFile.test.ts (new)
- server/src/http/jobsPlanRedGreen.test.ts (part B only)
- the single file declaring job event kinds, ONLY if plan_test_file_added must be added to a type union (name it in your return)
- existing test files ONLY for made-up model answer edits per C (list each)

Constraints:
- Red -> Green -> Refactor: write the new tests and the part-B rewrite first and see them fail, then wire.
- Follow existing repository patterns. No new dependencies.
- Never git stash/reset --hard/checkout -- <path>/restore/clean; others' uncommitted changes exist in the tree — leave them alone. Do not commit. Never switch branch, never push. Do not touch .harness/ except your log .harness/evidence/M63zzzh-T2-worker.log. Never contact 127.0.0.1:7789 (tests use their own in-process servers as the existing tests do); never use launchctl; do not start the fix-loop driver. Never copy tokens anywhere.
- Run each test group once in the foreground (they can take minutes; use a long timeout); never background a command; no polling loops; no full suite.

Tests (foreground, run each line separately):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsRedGreenOldJob.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsRedGreen.test.ts src/http/jobsStages.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each group's pass/fail counts)
- Any made-up model answer edits (file:line, old -> new), or "none"
- Unresolved issues
