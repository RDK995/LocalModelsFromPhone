TASK M63zzzw-T3 — in split mode, turn down a split whose sub-task goal names a file the sub-task may not edit (FR193 (3), (4)(3); AC192 (c))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary implementation: one new turn-down rule in acceptPlanReply's split block, oracle is unit tests plus the committed plan replay; must not lose any accepted replay id".

Context:
In run 7j7v7s the split reply server/fixtures/plan-replies/replies/2026-11-10T07-48-47-032Z-7j7v7s__346442f3__split-2.json gave sub-task 1 the goal "Create src/main.tsx to mount a React app into the DOM." with files ["package.json","tsconfig.json"], and sub-task 2 files ["src/main.tsx"]. The failing (parent) task had files ["package.json","src/main.tsx","tsconfig.json"] (fixture context.parent_task; the same task is in the run's saved job .harness/evidence/e2e/2026-11-10T07-48-47-032Z-7j7v7s/jobs/346442f3-fae7-43da-b27e-e4324d3f6180.json). acceptPlanReply (server/src/jobs/planAccept.ts:100) accepted it; FR182 (3) (removeOtherTaskPaths in server/src/jobs/taskPlanDerive.ts:113, called from derivePlanFields ~145, which acceptPlanReply runs FIRST via derivePlanReply) cut "src/main.tsx" out of the goal, leaving "Create to mount a React app into the DOM.", and sub-task 1 could not do its job.
IMPORTANT: because derivePlanReply strips other tasks' paths from goals before the split block runs, the new rule must judge the goal as the model wrote it (e.g. use the derived changes' goal_paths_removed for each task index, plus a whole-token match of the failing task's files against the goal — reuse the same whole-token matching rule as removeOtherTaskPaths; exporting a small pure matcher from taskPlanDerive.ts is allowed if its behaviour is unchanged).

Goal:
In acceptPlanReply's existing `if (ctx.mode === "split")` block, add a turn-down: for each accepted sub-task i, every file path that its goal (as written in the reply) names as a whole token, that is NOT in sub-task i's own files, but IS in another sub-task's files or in ctx.parentTaskFiles, adds one reason naming the sub-task number and the file, e.g. `Task 1's goal names the file "src/main.tsx", which is not one of task 1's files.` (one reason per sub-task/file pair, in goal order). Existing reasons and their text stay as they are; the split is turned down ({ ok: false, reasons }) when any reason exists, so the existing split retry in jobs.ts asks again. Plan mode (ctx.mode === "plan") is completely unchanged, including the FR182 (3) goal-path removal and its plan_test_file_added event text. Files a goal names that are in no sub-task's files and not in the parent's files (e.g. "src/App.tsx" in split-2's sub-task 2) are not a reason. Do not change the split prompt, the retry count, validatePlan, or any other accept step.

Tests (new file server/src/jobs/planAcceptSplitGoalFiles.test.ts; see server/src/jobs/planAccept.test.ts and server/src/jobs/planReplay.ts ~50-71 for how a ctx is built from a fixture):
  (a) replaying the 7j7v7s split-2 reply's `reply` text through acceptPlanReply in split mode, with parentTaskFiles ["package.json","src/main.tsx","tsconfig.json"] (read from the fixture's context.parent_task.files) and the fixture's other context (approved scenarios, files, task_rule red_green, language typescript), returns ok: false with a reason that names "src/main.tsx" and task 1;
  (b) the same reply with sub-task 1's goal changed to name only its own files (e.g. "Add react and react-dom to package.json and set jsx in tsconfig.json.") is accepted (ok: true) — if anything else in the fixture context makes it rejected, build a minimal ctx that isolates this rule and say so;
  (c) a split whose goal names a file only the parent has but no sub-task owns, and not its own, is turned down naming it;
  (d) plan mode: the same two-task reply passed with mode "plan" is NOT turned down by this rule, and its task 1 goal still has src/main.tsx removed (FR182 (3) unchanged).
  Each new test must fail before the change (Red) where it asserts the new behaviour.

Relevant Files:
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlanDerive.ts (removeOtherTaskPaths, derivePlanFields' DerivedChange.goal_paths_removed)
- server/src/jobs/planReplay.ts, server/src/jobs/planReplay.test.ts, server/fixtures/plan-replies/accepted.json (every id listed must stay accepted)
- server/fixtures/plan-replies/replies/2026-11-10T07-48-47-032Z-7j7v7s__346442f3__split-2.json

Files Allowed To Change:
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlanDerive.ts (only to export a pure matcher, behaviour unchanged)
- server/src/jobs/planAcceptSplitGoalFiles.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzw-dependency-edit-reinstall); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; a test server on another port is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files. Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- No prompt text changes (no change to any model prompt string).
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit anything under .harness/ except where Files Allowed To Change says so.
- Downloads of a needed package from the normal npm registry are allowed.
- If the new rule makes any id in server/fixtures/plan-replies/accepted.json rejected (planReplay.test.ts gateLost not empty), do not edit accepted.json: report BLOCKED with the id and its goal/files.

Tests:
cd server && bun test src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/taskPlanDerive.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
