## M63zzzzzzr — A package the job asks for from the normal public registry is installed at once without asking the owner, and the phone job page lists the packages added this way

Status: DONE

### Outcome

FR255 (AC254). From the owner's manual test of job f8b81ce1 "test-frontend-react" (notes `.harness/drafts/test-feedback-2026-11-19.md` note 1; the owner left that job waiting, nothing to do about it here). Amends FR70's package pause only. Every request that passes `validatePackageRequest` (server/src/jobs/packageInstall.ts) is recorded in `package_requests` with decision `{ kind: "auto_allowed", at }`, event `package_auto_allowed` (registry, package, version), and installed at once on the same path as today's owner "allow" (today `waitForPackageAnswer` in server/src/jobs/jobs.ts ~5115 pauses the job with `waiting_for` "package" and waits on `packageWaiters`; `answerPackage` ~1610 resumes it). Invalid requests stay refused to the model as today; a failed install is reported as today. The phone job page (mobile/src/app/job/[id].tsx) gains an "Added automatically" line. The old `package/allow` / `package/refuse` routes stay. Types: `auto_allowed` added to the package decision kind in server/src/jobs/jobStore.ts (~149) and shared/api.ts. Owner OK (2026-11-19, in chat, on the full write-up "Yes, write it (Recommended)"): one class-level OK to change existing tests that assert a job pauses (`waiting_for_you` / `waiting_for` "package") for a valid package request, or that drive it on with `package/allow`, so they assert the install runs without a pause and the decision is `auto_allowed`. Only those package-pause assertions change, with no per-test stop; any other existing expect line changing is a stop for the owner. Size/shape at planning: 5 criteria; real entry point through HTTP (a job run on the test server with a scripted model asking for a package); one complexity signal, MULTIPLE_OUTCOMES (server auto-allow, phone list), seam checked: kept as one milestone because the phone line only shows the server's new decision and cannot be shown without it; about 4-5 production files (jobs.ts, jobStore.ts, shared/api.ts, mobile job page and its helper); about 20 existing test files hold package-pause assertions (grep of `package/allow` / `waiting_for: "package"` at planning: server/src/http/jobsPackages, jobsJobModel, jobsScreenKitPackages, featureSlotAnswers, jobsRedInstall, jobsRedInstallCarryOver, jobsReactTsconfig, jobsReactPairInstall, jobsModelConfig, jobsLockfileSync, jobsJestDomTypes, jobsJestDomMatchers, jobsDomTestPreload, jobsDelete, jobsCoderModel; server/scripts/e2e-runner-package, e2e-runner-package-answers, e2e-runner-queue-check; mobile/src/ui/jobsScreen.test.ts, mobile/src/api/client.test.ts); each must be read at implementation to tell a package-pause assertion (covered by the OK) from anything else (not covered).

Owns: FR255. Traces to: FR255, AC254, FR70, FR162, FR206. Depends on: M63zzzzzzq.

### Architecture

C1, C2, C16

### As-Built

.harness/as-built/M63zzzzzzr.md — RECORDED: C1, C4, C16, NEW-shared-api, NEW-e2e-runner observed; 27 of 146 files attributed; 6 edges; 6 claim mismatches (C2 claimed not observed; C4, shared/api.ts, untracked e2e test not claimed; C1 location mobile/app/ vs mobile/src/app/; C16 only in decision records)

### Acceptance Criteria

- [x] **M63zzzzzzr-AC1**: Through HTTP, a job on the test server whose scripted model sends a valid `add_package` request records it with decision `{ kind: "auto_allowed", at }` and event `package_auto_allowed` naming registry, package and version, runs the install at once exactly as after today's owner "allow" (same install command, react-pair partner, tsconfig set-up, FR206 restore after reset, FR162 rules), and the job's state never becomes `waiting_for_you` with `waiting_for` "package" (FR255 (1), (5)).
- [x] **M63zzzzzzr-AC2**: An invalid request (another registry, a URL, a path, a git spec, a range, a bad name) is refused by `validatePackageRequest` with today's reason to the model and never reaches the owner; an auto-allowed install that fails is reported to the model exactly as an allowed install that fails is today (FR255 (1), (2)).
- [x] **M63zzzzzzr-AC3**: `POST /v1/jobs/{id}/package/allow` and `/package/refuse` stay registered, still answer a job that is waiting for a package, and still return 409 `wrong_state` otherwise; the phone's `pendingPackage` returns null for an `auto_allowed` (decided) request (FR255 (4), (5)).
- [x] **M63zzzzzzr-AC4**: The phone job page shows an "Added automatically" line listing every `auto_allowed` request's package and version in request order; owner-answered requests on older jobs show as today (FR255 (3)).
- [x] **M63zzzzzzr-AC5**: Git diff of existing test files from Baseline changes only the agreed package-pause assertions (a valid request pausing the job, or a job driven on with `package/allow`) to the install running without a pause with decision `auto_allowed`; no other existing expect line changes; server and mobile typecheck pass and the focused tests pass with counts recorded (AC254).

### Baseline

494b0c4f5e5423cd45e580068410e1707ed9bc48 on m63zzzzzzr-packages-install-without-asking

### Evidence

- T1 (Mid/sonnet, attempt 3 PASS, e7dfbba0): server auto-allow + FR206 sites + types + test-only `pausePackageRequestsForTests` seam (JobsOptions, jobRoutes.ts plumbing); jobsPackages + new jobsPackagesAutoAllow 14 pass 0 fail, server + mobile typecheck exit 0; zero existing expect lines changed (route tests reach the wait via the seam). Verifier FAIL only on AC1's react-pair/tsconfig clause lacking a test in T1's files; accepted (single install call site) with the clause proven in T3. Packet .harness/tasks/M63zzzzzzr-T1.md, log .harness/evidence/M63zzzzzzr-T1-verifier.log.
- T2 (Cheap/haiku, attempt 1 PASS, 80928d84): `autoAddedPackages` + "Added automatically" line on mobile/src/app/job/[id].tsx; jobProgress `package_auto_allowed` event and fallback "added automatically"; pendingPackage null for auto_allowed tested; 93 pass 0 fail, mobile typecheck exit 0; test diffs add-only. Log .harness/evidence/M63zzzzzzr-T2-verifier.log.
- T3 (Mid/sonnet attempt 3 partial FAIL, 7 of 8 files accepted 4d01a25f; Top/opus attempt 4 PASS d8e434b9, Escalated: tier): group 1 tests (jobsPackagesRestore, jobsJobModel, jobsScreenKitPackages, featureSlotAnswers, jobsRedInstall, jobsRedInstallCarryOver, jobsReactTsconfig, jobsReactPairInstall) 41 pass 0 fail; jobsReactPairInstall / jobsReactTsconfig run on the auto path and still assert react-pair partner and tsconfig set-up; jobsScreenKitPackages (b),(c) pause asserts converted under OK (a); refusal / route tests (jobsPackagesRestore (d), featureSlotAnswers, jobsJobModel (c) only) on the seam with assertions unchanged. Attempt 3 left jobsJobModel stop-during-install tests on the seam; attempt 4 converted them. Logs .harness/evidence/M63zzzzzzr-T3-verifier.log, -T3-attempt4-verifier.log.
- T4 (Mid/sonnet, attempt 3 PASS, 5ef6072c): group 2 tests; 6 files changed with only OK (b) removals; 31 + 30 + 19 pass; jobsDelete M51zzzi-AC4 fails (untouched file, known flake; see Follow-ups). Log .harness/evidence/M63zzzzzzr-T4-verifier.log.
- Routing record: T1 Mid attempt 3 PASS; T2 Cheap attempt 1 PASS; T3 Mid attempt 3 FAIL (jobsJobModel seam misuse) -> Top attempt 4 PASS; T4 Mid attempt 3 PASS.

### Validation

Reviewer runs, foreground, at most ~5 files per call:
- `cd server && bun test src/http/jobsPackages.test.ts src/http/jobsPackagesAutoAllow.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsJobModel.test.ts`
- `cd server && bun test src/http/jobsScreenKitPackages.test.ts src/http/featureSlotAnswers.test.ts src/http/jobsRedInstall.test.ts src/http/jobsRedInstallCarryOver.test.ts`
- `cd server && bun test src/http/jobsReactTsconfig.test.ts src/http/jobsReactPairInstall.test.ts src/http/jobsResumeRestorePackages.test.ts src/http/jobsSplitReplay04.test.ts`
- `cd server && bun test src/http/jobsModelConfig.test.ts src/http/jobsLockfileSync.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsJestDomMatchers.test.ts`
- `cd server && bun test src/http/jobsDomTestPreload.test.ts src/http/jobsDelete.test.ts src/http/jobsCoderModel.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-queue-check.test.ts`
- `cd server && bun run typecheck`
- `cd mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/ui/jobProgress.test.ts src/api/client.test.ts && bun run typecheck`

### Review

- Cycle 1: PASS — tier Top, model opus (TOP_TASK_IN_DIFF: T3 attempt 4 Top; T1, T4 Mid; T2 Cheap), diff 494b0c4f..5af8762b, scope whole milestone. Per criterion AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS, AC5 PASS; findings 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL. Reviewer reviewer re-ran server groups 1-5 (34/0, 14/0, 17/0, 30/0, 40/1 — the 1 is jobsDelete.test.ts:280 M51zzzi-AC4, also failing 2/2 at Baseline 494b0c4f in a temp worktree, pre-existing), server typecheck exit 0, mobile 182/0 + typecheck exit 0; full suite not run (owner focused-tests rule). OPTIONAL: unused leftovers in jobsPackagesAutoAllow.test.ts (py fixtures, waitingForPackage, taskCommitFiles, existsSync/mkdirSync imports, no-op before() check); waitForPackageAnswer name/comment still describe the test-only pause path (~jobs.ts:5113). Log .harness/evidence/M63zzzzzzr-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-19 from the owner's manual test (FR255-FR257 agreed 2026-11-19, requirements Decisions entry of that date). 5 criteria; one signal MULTIPLE_OUTCOMES, seam checked and kept whole (see Outcome).
- Owner OK (2026-11-19, in chat, on the full write-up "Yes, write it (Recommended)"): one class-level OK to change existing tests that assert a job pauses (`waiting_for_you` / `waiting_for` "package") for a valid package request, or that drive it on with `package/allow`, so they assert the install runs without a pause and the decision is `auto_allowed`. Only those package-pause assertions change, with no per-test stop; any other existing expect line changing is a stop for the owner.
- Interpretation (recorded at planning): no new request can make a job wait for a package any more, so the kept allow/refuse route tests reach a package wait through a test-only seam (for example a JobsOptions switch that restores today's pause, or an internal call) chosen at implementation; production code never pauses for a package. Changing those route tests to reach the wait that way falls under the owner's class-level OK; their assertions on what the routes do stay.
- The e2e runner's package answering stays unchanged and is simply not reached (FR255 (4)); its own tests change only under the class-level OK.
- jobsDelete M51zzzi-AC4 (server/src/http/jobsDelete.test.ts:280) failed 3/3 at HEAD during T4 and passed 1/1 at Baseline 494b0c4f (temp worktree, removed); file untouched by this milestone; same extra `waiting_to_start` "is interrupted" event as the pre-existing order-dependent flake diagnosed in archive M63zzzzzza. Reviewer to judge regression vs flake.
- server/scripts/e2e-runner-package.test.ts is untracked since 2026-11-07 (not in git) and still holds package-pause assertions; left untouched. server/src/jobs/orkerTurn.ts is an empty untracked stray from 2026-11-10.
- Dead `allowPackage` parameter left in `runJob` of jobsRedInstall, jobsJestDomTypes, jobsJestDomMatchers, jobsDomTestPreload tests (callers still pass true); harmless, tidy later.
- The phone "Added automatically" line is checked by a source-text structure test (jobsScreens.structure.test.ts), matching that file's pattern; no rendered-screen test.
- Review cycle 1 OPTIONAL (not implemented): tidy unused leftovers in server/src/http/jobsPackagesAutoAllow.test.ts; rename/re-comment waitForPackageAnswer in server/src/jobs/jobs.ts (~5113).
- jobsDelete.test.ts:280 (M51zzzi-AC4) fails at Baseline 494b0c4f too (reviewer 2/2 in temp worktree) — pre-existing, not this milestone.

