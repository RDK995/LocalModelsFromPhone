TASK — M63zzzzzzr T1: valid package requests are auto-allowed and installed at once (server core + types)

Tier: Mid (sonnet). Routing: { tier: Mid, model: sonnet, reason_code: ORDINARY_IMPLEMENTATION, detail: "behaviour change on the job package path plus a test-only seam; several consumers of decision kind must learn auto_allowed" }

Goal:
Every `add_package` request that passes `validatePackageRequest` is recorded with decision `{ kind: "auto_allowed", at }`, event `package_auto_allowed`, and installed at once on exactly the same code path as today's owner "allow". The job never enters `waiting_for_you` / `waiting_for: "package"` in production. A test-only JobsOptions switch restores today's pause so the kept `package/allow` / `package/refuse` route tests can still reach a waiting job.

Relevant Requirements:
FR255 (1), (2), (4), (5) — .harness/requirements.md lines 5581-5604. AC254 (lines 7629-7633). FR70, FR162, FR206 unchanged otherwise.

Acceptance Criteria:
- AC1: Through HTTP (the existing jobsPackages.test.ts style: test server + scripted model), a job whose scripted model sends a valid `add_package` records `package_requests[n].decision = { kind: "auto_allowed", at }`, an event `{ kind: "package_auto_allowed", detail: "<registry> <package>@<version>" }` (same detail shape as `package_allowed` today), runs the install at once (same install command, react-pair partner, tsconfig set-up via setUpAfterInstall, FR162 rules), and the job's state is never `waiting_for_you` with `waiting_for` "package" (assert by observing every saved state / events: no `package_requested` event, no waiting state).
- AC1 (FR206): every place that today treats a package as owner-allowed via `decision?.kind === "allow"` (server/src/jobs/jobs.ts ~5246 alreadyInstalled, ~5263 and ~5316 restore/carry-over after reset) must treat `"auto_allowed"` exactly the same. Add a focused test that an auto-allowed installed package counts as already installed / is restored the same way an allowed one is (mirror an existing FR206 test in jobsPackages.test.ts or a neighbouring file).
- AC2: an invalid request (other registry, URL, path, git spec, range, bad name) is still refused by `validatePackageRequest` with today's reason to the model and creates no package_requests entry and no wait; an auto-allowed install that fails is reported to the model exactly as an allowed install that fails today (isError, same feedback text from installPackage).
- AC3: `POST /v1/jobs/{id}/package/allow` and `/package/refuse` stay registered, still answer a job that is waiting for a package (reached via the test-only seam), and still return 409 `wrong_state` otherwise.
- Types: `"auto_allowed"` added to the PackageRequest decision kind in server/src/jobs/jobStore.ts (~line 149) and to JobPackageRequest.decision in shared/api.ts (~line 304). Update the doc comments there (the "pending one is last with decision null" note stays true).

Design (decided; follow it):
- Refactor `waitForPackageAnswer` (jobs.ts ~5116) so the single call site (~4484) gets a resolved PackageRequest. Default (production): push entry with `decision: { kind: "auto_allowed", at }`, push event `package_auto_allowed`, save, return the entry at once (no state change, no packageWaiters, no pause time counted). With the test-only option set: today's behaviour unchanged (pause, `package_requested` event, packageWaiters).
- The test-only option: add a field to the existing JobsOptions (or whatever options object JobsService/Jobs takes — find it in jobs.ts) named `pausePackageRequestsForTests?: boolean`, documented as test-only (FR255 (4): keeps the old allow/refuse routes reachable). Production code never sets it.
- At the call site (~4489) install when `decision?.kind === "allow" || decision?.kind === "auto_allowed"`. Do not duplicate the install block.
- `answerPackage` is unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (call site ~4470-4510; answerPackage ~1600-1632; waitForPackageAnswer ~5110-5126; FR206 helpers ~5240-5330; JobsOptions definition)
- server/src/jobs/jobStore.ts (~138-150)
- shared/api.ts (~294-306)
- server/src/http/jobsPackages.test.ts (existing package tests; the main file to update)
- server/src/jobs/packageInstall.ts (validatePackageRequest; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- shared/api.ts
- server/src/http/jobsPackages.test.ts
- server/src/http/jobsPackagesAutoAllow.test.ts (new; put new AC1/AC2 tests here)
- server/src/http/jobRoutes.ts (amended by the orchestrator after attempt 1: JobsOptions lives here; option plumbing only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests. EXISTING TEST RULE (owner's class-level OK, recorded in the milestone): in jobsPackages.test.ts you may change only assertions that a valid package request pauses the job (`waiting_for_you` / `waiting_for: "package"`, `package_requested` event, pendingness) or that drive the job on with `package/allow`, so they assert the install runs without a pause and the decision is `auto_allowed`. For tests of the allow/refuse ROUTES themselves, keep their assertions on what the routes do unchanged and make them reach the wait by constructing the jobs service with `pausePackageRequestsForTests: true` (that setup change is covered by the OK). ANY other existing `expect` line changing is forbidden — if you believe one must change, stop and return BLOCKED naming the file:line and why.
- Do not touch any other existing test file in this task (other test files that break are later tasks). Do not touch the untracked file server/scripts/e2e-runner-package.test.ts.
- Never git stash, never commit.
- The server bun suite is too large for one shell call: run only the focused files below, foreground, never backgrounded.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPackages.test.ts src/http/jobsPackagesAutoAllow.test.ts && bun run typecheck && cd ../mobile && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- For jobsPackages.test.ts: a list of every changed existing `expect` line (old -> new) and which part of the class-level OK covers it
- Unresolved issues
