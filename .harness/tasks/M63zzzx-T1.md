TASK M63zzzx-T1 — in a red/green plan, a task made only of test files is not turned down for having no test_file (FR194 (1)-(3); AC193 (a), (b), (c))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary implementation: one narrowed condition in validatePlan's red/green block, oracle is new unit tests plus a replay of three committed plan-reply fixtures; must not lose any accepted replay id".

Context:
In run 2026-11-10T09-15-42-004Z-3eoj75 job 253197be was turned down three times at planning, each time with "Task N has no test_file" for a task whose files are only existing test files (src/main.test.tsx, index.test.ts). The model answers in PLAN_FORM_SCHEMA (server/src/jobs/taskPlan.ts), which has no test_file. derivePlanFields / fillRedGreenTestFiles (server/src/jobs/taskPlanDerive.ts, server/src/jobs/taskPlanFillTestFile.ts) derive test_file from the task's first non-test file, so a test-only task gets none, and validatePlan's red/green block (server/src/jobs/taskPlan.ts ~line 199, `if (opts.redGreen && !isConfigOnlyTask(task.files))`) rejects it with a field the model cannot send.

Goal:
(1) In validatePlan, the red/green test_file check block (the whole `if (opts.redGreen && !isConfigOnlyTask(task.files)) { ... }` block) applies only when the task is neither config-only nor made only of test files: add `&& !(task.files.length > 0 && task.files.every((f) => isTestFile(f)))` (or equivalent). Every other check still applies to test-only tasks unchanged: the "a test added after its code cannot fail first" rule, the checkUnitCommand check, and the "unit test file must exist or be one of the task's files" check. Nothing else in validatePlan changes; no reason text changes.
(2) Derivation is NOT changed: taskPlanDerive.ts and taskPlanFillTestFile.ts are not edited. A test-only task keeps no test_file and a missing/refused command stays "".
(3) Tests, in a NEW file server/src/jobs/taskPlanTestOnlyRedGreen.test.ts:
  (a) validatePlan with redGreen true accepts a plan whose task 1 is a source task with a proper test_file and task 2's files are all EXISTING test files (pass trackedFiles containing them) with no test_file (and with test_file "" — both forms) — ok: true;
  (b) a source task with no test_file is still rejected with a reason containing "has no test_file";
  (c) a NEW test-only task (files not tracked, not listed earlier) placed after a source task is still rejected with a reason containing "a test added after its code cannot fail first", and no reason naming test_file;
  (d) a config-only task with no test_file behaves as before (accepted);
  (e) replay: load the three fixtures server/fixtures/plan-replies/replies/2026-11-10T09-15-42-004Z-3eoj75__253197be__plan-{1,2,3}.json with loadPlanReplyFixtures (server/src/jobs/planReplay.ts) and run each fixture's `reply` through acceptPlanReply (server/src/jobs/planAccept.ts; it runs derivePlanFields then validatePlan) with redGreen true, in a context built by hand from the fixture exactly as server/src/jobs/planAcceptCheckedFilesReplay.test.ts lines ~19-35 do (the fixtures record no project commands — "context incomplete" — so use allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript") and checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"), trackedFiles and files.exists from fixture.context.files). Assert for each of the three: no reason mentions "test_file"; and each is accepted (ok: true) where its test files are in the fixture's files. If one of them is still rejected for a reason that does NOT name test_file and that this fix is not meant to touch (e.g. a non-test file such as features/steps/ken-menu.steps.ts), do not widen the fix: assert the "no reason names test_file" part for it, record the remaining reason(s) verbatim in your Unresolved Issues, and keep going. If one is still rejected for a reason that DOES name test_file, return BLOCKED with the reason verbatim.
  Each new test that asserts the new behaviour must fail before the change (Red) — show it.

Relevant Files:
- server/src/jobs/taskPlan.ts (validatePlan, isConfigOnlyTask)
- server/src/jobs/taskGuards.ts (isTestFile)
- server/src/jobs/taskPlan.test.ts (existing validatePlan red/green tests, ~line 320-360; pattern only, do not edit)
- server/src/jobs/planAccept.ts (acceptPlanReply, PlanAcceptContext)
- server/src/jobs/planAcceptCheckedFilesReplay.test.ts (how a ctx is built from a fixture)
- server/src/jobs/planReplay.ts, server/src/jobs/planReplay.test.ts, server/fixtures/plan-replies/accepted.json (every id listed must stay accepted)
- server/fixtures/plan-replies/replies/2026-11-10T09-15-42-004Z-3eoj75__253197be__plan-{1,2,3}.json

Files Allowed To Change:
- server/src/jobs/taskPlan.ts (validatePlan's red/green condition only)
- server/src/jobs/taskPlanTestOnlyRedGreen.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzx-test-only-task-test-file); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, untracked evidence, .harness/as-built/M63zzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in any existing test file). Do not edit existing test files at all. If the fix seems to need an existing assertion changed (an existing test fails), stop and return BLOCKED naming the test and its assertion.
- No prompt or schema changes: PLAN_FORM_SCHEMA, RED_GREEN_PLAN_SCHEMA, every prompt string and rule constant (RED_GREEN_* etc.), the red stage (taskRedGreen.ts) and the plan retry count stay unchanged.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit anything under .harness/ or server/fixtures/.
- If the change makes any id in server/fixtures/plan-replies/accepted.json rejected (planReplay.test.ts fails), do not edit accepted.json: return BLOCKED with the id.

Tests:
cd server && bun test src/jobs/taskPlanTestOnlyRedGreen.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/taskChecksBlankUnit.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
