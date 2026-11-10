TASK M63zzzv-T2 — run j39xin's plan reply through acceptPlanReply and through the job API leaves the dev-script scenario on a task listing package.json; plus two unit gaps (FR192 (3) last two parts; AC191 (b), (c))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new tests only: a fixture replay through acceptPlanReply and a job-API plan test with scripted model replies need judgement about the existing replay and http test harness".

Context:
Task T1 (committed, c1632f1c) added checkedFilePaths (server/src/jobs/settledCommandScenarios.ts) and exported carryCheckedFilesWithMovedScenarios (server/src/jobs/planAccept.ts), wired into acceptPlanReply after gateSharedScenariosLate and gateProjectCommandScenariosLast and before placeScenariosWhereTheirFilesAre; it emits { kind: "plan_files_added", detail: "package.json added to task 2" } style events. This task adds tests only. It should need NO production code change; if a production change seems needed, stop and return BLOCKED explaining why. The precedent for exactly this kind of test is M63zzzt's: server/src/jobs/planAcceptProjectCommand.test.ts (fixture replay through acceptPlanReply using contextFor / loadPlanReplyFixtures from server/src/jobs/planReplay.ts) and server/src/http/jobsPlanProjectCommand.test.ts (job API with the fixture's reply as the scripted planner answer). Model your tests on those two.

Goal:
(A) New server/src/jobs/planAcceptCheckedFilesReplay.test.ts:
  1. Load fixture server/fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json (its reply and approved_scenarios, as planReplay.ts reads them; the approved scenarios are the run's — cross-check by name against the run's saved job .harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/jobs/e090e5e9-eba3-4442-9172-c9e339ca2c7a.json, read only, and note in a comment where they come from). Build the context with contextFor (as the M63zzzt precedent does) and call acceptPlanReply. Assert ok; the task (the last one) whose scenarios include "Vite and React dependencies are declared with a dev script" has files including "package.json"; events include a plan_files_added event whose detail contains "package.json added to task 2" (use the task number actually reported; it is expected to be 2 — if it is not, report the actual value verbatim as an unresolved issue rather than bending the assertion).
  2. A direct unit test of carryCheckedFilesWithMovedScenarios for a scenario that WAS moved (pass a `moved` entry) onto a carrying task that ALREADY lists package.json (e.g. three tasks, or construct tasksNow directly): returns added [] and that task's files unchanged (no duplicate).
  3. acceptPlanReply does not mutate its inputs for the j39xin replay: deep-copy (structuredClone / JSON) ctx.approvedScenarios before, compare after; the reply string is unchanged trivially.
(B) New server/src/http/jobsPlanCheckedFiles.test.ts modelled on server/src/http/jobsPlanProjectCommand.test.ts (same helpers, scripted model replies, test server — no real models, no 127.0.0.1:7789): a job whose approved scenarios are the j39xin fixture's and whose planner reply is the fixture's reply text; after planning, the job's plan has the scenario "Vite and React dependencies are declared with a dev script" on a task whose files include "package.json", and the job's events include a plan_files_added event mentioning package.json. Use whatever project files the precedent uses / the fixture's context files need so the plan is accepted (mirror the precedent).

Relevant Requirements:
FR192 (3) in .harness/requirements.md (search "[FR192]"); AC191 (b), (c). Milestone criteria M63zzzv-AC2, M63zzzv-AC3 in .harness/milestones.md (section "## M63zzzv").

Acceptance Criteria:
- planAcceptCheckedFilesReplay.test.ts passes: j39xin replay gives the dev-script scenario on a task listing package.json with a plan_files_added event; moved-and-already-listed adds nothing; acceptPlanReply leaves its inputs unmutated.
- jobsPlanCheckedFiles.test.ts passes through the job API with the same outcome.
- No existing test file, no fixture file and no production file changed.

Relevant Files:
- server/src/jobs/planAccept.ts (acceptPlanReply, carryCheckedFilesWithMovedScenarios; read only)
- server/src/jobs/planReplay.ts (loadPlanReplyFixtures, contextFor; read only)
- server/src/jobs/planAcceptProjectCommand.test.ts, server/src/http/jobsPlanProjectCommand.test.ts (precedent; read only)
- server/fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json (read only)
- .harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/jobs/e090e5e9-eba3-4442-9172-c9e339ca2c7a.json (read only)

Files Allowed To Change:
- server/src/jobs/planAcceptCheckedFilesReplay.test.ts (new)
- server/src/http/jobsPlanCheckedFiles.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzv-checked-file-carried); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; test server 127.0.0.1:7799 is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/M63zzzt.md; T1: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/planAccept.ts, server/src/jobs/taskPlanCheckedFiles.test.ts; T2: server/src/jobs/planAcceptCheckedFilesReplay.test.ts, server/src/http/jobsPlanCheckedFiles.test.ts; T0 and T1 are already committed and nothing else runs now). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptProjectCommand.test.ts
cd server && bun test src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlanProjectCommand.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
