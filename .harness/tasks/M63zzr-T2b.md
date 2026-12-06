TASK — M63zzr T2b: a menu job's proposal request no longer offers the feature checks' steps "as a new step"

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one condition at one line plus a test whose assertion is stated here.

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (server code in server/; run commands from server/). Branch m63zzr-feature-checks-menu. Do NOT commit; the orchestrator commits.

Goal:
In server/src/jobs/jobs.ts, the proposal request (~line 4519) pushes `featureCheckStepsBlock(job.feature_check_steps)` for a feature job. Its lead (`FEATURE_CHECK_STEPS_LEAD`, server/src/jobs/featureHandoff.ts:25) tells the model the steps "may be used as a new step", which a menu job refuses (FR163 (3): no new_step), and after T2 it can list steps of feature checks that were dropped as not on the menu. Change: push that block only when the job is NOT a menu job (`!this.isMenuJob(job)`). A menu job's request already lists every step it may use (the check menu block) and its kept feature checks are put in by code. Nothing else changes; a non-menu feature job's request is byte-identical to today.

Relevant Requirements:
- .harness/requirements.md lines 2434-2449 (FR164 (1)) and FR163 (3) in 2368-2433.

Acceptance Criteria:
- New test file server/src/http/featureJobCheckStepsMenu.test.ts, modelled on server/src/http/featureJobCheckSteps.test.ts (and on server/src/http/featureChecksPutInMenu.test.ts for a menu feature job with `checkMenu: true`), written red first: for a menu feature job whose feature has check steps, the first proposal request's messages do not contain `FEATURE_CHECK_STEPS_LEAD`; with `checkMenu` off the same setup's request still contains it.
- No existing test file changed. `bun run typecheck` passes.

Relevant Files:
- server/src/jobs/jobs.ts ~4510-4525
- server/src/jobs/featureHandoff.ts:25-35
- server/src/http/featureJobCheckSteps.test.ts, server/src/http/featureChecksPutInMenu.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts (that one condition only)
- server/src/http/featureJobCheckStepsMenu.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Never touch the owner's server on 127.0.0.1:7789; no launchctl. No git stash/reset/checkout --/restore/clean. Do not commit.
- Another worker is editing server/src/index.ts and server/scripts/* at the same time: do not touch those files.
- No shell polling loops; run commands once in the foreground. Never run the whole server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test --timeout 100000 src/http/featureJobCheckStepsMenu.test.ts src/http/featureJobCheckSteps.test.ts src/http/featureChecksPutInMenu.test.ts src/http/jobsCheckMenu.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts)
- Unresolved issues
