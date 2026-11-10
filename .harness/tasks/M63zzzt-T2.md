TASK M63zzzt-T2 — a scoped npm package name is never taken for a file path

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "small isolated change to one private helper with a stated regex and stated inputs/outputs".

Goal:
Implement FR190 (2) (.harness/requirements.md lines 3294-3333; read (2) and (4)). In server/src/jobs/settledCommandScenarios.ts, `collectFilePaths` (lines 66-75) must:
 - skip the args of a step whose phrase is exactly `package.json lists the package {string}` (the check-menu phrase at server/src/jobs/checkMenu.ts line 87); also skip the quoted text of that step's stepText that comes from those args;
 - skip any candidate word that matches the scoped npm package name regex `^@[a-z0-9-~][a-z0-9-._~]*/[a-z0-9-~][a-z0-9-._~]*$` AND has no file extension (i.e. does not end in `.` followed by letters/digits as the existing `/\.[A-Za-z][A-Za-z0-9]*$/` test checks), wherever it appears (args of any step, or quoted text).
Everything else is unchanged: real paths such as `src/main.tsx`, `package.json`, `./index.html` are found exactly as today; URLs still skipped. scenarioFilePaths and givenFilePaths (lines 50-63) keep their signatures. Do not change taskPlanScenarioFiles.ts; placeScenariosWhereTheirFilesAre gets the fix through scenarioFilePaths/givenFilePaths.

Relevant Requirements:
FR190 (2), (3), (4); AC189 (c), (e) (.harness/requirements.md lines 4880-4889).

Acceptance Criteria (part of milestone M63zzzt-AC3):
- New test file server/src/jobs/settledCommandScenariosPackages.test.ts:
  (a) scenarioFilePaths of a scenario whose then has `{ phrase: "package.json lists the package {string}", args: ["@vitejs/plugin-react"] }` plus a step naming "src/main.tsx" returns ["src/main.tsx"] (no package); the same for givenFilePaths when the package step is in given;
  (b) a scoped package named in quotes in a new_step free text (e.g. `{ new_step: 'the dependency "@types/react" is installed' }`) or as an arg of another phrase returns no path for it; a scoped-looking word WITH a file extension (e.g. "@scope/file.ts") is still returned;
  (c) "package.json" and "./index.html" (e.g. as args of a file-exists style step, see existing tests in server/src/jobs/settledCommandScenarios.test.ts for the step shapes) are still returned;
  (d) placeScenariosWhereTheirFilesAre (server/src/jobs/taskPlanScenarioFiles.ts; read its signature and server/src/jobs/taskPlanScenarioFiles.test.ts for how it is called) on a 2-task plan where task 1 has files ["package.json"] and the scenario with the `@vitejs/plugin-react` package step plus a "package.json" path: adds no "@vitejs/plugin-react" to any task's files (added is empty of it) and does not move the scenario because of it.
- Existing tests pass unchanged.

Relevant Files:
- server/src/jobs/settledCommandScenarios.ts
- server/src/jobs/settledCommandScenarios.test.ts — read only
- server/src/jobs/taskPlanScenarioFiles.ts, server/src/jobs/taskPlanScenarioFiles.test.ts — read only
- server/src/jobs/scenarios.ts (Step, ProposedScenario) — read only
- server/src/jobs/checkMenu.ts line 87 — read only

Files Allowed To Change:
- server/src/jobs/settledCommandScenarios.ts
- server/src/jobs/settledCommandScenariosPackages.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzt-whole-project-last-task); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/; T1: server/src/jobs/planAccept.ts, server/src/jobs/planProjectCommand.ts, server/src/jobs/planAcceptProjectCommand.test.ts; T2: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/settledCommandScenariosPackages.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/settledCommandScenariosPackages.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/checkMenu.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
