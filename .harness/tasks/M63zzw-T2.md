TASK  (M63zzw T2 — tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: one message suffix on one error path, stated text, stub-server test)

Goal:
When POST /v1/projects answers 409 with error code name_taken, the runner's failure reason keeps today's text and adds that the project was left over from an earlier run and the test server was not cleared.

Relevant Requirements:
FR168 (2) and (3), AC167 (d)(e) — .harness/requirements.md lines 2544-2566 and 3899-3906.

Acceptance Criteria:
- M63zzw-AC3: With a stub server, a 409 name_taken on POST /v1/projects gives a FAIL whose runner line, report.md reason and summary keep "POST /v1/projects was refused with 409" and say "a project with this name was left over from an earlier run; the test server was not cleared"; a 401 there keeps today's wording (no leftover text).

Design (decided):
- server/scripts/e2e-runner.ts, in call() (~line 225-228): today it throws `RunFailed(`${method} ${path} was refused with ${res.status}: ${said}`)`. When method is POST, path is "/v1/projects", res.status is 409 and the error code (`json?.error?.code`; check server/src/http/projectRoutes.ts ~line 60 for the exact body shape the server sends for name_taken and match it) is "name_taken", append `; a project with this name was left over from an earlier run; the test server was not cleared` to that message. Everything else unchanged. Because reason flows into the FAIL line (~557), report.md "The server's reason" and "Summary" (~475-477), no other change should be needed — confirm.

Relevant Files:
- server/scripts/e2e-runner.ts
- server/src/http/projectRoutes.ts, server/src/jobs/createProject.ts (read only, error body shape)
- server/scripts/e2e-runner-failures.test.ts (read only; copy its stub-server / run-folder pattern, e.g. failedRun, expectFailedRunFolder near line 292-296)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-leftover.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests. Do NOT edit any existing test file; no existing expect line may change.
- Red -> Green -> Refactor: write the new test first and see it fail.
- The new test uses a small stub HTTP server (Bun.serve on port 0 is fine) that answers POST /v1/projects with 409 and the server's name_taken body; run the runner's exported run (or main-equivalent the existing tests use) and check: result FAIL, reason contains both "POST /v1/projects was refused with 409" and "a project with this name was left over from an earlier run; the test server was not cleared"; report.md in the out dir contains it in the reason and Summary lines; the printed FAIL line contains it (if the existing tests capture console output, do the same; otherwise check the line built from result). Plus a 401 case: reason contains "was refused with 401" and does NOT contain "left over".
- Hard rules: never push; never commit, merge or switch branches (the orchestrator commits); never git stash / reset --hard / checkout -- / restore / clean; never touch launchctl or the owner's server; no requests to 127.0.0.1:7789; no polling/sleep loops; never write tokens anywhere; leave others' uncommitted files (.harness/evidence/**, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) alone. Another worker is concurrently editing server/scripts/e2e-driver.ts and server/scripts/e2e-driver-leftover.test.ts — do not touch those.
- No full suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-leftover.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts && bun run typecheck
(one foreground call, timeout up to 10 minutes)

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result (PASS/FAIL)
- Unresolved issues
