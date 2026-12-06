TASK  M63zzzzzzv T2 — a menu step's text argument is not a file
Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — behaviour change in file detection used by plan acceptance, tests from a real fixture.

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzv-rules.txt first.

Goal:
In collectFilePaths (server/src/jobs/settledCommandScenarios.ts lines 72-83), for a step whose phrase is a TYPESCRIPT_MENU or PYTHON_MENU entry (server/src/jobs/checkMenu.ts; each entry has `phrase` and `blanks`, blanks being the type of each {string}/{int} argument in order), only arguments whose blank is "path" or "pypath" are considered file paths. Quoted text inside the phrase itself is still considered as today. Library steps (phrase not on either menu) and new_step text keep today's detection exactly.

Relevant Requirements:
FR258 (2), (3); AC257. Full text: .harness/requirements.md lines 5639-5669 and 7675-7681. Milestone: .harness/milestones.md section "## M63zzzzzzv".

Background: run 2026-11-20T07-13-30-430Z-6uslbh plan acceptance recorded event `plan_files_added: window.alert added to task 1` because the text blank of `the file {string} contains {string}` ("window.alert") matched FILE_EXTENSION. Fixture: server/fixtures/plan-replies/replies/2026-11-20T07-13-30-430Z-6uslbh__63d72f79__plan-1.json (job 63d72f79; job record .harness/evidence/e2e/2026-11-20T07-13-30-430Z-6uslbh/jobs/63d72f79-6340-4a8f-bf1d-02591449a3c9.json holds its approved scenarios). Check what blank names the menus actually use for file arguments (grep blanks in checkMenu.ts) — if the file blank is named something other than "path"/"pypath", STOP and report BLOCKED with the actual names.
Interpretation: a step matches a menu entry when step.phrase equals entry.phrase (and keyword if the Step type carries it); match by phrase is sufficient. If the same phrase exists on both menus with different blanks, a "path"/"pypath" blank on either counts.

Acceptance Criteria (AC3):
- For a menu step only "path" / "pypath" blank arguments are file paths in scenarioFilePaths / checkedFilePaths.
- acceptPlanReply on this run's job 3 plan reply with its approved scenarios (including `the file "src/Screen.tsx" contains "window.alert"`) records no plan_files_added event mentioning window.alert and no task's files list it.
- A scenario whose path blank names a missing file still has it added (plan_files_added still fires for it).
- Library steps and new_step text keep today's detection (existing tests incl. settledCommandScenarios.test.ts:43 unchanged and passing).

Tests: new file server/src/jobs/planAcceptAlertTextArg.test.ts. Unit cases on scenarioFilePaths / checkedFilePaths (menu step text blank with "window.alert" not returned; path blank returned; library step with a dotted argument still returned as today). An acceptPlanReply case modelled on server/src/jobs/planAcceptNewScenarioFiles.test.ts (lines 39-49) using the 6uslbh job 63d72f79 plan fixture and its approved scenarios (load from the fixture/evidence files or copy the minimal scenario data inline into the test — do not modify fixtures), asserting no window.alert in any task's files nor in a plan_files_added event, and a path-blank missing file still added.

Relevant Files:
- server/src/jobs/settledCommandScenarios.ts, server/src/jobs/checkMenu.ts (read only)
- server/src/jobs/settledCommandScenarios.test.ts, server/src/jobs/planAcceptNewScenarioFiles.test.ts, server/src/jobs/taskPlanScenarioFiles.test.ts, server/src/jobs/taskPlanCheckedFiles.test.ts

Files Allowed To Change:
- server/src/jobs/settledCommandScenarios.ts
- server/src/jobs/planAcceptAlertTextArg.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests. Watch for an import cycle between settledCommandScenarios.ts and checkMenu.ts; if one appears, report it and resolve without moving existing exports.

Tests:
cd server && bun test src/jobs/planAcceptAlertTextArg.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts
cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result
- Unresolved issues
