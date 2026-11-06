TASK M63zj-T1b — missing assertions in the runner's pass-walk test

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — tests written from assertions this packet states, plus a small stub-reply change in the same new test file; the runner itself should need at most a one-line fix if an assertion exposes a bug.

Context:
M63zj-T1 (packet .harness/tasks/M63zj-T1.md — read it) added, uncommitted on branch m63zj-runner:
server/scripts/e2e-runner.ts, server/scripts/e2e-runner.test.ts, server/scripts/fixtures/e2e/shout-feature.json.
Its test is green, but the verifier (.harness/evidence/M63zj-T1-verifier.log) found these packet criteria unasserted. Add the assertions. Do not rewrite the runner or the existing test's setup.

Goal:
Every T1 packet criterion has an assertion in server/scripts/e2e-runner.test.ts.

Acceptance Criteria (each must be asserted, from what the server or the runner's request log actually recorded):
1. The project was created with language "typescript" (assert the POST /v1/projects body, from the runner's request log if it logs bodies — add body logging to the runner's request log if it does not — or from the server's GET /v1/projects / project record).
2. The feature was asked for with the fixture's fixed request text (assert the POST /v1/features `description` equals the fixture's request; or the feature record's description).
3. Each question round was answered with the first offered option: assert the answer sent (or the feature record's recorded answer) equals the first option of the question the stub asked.
4. An open question (one with no options) is answered with the feature's fixed short answer ("Keep it simple" in the fixture). Script the stub so one question in the answered round has no options, and assert that answer. Also add a check that with no fixed short answer the runner sends "No preference" — a unit test of the runner's exported answer-choosing function is enough for this one (export it if needed; no behaviour change).
5. The second POST /v1/jobs/{id}/approve approved the FR131 rewrite: assert, from the job record (GET /v1/jobs/{id} at the end, or the server's record of approvals/proposals), that the approved proposal is the rewritten one (proposal 2, check "Shout loudly at Ann").
6. The runner exits non-zero with a one-line FAIL on a failing run: add a small second test case in the same file where the run must fail cheaply (e.g. a refused route: point the runner at the test server with a wrong token, or a feature definition with an unsupported language so POST /v1/projects refuses). Assert exit code !== 0 and a single line starting "FAIL".
7. The plan guard: a unit test of the runner's exported "every planned job has a check of its own" function (export it if needed) returns false for a plan with a job that has no check and true for one where every job has one.

Relevant Files:
- server/scripts/e2e-runner.ts, server/scripts/e2e-runner.test.ts, server/scripts/fixtures/e2e/shout-feature.json
- .harness/evidence/M63zj-T1-verifier.log (the gaps, with line numbers)

Files Allowed To Change:
- server/scripts/e2e-runner.test.ts
- server/scripts/e2e-runner.ts (only: export existing helpers, add request-body logging to the request log, or a minimal fix an assertion exposes — say which)
- server/scripts/fixtures/e2e/** 

Constraints:
- Follow the existing test's patterns. Do not remove or loosen any existing assertion in e2e-runner.test.ts.
- Red first where it applies: run the new assertions and record their output before any runner change.
- No other test file is edited. No new dependencies.
- Never contact or restart 127.0.0.1:7789; never use ~/.phone-models or ~/.phone-models-test.
- Do not run the full server suite (~16 min, over the 10-min shell limit). Only the command below, foreground, never in the background.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts scripts/test-server.test.ts && bun run typecheck

Return:
- Summary (which assertion covers which numbered criterion, with file:line)
- Files changed
- Tests run (command, exit status, counts)
- Test result
- Unresolved issues
