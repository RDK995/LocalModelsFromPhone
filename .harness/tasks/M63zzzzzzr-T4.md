TASK — M63zzzzzzr T4: bring existing server package tests (group 2) in line with auto-allowed packages, under the owner's class-level OK

Tier: Mid (sonnet). Routing: { tier: Mid, model: sonnet, reason_code: ORDINARY_IMPLEMENTATION, detail: "per-assertion judgement on which existing expect lines fall under the owner's class-level OK; a wrong edit is an unauthorised test change" }

Context (decided in T1, committed e7dfbba0):
- Every valid add_package request is now recorded with decision { kind: "auto_allowed", at }, event "package_auto_allowed" (detail "<registry> <package>@<version>"), and installed at once on the same code path as the old owner "allow". The job never enters waiting_for_you / waiting_for "package" in production. No "package_requested" event for valid requests.
- Test-only seam: JobsOptions field `pausePackageRequestsForTests: true` (passed where the test server / jobs service is constructed; see server/src/http/jobsPackages.test.ts lines ~61 and ~246 and server/src/http/jobRoutes.ts for how it is plumbed) restores the old pause so the package/allow and package/refuse routes can be reached.
- Read server/src/http/jobsPackagesAutoAllow.test.ts for the assertion style of the new behaviour.

Goal:
Each file below passes. Where a test drove a job past a package pause (waited for waiting_for "package", called POST /v1/jobs/{id}/package/allow) or asserted the pause, convert it to the new behaviour: no wait, no allow call, and where the test asserted the decision / pause, assert decision kind "auto_allowed" and no package wait instead. Everything else each test checks stays exactly as it is.

Relevant Requirements:
FR255 (1), (4), (5), AC254 — .harness/requirements.md lines 5581-5604 and 7629-7633. Milestone M63zzzzzzr AC1 and AC5 (.harness/milestones.md, section "## M63zzzzzzr").

Acceptance Criteria:
- All files in Tests pass.
- EXISTING TEST RULE (owner's class-level OK, recorded in the milestone Outcome): you may change only (a) assertions that a valid package request pauses the job (waiting_for_you / waiting_for "package", package_requested event, a pending request with decision null) into assertions that the install ran without a pause and decision kind is "auto_allowed" (and the matching event package_auto_allowed where a package_allowed event was asserted), and (b) the steps that drive the job on with package/allow (remove the wait + allow call). For a test whose SUBJECT is the allow/refuse route or an owner refusal (only reachable via the old pause), you may instead add `pausePackageRequestsForTests: true` to its setup and keep all its assertions unchanged. Prefer conversion (a)/(b) for every test whose subject is the install itself (react-pair partner, tsconfig set-up, lockfile, restore after reset, red install, screen kit packages, etc.), so those tests now prove the auto-allowed path behaves the same as the old allow path.
- ANY other existing `expect` line changing is forbidden. If you believe one must change, stop and return BLOCKED naming file:line, the old line, and why. Do not delete tests, do not add skip/only/todo.
- If a test fails for a reason unrelated to packages, do not "fix" it; report it (file, test name, failure) under Unresolved issues. Do not change production code.
- A file that already passes needs no change.

Relevant Files:
- server/src/http/jobsResumeRestorePackages.test.ts
- server/src/http/jobsSplitReplay04.test.ts
- server/src/http/jobsModelConfig.test.ts
- server/src/http/jobsLockfileSync.test.ts
- server/src/http/jobsJestDomTypes.test.ts
- server/src/http/jobsJestDomMatchers.test.ts
- server/src/http/jobsDomTestPreload.test.ts
- server/src/http/jobsDelete.test.ts
- server/src/http/jobsCoderModel.test.ts
- server/scripts/e2e-runner-package-answers.test.ts
- server/scripts/e2e-runner-queue-check.test.ts
- server/src/http/jobsPackagesAutoAllow.test.ts and server/src/http/jobsPackages.test.ts (read only, for patterns)
- server/src/jobs/jobs.ts (read only)

Files Allowed To Change:
- server/src/http/jobsResumeRestorePackages.test.ts
- server/src/http/jobsSplitReplay04.test.ts
- server/src/http/jobsModelConfig.test.ts
- server/src/http/jobsLockfileSync.test.ts
- server/src/http/jobsJestDomTypes.test.ts
- server/src/http/jobsJestDomMatchers.test.ts
- server/src/http/jobsDomTestPreload.test.ts
- server/src/http/jobsDelete.test.ts
- server/src/http/jobsCoderModel.test.ts
- server/scripts/e2e-runner-package-answers.test.ts
- server/scripts/e2e-runner-queue-check.test.ts

Constraints:
- Follow existing repository patterns. No new dependencies. Do not touch the untracked server/scripts/e2e-runner-package.test.ts or anything under server/fixtures/.
- Never git stash, never commit.
- Run bun tests foreground only, never backgrounded, in the groups given (each group takes a few minutes). Another bun test process from an earlier session may be running; do not kill it.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsResumeRestorePackages.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsModelConfig.test.ts src/http/jobsLockfileSync.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsDelete.test.ts src/http/jobsCoderModel.test.ts && bun test scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-queue-check.test.ts

Return:
- Summary
- Files changed
- Tests run (pass/fail counts per file)
- Test result
- For every changed existing `expect` line: file:line, old -> new, and which part of the OK ((a), (b), or seam) covers it; also list every test switched to the seam
- Unresolved issues
