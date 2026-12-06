TASK — M63ze T2: an approved rewrite of a feature check replaces the feature's saved check for that job (server)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new job->feature listener following the existing onSignOffApproved pattern, plus a pure plan update; stated test oracle through GET /v1/features/{id}".

Goal:
When the owner approves a feature job's rewritten checks after the FR131 send-back (task T1, already committed), the feature's saved checks for that job (FR112: `feature.plan.checks.scenarios[i]` where `feature.plan.check_jobs[i] === job.feature.index`) are replaced by the approved rewrite's versions, so GET /v1/features/{id} shows the new ones and the later steps that use the feature's checks (FR107 feature screen data, FR113 `featureChecksOfJob` / runFeatureChecks after each job approval) use them.

Relevant Requirements:
- .harness/requirements.md lines 1496-1511 (FR131): "When an approved rewrite changes or replaces a feature check put in by code, the feature's saved check for that job (FR112) is replaced by the approved rewrite, and the feature screen and later steps (FR107, FR113) use the new one."

Acceptance Criteria:
- M63ze-AC3: Server tests show that when an approved rewrite changes or replaces a feature check put in by code, the feature's saved check for that job (FR112) is replaced by the approved rewrite, and GET /v1/features/{id} and the later steps that use the feature's checks (FR107, FR113) show and use the new one (FR131, AC129).

What T1 built (read it in server/src/jobs/jobs.ts and jobStore.ts before starting; grep "FR131" / "untestable"):
- `JobProposal.untestable_sent_back?: { at; reasons: string[]; feature_checks?: ProposedScenario[] }` on the approved proposal whose checks were sent back; `feature_checks` is the version before.
- While the send-back is open (a proposal has `untestable_sent_back` and no later proposal is approved), the proposer's reply's FIRST N scenarios (N = job.feature_checks.length) are, by convention, the rewritten feature checks in the same order, labelled new by code.

Design (decided):
1. server/src/jobs/jobs.ts `approve()` (~line 1274): when the job has `feature` and `feature_checks?.length`, and the FR131 send-back is open at the moment of approval (use T1's helper), take `rewritten = latest.proposal.scenarios.slice(0, N)` (structuredClone). Set `job.feature_checks = rewritten`, record on the approved rewrite proposal or as a job event that the feature checks were replaced (keep the before version — it is already on `untestable_sent_back.feature_checks` — and the after version is the approved proposal itself), save, then call a registered listener `featureChecksRewrittenListener(job, rewritten)` if one is registered. Add `onFeatureChecksRewritten(listener: (job: Job, checks: ProposedScenario[]) => void): void` next to `onSignOffApproved` (~line 957), same style. The listener is called synchronously; if it throws, record the error as a job event and do not fail the approval.
2. server/src/jobs/featureJobs.ts: add a pure-ish exported function `replaceFeatureChecksOfJob(store: FeatureStore, featureId: string, index: number, checks: ProposedScenario[]): void` (FR131/FR112 comment). It loads the feature; if it has no plan / too_big / no `check_jobs`, it does nothing. Otherwise it builds new `plan.checks.scenarios` and `plan.check_jobs`: the old scenarios of job `index` are removed and the new `checks` are put in at the position of the first removed one (in order), each with check_jobs entry `index`; other jobs' checks untouched and in place. It re-renders `plan.checks_feature` and `plan.checks_text` the way the plan code does (renderFeature / renderPlainText from ./scenarios, as featurePlan.ts line ~453 does) and saves with `store.update`. If the Feature record has an events/history log (FR108), push one entry saying job <index>'s feature checks were replaced by its approved rewrite; if not, skip that.
3. server/src/http/featureRoutes.ts (~line 135, beside `jobService.onSignOffApproved(...)`): register `jobService.onFeatureChecksRewritten((job, checks) => { if (job.feature) replaceFeatureChecksOfJob(store, job.feature.id, job.feature.index, checks); })` under the same `options.featureJobs && jobService` guard. If the jobService type used there is an interface rather than the class, add the method to that interface.
4. No change to FR113's `featureChecksOfJob` or runFeatureChecks: they read `plan.checks`, so they pick up the new checks — prove it in a test.

Relevant Files:
- server/src/jobs/jobs.ts (approve ~1274; onSignOffApproved ~957; T1's FR131 code)
- server/src/jobs/featureJobs.ts (featureChecksOfJob ~48; onFeatureJobApproved ~130)
- server/src/jobs/featureStore.ts (FeaturePlan ~27-40; FeatureStore.update)
- server/src/jobs/featurePlan.ts (~453: how checks_feature / checks_text are rendered)
- server/src/http/featureRoutes.ts (~120-140 wiring; GET /v1/features/{id} ~285)
- server/src/http/jobsUntestableSendBack.test.ts (T1's tests — how to drive a job to the send-back with a stubbed model)
- server/src/http/featureChecksPutIn.test.ts, featureJobOwnChecks.test.ts, featureChecksRun.test.ts (how feature tests set up a feature with jobs and checks)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featureJobs.ts
- server/src/http/featureRoutes.ts
- server/src/jobs/jobStore.ts (only if a type needs a field)
- server/src/http/featureChecksRewritten.test.ts (new)
No existing test may be edited for this task. If one fails, stop and report it.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red, green, refactor: write the tests first and see them fail.
- Focused tests only; NEVER run the full server suite (`bun test` with no paths). Foreground only.
- Do not touch the live Mac server (no restarts, no POST/PUT/DELETE against it). Tests use in-process servers and stubs.
- Do not touch mobile/, shared/, reports/, research_notes/. No git commits, no git stash.

New tests (server/src/http/featureChecksRewritten.test.ts, names prefixed "M63ze-AC3:"):
- A feature with 2 jobs, each with a saved feature check; job 1's 4 step-definition attempts all fail (stub), its checks are sent back, the proposer's rewrite changes job 1's feature check; the owner approves via the HTTP route -> GET /v1/features/{id} shows job 1's check replaced by the rewrite (plan.checks.scenarios, check_jobs, checks_text / checks_feature), job 2's check unchanged; `featureChecksOfJob(plan, 1)` returns the rewrite.
- The later step uses it: after the approval, the job's `feature_checks` hold the rewrite (what the job's own checks are proved against), and the FR113 feature-checks run (runFeatureChecks or the stub/hook the existing feature tests use for it) is given the new check for job 1.
- A rewrite approved for a single (non-feature) job, and a feature job approval with no open send-back, leave the feature's plan unchanged.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureChecksRewritten.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureChecksPutIn.test.ts src/http/featureJobOwnChecks.test.ts src/http/featureChecksRun.test.ts src/http/featureJobsApprove.test.ts src/http/featuresWiring.test.ts src/http/featureRecord.test.ts

Return:
- Summary
- Files changed
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented approve() replacement + onFeatureChecksRewritten listener (jobs.ts), replaceFeatureChecksOfJob (featureJobs.ts), wiring (featureRoutes.ts), and server/src/http/featureChecksRewritten.test.ts (4 tests). Those changes are STILL IN THE WORKING TREE, uncommitted — build on them, do not redo them. Packet Tests command exit 0, 37 pass. Verifier FAILED it on coverage: no test shows that the FR113 feature-checks run (server/src/jobs/featureChecks.ts:58 `runFeatureChecks`, called from featureRoutes.ts ~123 with `plan: feature.plan`) is given / uses job 1's replaced check after the rewrite is approved — the test only checked the `featureChecksOfJob` selector. Also the unit test's "does nothing without check_jobs" assertion only checks the scenario count (weak; strengthen to toEqual the plan before).
  What this attempt must add: in featureChecksRewritten.test.ts, a test that proves the later FR113 step uses the replaced check — e.g. register a `runChecks` stub/spy through the same options/deps the existing feature tests use (see featureChecksRun.test.ts / featuresWiring.test.ts for how the FR113 run hook is injected or observed), drive job 1 through sign-off approval after the approved rewrite, and assert the run is given a plan whose checks (and checks_feature) hold the rewrite for job 1; or, if runFeatureChecks can be called directly on a real temp project as featureChecksRun.test.ts does, call it with the plan from GET /v1/features/{id} and assert the scenario names it runs/reports include the rewrite and not the original. Strengthen the weak no-op assertion. Do not change production code unless a test shows a real defect.

Escalated: tier (Top, opus, attempt 4)
