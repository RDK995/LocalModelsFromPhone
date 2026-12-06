TASK M63zzzzzv-T3  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one new test file from stated assertions modelled on an existing test, plus running fixed command groups into one evidence log)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzv-rules.txt (session rules; follow exactly).

Context: T1 (fb855c4e) makes derivePlanFields move a red/green task's own test file out of files into test_file
(server/src/jobs/taskPlanDerive.ts). T2 (d8a0d4ff) makes the job plan loop stop at once when the only reasons are "has no test_file".
Do not change any production code in this task.

Why this task exists: FR238 (3) asks for the three run fixtures
server/fixtures/plan-replies/replies/2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-{1,2,3}.json to be added to accepted.json. They
cannot be: their saved context has `missing: ["project commands", ...]` and `allowed_unit_commands: []`, so planReplay's contextFor
counts them "context incomplete", and gateLost would then report them lost and fail planReplay.test.ts (every fixture since
2026-11-09 is like this; none of them is on accepted.json). DO NOT edit accepted.json, the fixtures, planReplay.ts or planReplay.test.ts.
Instead, as earlier milestones did for such fixtures (see server/src/jobs/planAcceptKeepsWorkingOnly.test.ts lines 1-30 and
server/src/jobs/taskPlanTestOnlyRedGreen.test.ts), replay them through acceptPlanReply with a hand-built TypeScript red/green context.

Goal:
1. New test file server/src/jobs/planReplayOt6gs3.test.ts. Build the context exactly like planAcceptKeepsWorkingOnly.test.ts lines
   14-29 (loadPlanReplyFixtures on ../../fixtures/plan-replies/replies, allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript"),
   checkCommand with TYPESCRIPT_COMMANDS, mode "plan", redGreen from fixture.context.task_rule, approved scenarios from the fixture,
   files/trackedFiles from fixture.context.files). Note fixture.context may be a JSON object or (in some fixtures) a string — check
   what these three hold (read one file) and handle it as the type PlanReplyFixture in server/scripts/plan-replay-collect.ts says.
   For EACH of the three ids (plan-1, plan-2, plan-3), assert:
   - the fixture exists (throw if not);
   - contextFor(fixture) from ./planReplay has "incomplete" (documents why they are not on accepted.json) and its incomplete list
     contains "project commands";
   - acceptPlanReply(fixture.reply, ctx) returns ok true; exactly one task; that task's files contain "src/App.tsx" and do NOT
     contain "src/App.test.tsx"; test_file is "src/App.test.tsx"; unit_test_command is "bun test src/App.test.tsx"; no reason text
     mentions "test_file". (Orchestrator correction after attempt 1: the full accept step also adds "package.json" to files,
     because the approved scenario checks that file — existing behaviour, giveNewScenariosTheirCheckedFiles, not part of FR238.
     The exact files ["src/App.tsx"] clause of AC237 is about derivePlanFields alone and is already asserted in
     taskPlanDeriveOwnTestInFiles.test.ts. Also assert, as documentation, that files equal ["src/App.tsx", "package.json"] in
     whatever order the accept step returns — compare sorted.)
   If acceptPlanReply does NOT accept any of them, do not change production code or weaken the assertions: stop and return FAIL with
   the reasons it gave.
2. Run, each as its own foreground call from /Users/ryankenny/Projects/CodingHarnessv2/server, and capture each command line, its
   full summary lines (pass/fail/expect counts) and exit status into the evidence file
   /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzv-T3-checks.log:
   - bun test src/jobs/planReplayOt6gs3.test.ts src/jobs/taskPlanDeriveOwnTestInFiles.test.ts src/jobs/planNoTestFileStop.test.ts src/http/jobsPlanOwnTestInFiles.test.ts
   - G1, G2, G3, GR, TC from the rules file (GR must include the plan replay score line "accepted N of M, K context incomplete" and the red replay score line if they print; record them)
3. AC3 checks, appended to the same evidence log with their output:
   - cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff e69dbeef HEAD --stat -- '*.test.ts'   (expect only new files)
   - git diff e69dbeef HEAD -- '*.test.ts' | grep -E '^-[^-]' | grep -c expect   (expect 0; also show git diff --diff-filter=M --name-only e69dbeef HEAD -- '*.test.ts')
   - git diff e69dbeef HEAD --name-only -- server  (list) and git diff e69dbeef HEAD -- server/src/jobs/taskPlan.ts | head (PLAN_FORM_SCHEMA / validatePlan must be unchanged: expect empty)
   - grep for prompt changes: git diff e69dbeef HEAD -- server/src | grep -E '^[-+].*(PROMPT|SCHEMA|systemPrompt)' (expect nothing but the import/helper lines, if any; record the output)
   Note: these diffs are against committed HEAD; your new test file is uncommitted, so also list it via git status --porcelain -- server/src.

Relevant Requirements:
FR238 (3) — .harness/requirements.md lines 4944-4950 (the "(3) Tests." paragraph). AC237 lines 6846-6851. Milestone M63zzzzzv-AC1 and AC3.

Acceptance Criteria:
- server/src/jobs/planReplayOt6gs3.test.ts exists, passes, and asserts the above for all three fixtures.
- All groups listed pass (exit 0) and typecheck exits 0; counts recorded in the evidence log.
- AC3 outputs recorded: no existing test file modified, no expect line removed, taskPlan.ts unchanged, no prompt/schema change.

Relevant Files:
- server/src/jobs/planAcceptKeepsWorkingOnly.test.ts (pattern; do not edit)
- server/src/jobs/planReplay.ts (contextFor, loadPlanReplyFixtures), server/src/jobs/planAccept.ts (acceptPlanReply, PlanAcceptContext)
- server/scripts/plan-replay-collect.ts (PlanReplyFixture type)
- server/fixtures/plan-replies/replies/2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-1.json (and -2, -3; read-only)

Files Allowed To Change:
- server/src/jobs/planReplayOt6gs3.test.ts (new)
- .harness/evidence/M63zzzzzv-T3-checks.log (new)

Constraints:
- No production code change, no edit to any existing file, no fixture or accepted.json edit. Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplayOt6gs3.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
then: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Previous Attempt:
- Attempt 1 (Cheap): test file written; three assertions failed only because files were ["src/App.tsx","package.json"] — the
  packet over-specified files (packet error, corrected above). Everything else passed (fixtures exist, contextFor incomplete with
  project commands, accepted, one task). The file from attempt 1 is still in the tree: fix it in place. Evidence log from attempt 1
  exists: overwrite it with this attempt's runs. Untracked server/src/jobs/orkerTurn.ts is not ours: leave it alone.

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
