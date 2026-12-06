TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new plan-normalisation step in acceptPlanReply with a fixture-driven test; clear oracle".

Goal:
FR199 (1): in acceptPlanReply (server/src/jobs/planAccept.ts), plan mode only, fold a task whose scenarios are all keeps-working into a task that names a new scenario.

Relevant Requirements:
- FR199: /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3673-3712 (read (1), (3), (4)). AC198: lines 5333-5340.
- Milestone criteria M63zzzzc-AC1, M63zzzzc-AC2: .harness/milestones.md section "## M63zzzzc —".
- Diagnosis: .harness/evidence/e2e/2026-11-10T21-57-38-393Z-3lrcym/diagnosis.md.

Design (decided; implement this):
- New exported pure helper (in planAccept.ts or a small new file server/src/jobs/keepsWorkingFold.ts), e.g. `foldKeepsWorkingOnlyTasks(tasks: PlannedTask[], approvedScenarios: readonly ProposedScenario[]): { tasks: PlannedTask[]; dropped: { from: number; to: number; scenarios: string[] }[] }` (from/to are 1-based numbers in the plan as accepted by validatePlan).
- A task is keeps-working-only when it names at least one scenario and every scenario it names has label "keeps_working" in the approved scenarios. A task "names a new scenario" when at least one of its scenarios has label "new".
- If no task names a new scenario: return tasks unchanged, no drops.
- Otherwise every keeps-working-only task is dropped; its scenarios are appended (skip duplicates already on the target, keep order) to the nearest EARLIER task that names a new scenario, else the first LATER task that names a new scenario. Its files are NOT carried. Task numbers in each event are as in the plan validatePlan accepted (before any drop). Determine targets on the original list (a dropped task is never a target, since it names no new scenario).
- In acceptPlanReply: call it right after `const accepted = checked.plan.tasks;` / the split-mode block, i.e. after validatePlan and before gateSharedScenariosLate, only when ctx.mode === "plan". Push one event per drop: `{ kind: "plan_normalised", detail: `Task ${from} only re-checks keeps-working scenarios (${scenarios.map(s => `"${s}"`).join(", ")}); dropped, its scenarios moved to task ${to}` }`. The later steps (gateSharedScenariosLate, gateProjectCommandScenariosLast, carryCheckedFilesWithMovedScenarios, placeScenariosWhereTheirFilesAre, ...) then run on the folded list. Note carryCheckedFilesWithMovedScenarios takes `accepted` as its first argument — pass the folded list there too so indices agree (check its signature and make it consistent).
- acceptedCount stays the count validatePlan accepted (do not change it).
- Split mode never drops a task.

Acceptance Criteria:
- New test file server/src/jobs/planAcceptKeepsWorkingOnly.test.ts (bun:test; copy setup style from server/src/jobs/planAccept.test.ts / planAcceptCheckedFilesReplay.test.ts):
  * AC1: the fixture server/fixtures/plan-replies/replies/2026-11-10T21-57-38-393Z-3lrcym__0255bb28__plan-1.json, run through acceptPlanReply with mode "plan", redGreen true, a hand-built TypeScript red/green context from the fixture's context (approved_scenarios, language, task_rule) and files (a temp worktree or a PlanFilesView holding index.html with h1/input/button, src/styles.css, package.json as the fixture implies; a runner and checkUnitCommand as other tests build them), is ok with exactly ONE task whose files include src/styles.css, carrying all three approved scenarios, and exactly one plan_normalised event whose detail is `Task 2 only re-checks keeps-working scenarios ("keeps_working: HTML structure exists"); dropped, its scenarios moved to task 1`. (Later placement steps may add files or emit other events; assert on what the criterion says.)
  * AC2 unit cases of the helper and/or acceptPlanReply: earlier target preferred; first later target when none earlier; no duplicate scenario appended; plan with no task naming a new scenario is unchanged (keeps-working-only task kept, no drop event); split mode never drops (a split reply with a keeps-working-only task keeps it); acceptedCount unchanged after a drop.
- All tests listed in Tests pass, with NO edit to any existing test file. If an existing test fails because its plan contains a keeps-working-only task alongside a new-scenario task, STOP and report it (file:line and why) under Unresolved issues instead of changing its assertions; a made-up model answer may be edited only if assertions stay unchanged, and each such edit must be listed.
- validatePlan (taskPlan.ts), planTasks text in jobs.ts, every prompt and schema: unchanged.

Relevant Files:
- server/src/jobs/planAccept.ts (acceptPlanReply ~130-200)
- server/src/jobs/taskPlan.ts (PlannedTask, validatePlan; read only)
- server/src/jobs/planAccept.test.ts, server/src/jobs/planAcceptCheckedFilesReplay.test.ts (style)
- the fixture above; ProposedScenario type (grep)

Files Allowed To Change:
- server/src/jobs/planAccept.ts
- server/src/jobs/keepsWorkingFold.ts (new, optional)
- server/src/jobs/planAcceptKeepsWorkingOnly.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Keep existing tests' assertions unchanged.
- Red, green, refactor: write the new tests first and see them fail.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work. Leave other uncommitted files alone (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, .harness/evidence/**, reports/** are not yours; if typecheck fails only because of one of them, report it).
- Another worker is editing server/src/jobs/taskRedGreen.ts and server/src/jobs/jobs.ts at the same time (task T2); do not touch them. If typecheck fails only in their files, report it rather than fixing.
- Never contact 127.0.0.1:7789 (127.0.0.1:7799 is the test server); never launchctl; never copy tokens. Run tests in the foreground only, never backgrounded; no sleep/poll loops; no full test suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAccept.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun test src/http/jobsScenarioLabels.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsPlanThirdAttempt.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (per command: pass/fail counts)
- Unresolved issues
