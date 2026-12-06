TASK M63zj-T1 — runner that plays the owner: the pass walk

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — new Mac-side script plus a test that drives a stubbed whole feature; no structural risk, but more than a mechanical change.

Goal:
A command-line runner (`bun scripts/e2e-runner.ts ...`) that plays the owner: against a running server (the test server from M63zi), by HTTP only, using only the routes the phone uses, it takes one test feature from a new empty project to the feature's *done* state and reports pass. A focused test with a stubbed model proves it, starting the server as the test server.

Relevant Requirements:
- .harness/requirements.md FR135 (read it in full: `grep -n 'FR135' .harness/requirements.md`), AC133 (pass part only). FR131 (rewritten checks). FR134 (test server).
- Milestone: .harness/milestones.md section "## M63zj" (criteria M63zj-AC1, M63zj-AC2).

Acceptance Criteria:
1. (M63zj-AC1) A new test file shows the runner, started from the command line (spawned as a child process `bun scripts/e2e-runner.ts <args>`, not only imported) against a server started as the test server (`start({ home: <tmp>, port: <free port>, ollamaUrl: fake.url, ... })` from server/scripts/test-server.ts, or the equivalent spawn of src/index.ts with `testServerEnv(...)`), with a stubbed model (server/scripts/fake-ollama.ts `startFakeOllama`):
   - makes a new empty TypeScript project from the kit (POST /v1/projects {name, language:"typescript"});
   - asks for the feature with its fixed request (POST /v1/features {project, description});
   - answers each question round with the first offered option; an open question (no options) with the feature's fixed short answer if it has one, else "No preference" (POST /v1/features/{id}/answers);
   - ends question rounds when the feature allows (POST /v1/features/{id}/enough);
   - approves the plan (POST /v1/features/{id}/plan/approve) because every planned job has at least one check of its own. (Failing the run when a planned job has no check is M63zk's; here the runner may only approve when the condition holds, and must not approve otherwise — a simple guard that ends the run as failed with reason "plan has a job with no checks" is fine but need not be tested here.)
2. (M63zj-AC2) The same test shows the runner approve each job's proposed checks (POST /v1/jobs/{id}/approve), including one FR131 rewrite (the stubbed model makes the first step-definition attempts fail so the server sends checks back for a rewrite; see server/src/http/featureChecksRewritten.test.ts for how to script that — if scripting the rewrite inside the same whole-feature run proves impractical, a second test case in the same new file that drives the runner through a rewrite approval is acceptable), sign off each job that reaches ready_for_sign_off (POST /v1/jobs/{id}/sign-off/approve), and end as a pass only when the feature is `done` with every planned job `approved` and none skipped/thrown away. The test asserts from the runner's request log (it records every request it makes: method, path, status) that every request is one of the phone's routes listed below, and that none is a try again, re-plan, skip or stop route.
3. The runner exits 0 on pass and non-zero on fail, and prints a one-line result.

Phone routes (mobile/src/api/client.ts; server handlers in server/src/http/featureRoutes.ts, jobRoutes.ts, projectRoutes.ts). The runner uses only these:
- GET/POST /v1/projects (client.ts:461, :476)
- POST /v1/features (:659), GET /v1/features/{id} (:645; its body carries `.jobs`), GET /v1/features/{id}/live (:650)
- POST /v1/features/{id}/answers (:665/:670), POST /v1/features/{id}/enough (:675), POST /v1/features/{id}/plan/approve (:680)
- GET /v1/jobs/{id} (:520), POST /v1/jobs/{id}/answers (:545), POST /v1/jobs/{id}/approve (:550), GET /v1/jobs/{id}/sign-off (:604), POST /v1/jobs/{id}/sign-off/approve (:609)
Confirm the exact request bodies from client.ts before using them.
States: FeatureState in shared/api.ts:423-433; JobState shared/api.ts:166-177; job `waiting_for` shared/api.ts:370. Proposed checks: job state waiting_for_you with waiting_for "approval" and a `proposals` array.

Relevant Files:
- server/scripts/test-server.ts (start/stop/testServerEnv/testServerPaths; DEFAULT_TEST_PORT 7799 — tests must use their own temp home and a free port, never 7799's real test home and never 7789)
- server/scripts/fake-ollama.ts (startFakeOllama, FakeScript.chatReply)
- server/src/http/featureJobsFullRun.test.ts, featureJobs.test.ts, featureChecksRewritten.test.ts, featurePauseSteps.test.ts, stepQuoting.test.ts (scripted-reply patterns for questions, plan, checks, step definitions, review and sign-off — reuse their reply shapes; do not edit them)
- server/src/jobs/createProject.ts (kit; KEN_CODE_KITS_DIR override)
- mobile/src/api/client.ts (routes and bodies)

Files Allowed To Change:
- server/scripts/e2e-runner.ts (new)
- server/scripts/e2e-runner.test.ts (new)
- server/scripts/fixtures/e2e/** (new, optional: the test feature definition and scripted replies)
- server/scripts/test-server.ts ONLY for a small additive option if starting it with a fake Ollama and temp home needs one (no behaviour change to existing options; existing test-server tests must still pass)

Constraints:
- Follow existing repository patterns (Bun, TypeScript, bun:test; look at server/scripts/test-server.ts and its test for style).
- Build it red, green, refactor: write the test first, run it and see it fail, then implement.
- The runner talks to the server by HTTP only (fetch with the bearer token); it never imports server internals at run time and never edits the project by hand. It never calls try again, re-plan, skip or stop.
- Runner inputs: server base URL, token (or token file path), and a feature definition (name, language, fixed request, optional fixed short answer) — a JSON file path is fine. A run folder option may exist (T2 fills it); not required here.
- Polling the server for state changes is expected; keep the poll interval configurable so the test is fast. The 45-minute no-change stop is M63zk's, not this task's.
- No existing test is edited (stop and report if one would need to be). Do not introduce dependencies.
- Never contact or restart the owner's real server (127.0.0.1:7789); never use the real home ~/.phone-models or ~/.phone-models-test.
- Do not run the full server suite (it takes ~16 minutes, over the 10-minute shell limit). Run only the focused command below, in the foreground, never in the background.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts scripts/test-server.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, exit status, pass/fail counts; include the red run's failing output)
- Test result
- Unresolved issues
