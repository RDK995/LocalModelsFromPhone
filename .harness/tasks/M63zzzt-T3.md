TASK M63zzzt-T3 — through the job API, run nclx53's plan reply records the whole-project move and no plan_files_added for the package

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new HTTP-level test driving a job through plan acceptance with stub model replies; follows an existing test's setup".

Goal:
Add one new job-API test proving FR190 (3)'s last sentence / AC189 (d): accepting run nclx53's plan reply through the real job API (createServer, stub Ollama client) records the whole-project move and no plan_files_added for the package name. Production code is already done (T1, T2) — this task adds a test only. If the test shows the production code does not do this through the API, do NOT change production code: return FAIL with the observed events.

Copy the setup pattern of server/src/http/jobsPlanSharedScenario.test.ts (fake Ollama `chat` shifting from a `replies` array, console.log filter, createProject, setValidToken, job creation and approval flow) and, for scenario/step replies, server/src/http/jobsPlanScenarioFiles.test.ts (it already asserts plan_normalised / plan_files_added events). The model replies to feed:
 - the approved scenarios: the two in the fixture's `context.approved_scenarios` of server/fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json ("React and Vite dependencies are declared in package.json" with `package.json lists the package {string}` steps including "@vitejs/plugin-react", and "Entry point files exist and the project builds successfully" with `I run the project command {string}` "bun run build"), fed in whatever reply shape the scenario/steps step of the job flow expects (see how the two model tests above build them);
 - the plan reply: the fixture's `reply` string verbatim (read it from the fixture file at test time, or copy it verbatim).
The project must be a TypeScript project whose project command list allows "bun run build" (see how the existing tests or createProject set the project's commands; the fixture's context lists the kit's commands). Use a temp dir; files index.html and src/main.tsx must not exist in it.

Relevant Requirements:
FR190 (3), AC189 (d) (.harness/requirements.md lines 3294-3333, 4880-4889).

Acceptance Criteria (part of milestone M63zzzt-AC3):
- New file server/src/http/jobsPlanProjectCommand.test.ts. After plan acceptance via the API, the job's saved plan (as returned by GET of the job) has "Entry point files exist and the project builds successfully" on task 3 only, and job.events contains a plan_normalised whose detail includes `Scenario "Entry point files exist and the project builds successfully" moved from task 1 to task 3 (it runs a whole-project command)`.
- No job event of kind plan_files_added has a detail containing "@vitejs/plugin-react", and no saved task's files contains "@vitejs/plugin-react".
- Red check: state in the return that this test would fail on the baseline (85d23b68) by reasoning from the code (do not check out or revert anything) — or demonstrate it by temporarily NOT applying anything; do not modify production files.
- Existing tests pass unchanged.

Relevant Files:
- server/src/http/jobsPlanSharedScenario.test.ts, server/src/http/jobsPlanScenarioFiles.test.ts — read only (patterns)
- server/fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json — read only
- server/src/jobs/planAccept.ts, server/src/jobs/planProjectCommand.ts — read only

Files Allowed To Change:
- server/src/http/jobsPlanProjectCommand.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzt-whole-project-last-task); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- T0-T2 of this milestone are committed (5b0733c9, f00560c5, bf9d3a3d): gateProjectCommandScenariosLast in server/src/jobs/planProjectCommand.ts wired into acceptPlanReply, and collectFilePaths skipping package names. Do not change any production file.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/http/jobsPlanProjectCommand.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsSettledByCommand.test.ts src/http/jobsPlanRedGreen.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
