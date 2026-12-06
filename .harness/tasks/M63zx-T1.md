TASK

Tier: Mid (sonnet). Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail="new runner behaviour (package answers, once-only keying, log/report lines) plus a stub-server test; one production file".

Goal:
The e2e test runner (server/scripts/e2e-runner.ts, `tendJob`) answers a job's package request the way the owner would: when a job is `waiting_for_you` with `waiting_for === "package"`, it takes the NEWEST entry in the job's `package_requests` with no decision yet and answers it once — `POST /v1/jobs/{id}/package/allow` when that request's registry is the project language's own (`npm` for a `typescript` project, `pypi` for a `python` project; the language is `opts.feature.language`), otherwise `POST /v1/jobs/{id}/package/refuse`. Each request is answered at most once (key it so a stale repeat of the same waiting record does not send a second answer; a later request on the same job, e.g. `react-dom` after `react`, gets its own answer). After a refusal the run simply carries on (keep polling as today). The runner log (runner.log) and the run's report.md name each package asked for (registry, name, version, reason) and the answer given. Any other wait the runner does not handle (`library_step`, `task_question`, ...) still fails the run at once with today's exact reason text: `job ${id} is waiting for ${job.waiting_for}, which the runner does not answer`. The `approval` wait behaves exactly as today.

Relevant Requirements:
FR144 (1)-(6) in .harness/requirements.md (around line 1749); AC142; milestone M63zx in .harness/milestones.md (around line 2874). Read them.

Acceptance Criteria:
- M63zx-AC1: Runner tests with a stubbed server show a job in a TypeScript project waiting for an `npm` package gets exactly one `package/allow` call and the run carries on to its normal end; a request from another registry (for example `pypi` in a TypeScript project) gets exactly one `package/refuse` and the run carries on.
- M63zx-AC2: Runner tests show two package requests on one job get one answer each and no request is answered twice; the runner log and the run's report name each package (registry, name, version, reason) and the answer given.
- M63zx-AC3: A runner test shows a job waiting for `library_step` still fails the run at once with today's reason.
- M63zx-AC4: The only changed existing-test assertions are the route lists in `server/scripts/e2e-runner-failures.test.ts` (NEVER_ROUTES ~line 170-172) and `server/scripts/e2e-dry-run.test.ts` (NEVER_ROUTES ~line 44-46): remove `package\/(allow|refuse)|` from the never-used regex and, if the file has an allowed-routes list, add `POST /v1/jobs/{id}/package/(allow|refuse)` to it. NO other line in any existing test file may change. Server typecheck and the focused tests pass.

Relevant Files:
- server/scripts/e2e-runner.ts (tendJob ~line 361-380; log/report writers: `writeRunFolder` ~line 412-440 and the plain-words log near line 176; RunResult ~line 66)
- server/src/http/jobRoutes.ts lines 67-74 (`readConfirm`: body `{ confirm?: ... }`) and 336-356 (package routes); follow `service.allowPackage` / `refusePackage` in server/src to see what `confirm` must be (e.g. the request number or package name) and what a package request record looks like (`package_requests` entries: registry, package/name, version, reason, decision). Send exactly the body the real route needs.
- server/scripts/e2e-runner-failures.test.ts, server/scripts/e2e-runner.test.ts (existing stub-server test patterns to copy)
- server/scripts/e2e-runner-package.test.ts — an UNTRACKED leftover written by an earlier stopped session. Do NOT edit, delete, run or commit it. You may read it for ideas. If you export a helper, prefer `packageAnswerFor(language, registry): "allow" | "refuse"` (the name/signature it expects), but this is optional.

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-package-answers.test.ts (NEW — put all new tests here)
- server/scripts/e2e-runner-failures.test.ts (ONLY the NEVER_ROUTES / allowed route-list lines, as above)
- server/scripts/e2e-dry-run.test.ts (ONLY the NEVER_ROUTES / allowed route-list lines, as above)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.
- No app code changes (nothing under server/src, shared/, mobile/).
- Keep every existing test assertion unchanged except the two route lists above. If anything else would need to change, STOP and return BLOCKED explaining why.
- Never push; never commit (the orchestrator commits); never switch branches; never run git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Leave all other uncommitted files (e.g. .harness/evidence/e2e/**, the leftover e2e-runner-package.test.ts) untouched.
- Never restart com.harness.server, never use launchctl; do not contact 127.0.0.1:7789 at all (tests use their own stub on a free loopback port).
- No shell polling loops (while/until, sleep-and-check). Run commands once in the foreground with a timeout.
- Never copy tokens into any file, log or message.
- Do NOT run the full server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per file)
- Unresolved issues
- Result: PASS | FAIL | BLOCKED | CONTINUE
