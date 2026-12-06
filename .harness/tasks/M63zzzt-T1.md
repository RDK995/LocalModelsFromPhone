TASK M63zzzt-T1 — a scenario that runs a whole-project command is moved to the plan's last task in the plan accept step (plan and split modes)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new pure plan-normalising rule in acceptPlanReply with a fixture-based unit oracle; ordering against the existing placement step needs judgement".

Goal:
Implement FR190 (1) (.harness/requirements.md lines 3294-3333; read (1) and (4) in full). Add a pure exported function (suggested: `gateProjectCommandScenariosLast(tasks: PlannedTask[], approved: readonly ProposedScenario[]): { tasks: PlannedTask[]; moved: { scenario: string; from: number; to: number }[] }` in a new file server/src/jobs/planProjectCommand.ts). A scenario is "whole-project" when any of its given/when/then steps is a menu step (has `phrase`, not `new_step`) whose phrase is exactly the TypeScript check-menu phrase `I run the project command {string}` or the Python phrase `I run the project command "{command}"` (server/src/jobs/checkMenu.ts lines 52 and 315; import or reference those phrases from the menu rather than retyping them if the menu exposes them; matching on the phrase only, never free text). For each whole-project scenario named by any task before the last: remove it from every earlier task and make sure the last task names it exactly once (if already on the last task, just remove the earlier copies). One moved entry per scenario: from = the first (1-based) earlier task that named it, to = the last task's 1-based number. No change when the plan has one task or the scenario is only on the last task. The input array and task objects must not be mutated.
Wire it into acceptPlanReply (server/src/jobs/planAccept.ts, lines 84-102) next to gateSharedScenariosLate (line 93), so that it applies identically in mode "plan" and mode "split" (in split mode the "last task" is the split's last task; the split's own-files check at lines 84-92 stays exactly as is and still runs first). When it moves anything, push one event `{ kind: "plan_normalised", detail }` where detail is the moves joined by "; ", each `Scenario "<name>" moved from task N to task M (it runs a whole-project command)`. Choose the position relative to placeScenariosWhereTheirFilesAre (line 95) so that in the RETURNED tasks a whole-project scenario is on the last task only; read placeScenariosWhereTheirFilesAre (server/src/jobs/taskPlanScenarioFiles.ts) to confirm it cannot move it back, and state in your return which position you chose and why. Do not change gateSharedScenariosLate, placeScenariosWhereTheirFilesAre, prompts or the check menu.

Relevant Requirements:
FR190 (1), (3), (4); AC189 (a), (b), (e) (.harness/requirements.md lines 4880-4889).

Acceptance Criteria (milestone M63zzzt-AC1 and AC2):
- New test file server/src/jobs/planAcceptProjectCommand.test.ts:
  (a) Through acceptPlanReply, using run nclx53's committed plan reply fixture server/fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json (load it and build ctx the way server/src/jobs/planReplay.test.ts / planReplay.ts `contextFor` does; its task 1 has files package.json, vite.config.ts and scenarios "React and Vite dependencies are declared in package.json" and "Entry point files exist and the project builds successfully" (a `I run the project command {string}` step with "bun run build"); index.html is task 2, src/main.tsx task 3): the result is ok, "Entry point files exist and the project builds successfully" is on task 3 only, and events contain a plan_normalised whose detail includes `Scenario "Entry point files exist and the project builds successfully" moved from task 1 to task 3 (it runs a whole-project command)`; "React and Vite dependencies are declared in package.json" (no project command) is not moved by this rule.
  (b) Pure-function tests: a scenario without a project-command step stays where it is; a whole-project scenario already on the last task is unchanged (no moved entry); a one-task plan is unchanged; the Python phrase `I run the project command "{command}"` is also recognised; a step whose new_step free text says "I run the project command" is NOT recognised; the input tasks array is deep-equal to a structuredClone taken before the call (not mutated).
  (c) Split mode: acceptPlanReply with ctx.mode "split" (and parentTaskFiles covering every split file) on a 3-task split whose task 1 carries a whole-project scenario returns it on task 3 only with the event; and a split naming a file not in parentTaskFiles is still rejected with the same reason text as before (`Task N names the file "<f>", which is not one of the failing task's files.`).
- Existing tests pass unchanged, and the plan replay keeps every accepted id.

Relevant Files:
- server/src/jobs/planAccept.ts (acceptPlanReply, PlanAcceptContext lines 37-48, movedDetail lines 59-60)
- server/src/jobs/taskPlan.ts (gateSharedScenariosLate lines 265-282, PlannedTask lines 10-16) — read only
- server/src/jobs/taskPlanScenarioFiles.ts — read only
- server/src/jobs/scenarios.ts (ProposedScenario line 17, Step line 11) — read only
- server/src/jobs/checkMenu.ts (phrases lines 52, 315) — read only
- server/src/jobs/planReplay.ts, server/src/jobs/planReplay.test.ts — read only (fixture loading pattern)
- server/src/jobs/taskPlanSharedScenario.test.ts — read only (test style)

Files Allowed To Change:
- server/src/jobs/planProjectCommand.ts (new)
- server/src/jobs/planAccept.ts
- server/src/jobs/planAcceptProjectCommand.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzt-whole-project-last-task); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/; T1: server/src/jobs/planAccept.ts, server/src/jobs/planProjectCommand.ts, server/src/jobs/planAcceptProjectCommand.test.ts; T2: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/settledCommandScenariosPackages.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/planAcceptProjectCommand.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
