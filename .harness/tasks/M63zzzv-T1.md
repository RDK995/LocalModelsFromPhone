TASK M63zzzv-T1 — checked-path helper, and the moved-scenario file rule in acceptPlanReply, with unit tests (FR192 (1), (2), (3) first two parts; AC191 (a), (b))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary implementation: one new pure helper and one new step in the plan-accept pipeline, with unit tests as oracle; must keep every other accept step's result unchanged".

Context:
In run j39xin, job e090e5e9's plan had the scenario "Vite and React dependencies are declared with a dev script" on task 1 (files ["package.json"]) and task 2 (files ["tsconfig.json"]). gateSharedScenariosLate (server/src/jobs/taskPlan.ts ~265) moved it off task 1 to task 2 because they share no file. Its step `package.json has the script "dev"` (check-menu phrase `package.json has the script {string}`, server/src/jobs/checkMenu.ts) then could never pass, because task 2 may not edit package.json. scenarioFilePaths (server/src/jobs/settledCommandScenarios.ts ~57) only sees quoted paths, so it found no file in that step.

Goal:
(1) In server/src/jobs/settledCommandScenarios.ts add and export a new function `checkedFilePaths(scenario: Pick<ProposedScenario, "given" | "when" | "then">): string[]` returning, in order and without repeats: everything scenarioFilePaths(scenario) returns, plus, for each library-phrase step (a step without `new_step`), every bare file name in the phrase's OWN text — the phrase string with its {placeholder}s and any quoted parts removed, split into words, punctuation trimmed, keeping words with a file extension (reuse FILE_EXTENSION; e.g. "package.json" from "the project folder has a package.json", "I read the project's package.json", "package.json lists the package {string}", "package.json has the script {string}"; "pyproject.toml" from `pyproject.toml lists the package "{name}"`). A step's ARGUMENTS are not newly considered here (only what scenarioFilePaths already does with them), so a scoped package argument like "@vitejs/plugin-react" in `package.json lists the package {string}` is still never a path (FR190 (2)). `new_step` free text is not newly scanned. scenarioFilePaths, givenFilePaths and collectFilePaths' behaviour must stay exactly as today. Never mutate the input.
(2) In server/src/jobs/planAccept.ts acceptPlanReply: AFTER gateSharedScenariosLate and AFTER gateProjectCommandScenariosLast (and their events), and BEFORE placeScenariosWhereTheirFilesAre, add a step (preferably a small exported pure function, e.g. `carryCheckedFilesWithMovedScenarios(tasksBeforeGate: PlannedTask[], tasksNow: PlannedTask[], moved: {scenario, from, to}[], scenarios: readonly ProposedScenario[]): { tasks: PlannedTask[]; added: FileAdded[] }`, placed in planAccept.ts or a new small module server/src/jobs/taskPlanCheckedFiles.ts): for each entry in gateSharedScenariosLate's `moved`, find the approved scenario by name (skip if none), take checkedFilePaths(scenario) (compare with leading "./" stripped, as other steps do); the "from" task is the task it was moved off (1-based `from`, files as in the accepted plan); the carrying task is the task that names the scenario in the tasks passed to placeScenariosWhereTheirFilesAre (after the whole-project step; if more than one task names it, the last one). For every such path that the from-task lists and the carrying task does not list, append the path (as the from-task spelled it) to the carrying task's files. Record each addition and, when any, push `{ kind: "plan_files_added", detail: filesAddedDetail(added) }` (filesAddedDetail from server/src/jobs/taskPlanScenarioFiles.ts; e.g. "package.json added to task 2") right after the whole-project step's event and before placement's events. Scenarios not in `moved` and paths the from-task does not list are not touched. No input array/object is mutated (copy tasks you change). Pass the resulting tasks on to placeScenariosWhereTheirFilesAre unchanged otherwise.
(3) New unit test file server/src/jobs/taskPlanCheckedFiles.test.ts covering: checkedFilePaths returns ["package.json"] for a scenario using each of the four package.json menu phrases (one test per phrase, args filled as the phrase needs, e.g. `{ phrase: "package.json has the script {string}", args: ["dev"] }` — check the Step type in server/src/jobs/scenarios.ts for the exact shape), returns "pyproject.toml" for the pyproject phrase, returns no scoped package name for `package.json lists the package {string}` with arg "@vitejs/plugin-react" (only "package.json"), still returns quoted paths scenarioFilePaths returns, and scenarioFilePaths / givenFilePaths still return [] for a scenario made only of the four package.json phrases (exactly as today); input not mutated. And the rule, through acceptPlanReply (build a PlanAcceptContext as server/src/jobs/planAccept.test.ts and planAcceptProjectCommand.test.ts do, with an in-memory PlanFilesView): a two-task plan shaped like j39xin's (task 1 files ["package.json"], task 2 files ["tsconfig.json"], both naming a scenario whose Then is `package.json has the script "dev"`) gives task 2's files containing "package.json", a plan_normalised event for the move and a plan_files_added event with detail "package.json added to task 2"; nothing is added (and no such plan_files_added event) when task 2 already lists package.json, and nothing when the scenario is only on one task (not moved); the input plan/scenarios are not mutated.

Relevant Requirements:
FR192 (1)-(3) in .harness/requirements.md (search "[FR192]"); AC191 (a), (b) (search "**AC191**"). Milestone criteria M63zzzv-AC1, M63zzzv-AC2 in .harness/milestones.md (section "## M63zzzv").

Acceptance Criteria:
- M63zzzv-AC1: checkedFilePaths returns package.json for each of the four package.json phrases and a bare file name in a menu phrase's text, never a scoped package argument; scenarioFilePaths and givenFilePaths unchanged; inputs not mutated.
- M63zzzv-AC2: in acceptPlanReply, a scenario gateSharedScenariosLate moved off a task listing a file it checks gets that file added to its carrying task with a plan_files_added event ("package.json added to task 2"); nothing added when the carrying task already lists it or the scenario was not moved.
- gateSharedScenariosLate, gateProjectCommandScenariosLast, placeScenariosWhereTheirFilesAre, prompts, the file guard, the split checks and the Python path are not edited. All existing tests in the Tests groups still pass with assertions unchanged; planReplay and redReplay still pass.

Relevant Files:
- server/src/jobs/settledCommandScenarios.ts (scenarioFilePaths ~57, collectFilePaths, FILE_EXTENSION)
- server/src/jobs/planAccept.ts (acceptPlanReply)
- server/src/jobs/taskPlan.ts (gateSharedScenariosLate ~265; read only)
- server/src/jobs/taskPlanScenarioFiles.ts (filesAddedDetail, FileAdded; read only)
- server/src/jobs/checkMenu.ts (menu phrases; read only)
- server/src/jobs/planAccept.test.ts, server/src/jobs/planAcceptProjectCommand.test.ts, server/src/jobs/settledCommandScenariosPackages.test.ts (style; read only)

Files Allowed To Change:
- server/src/jobs/settledCommandScenarios.ts
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlanCheckedFiles.ts (new, optional)
- server/src/jobs/taskPlanCheckedFiles.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzv-checked-file-carried); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; test server 127.0.0.1:7799 is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/M63zzzt.md; T1: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/planAccept.ts, server/src/jobs/taskPlanCheckedFiles.test.ts; T2: server/src/jobs/planAcceptCheckedFilesReplay.test.ts, server/src/http/jobsPlanCheckedFiles.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/taskPlanCheckedFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/settledCommandScenariosPackages.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptProjectCommand.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
