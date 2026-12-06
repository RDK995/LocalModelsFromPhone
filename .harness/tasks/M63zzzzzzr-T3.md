TASK — M63zzzzzzr T3: bring existing server package tests (group 1) in line with auto-allowed packages, under the owner's class-level OK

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
- server/src/http/jobsPackagesRestore.test.ts
- server/src/http/jobsJobModel.test.ts
- server/src/http/jobsScreenKitPackages.test.ts
- server/src/http/featureSlotAnswers.test.ts
- server/src/http/jobsRedInstall.test.ts
- server/src/http/jobsRedInstallCarryOver.test.ts
- server/src/http/jobsReactTsconfig.test.ts
- server/src/http/jobsReactPairInstall.test.ts
- server/src/http/jobsPackagesAutoAllow.test.ts and server/src/http/jobsPackages.test.ts (read only, for patterns)
- server/src/jobs/jobs.ts (read only)

Files Allowed To Change:
- server/src/http/jobsPackagesRestore.test.ts
- server/src/http/jobsJobModel.test.ts
- server/src/http/jobsScreenKitPackages.test.ts
- server/src/http/featureSlotAnswers.test.ts
- server/src/http/jobsRedInstall.test.ts
- server/src/http/jobsRedInstallCarryOver.test.ts
- server/src/http/jobsReactTsconfig.test.ts
- server/src/http/jobsReactPairInstall.test.ts

Constraints:
- Follow existing repository patterns. No new dependencies. Do not touch the untracked server/scripts/e2e-runner-package.test.ts or anything under server/fixtures/.
- Never git stash, never commit.
- Run bun tests foreground only, never backgrounded, in the groups given (each group takes a few minutes). Another bun test process from an earlier session may be running; do not kill it.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPackagesRestore.test.ts src/http/jobsJobModel.test.ts src/http/jobsScreenKitPackages.test.ts src/http/featureSlotAnswers.test.ts src/http/jobsRedInstall.test.ts src/http/jobsRedInstallCarryOver.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsReactPairInstall.test.ts

Return:
- Summary
- Files changed
- Tests run (pass/fail counts per file)
- Test result
- For every changed existing `expect` line: file:line, old -> new, and which part of the OK ((a), (b), or seam) covers it; also list every test switched to the seam
- Unresolved issues

---
Previous Attempt (attempt 3, Mid/sonnet, verifier FAIL on one file only; the other seven files were accepted and committed in 4d01a25f):
- What was tried: server/src/http/jobsJobModel.test.ts got `pausePackageRequestsForTests: true` on its one shared server (line ~119), because route test (c) (~line 294) needs the pause. That also left the `stoppedInInstall()` helper (~lines 475-490, which waits for the package pause and calls package/allow at ~479-481) and its tests (i) ~515, (j) ~548, (k) ~588 on the old pause.
- Why it failed: (i), (j), (k) are about stopping / resuming / throwing away a job DURING AN INSTALL — their subject is the install, not the allow route — so the rule requires converting them (b) to the auto-allowed path, not the seam.
Escalated: tier (attempt 4, Top/opus).

RETRY SCOPE (attempt 4): only server/src/http/jobsJobModel.test.ts. Keep the seam for test (c) only (e.g. a second server / jobs service built with the seam just for (c), or whatever the file's patterns allow), and convert stoppedInInstall() so (i), (j), (k) run on the default auto-allowed path: no package wait, no package/allow call (e.g. start the install hold before the job reaches add_package, as server/src/http/jobsCoderModel.test.ts now does with `const hold = holdInstalls()` before approve). Every existing expect in (c), (i), (j), (k) and the rest of the file stays unchanged, except the package/allow status expect inside stoppedInInstall, which goes with the removed allow call under (b).
Files Allowed To Change (attempt 4): server/src/http/jobsJobModel.test.ts only.
Tests (attempt 4): cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsJobModel.test.ts
