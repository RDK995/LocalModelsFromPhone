TASK M63zh-T1b — tests for every branch of the "why it stopped" words, and for an approved entry having none

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — tests written from assertions this packet states, over code already written (M63zh-T1); one-word export change.

Goal:
Task M63zh-T1 (already in the working tree, uncommitted — leave it as it is) added `stoppedWords(job, outcome)` in server/src/jobs/featureJobs.ts and sets `stopped_reason` on a feature job entry when the job ends. Its verifier found some of its rules had no test. Add those tests.

Relevant Requirements:
FR133 (.harness/requirements.md, search "[FR133]").

Acceptance Criteria:
1. Add `export` to `function stoppedWords` in server/src/jobs/featureJobs.ts (no other change to that file).
2. New file server/src/jobs/featureStoppedWords.test.ts (bun:test), test names prefixed `M63zh-AC2:`, asserting exactly:
   - outcome "stuck", job.stuck.reason "the build failed" -> "Stuck: the build failed."
   - outcome "stuck", job.stuck.reason "the build failed." -> "Stuck: the build failed." (no double full stop)
   - outcome "stuck", job.stuck undefined (or null) -> "Stuck: it could not finish."
   - outcome "not_agreed" -> "Not agreed: 3 proposals were rejected."
   - outcome "thrown_away" -> "Thrown away."
   Build the `job` argument as a minimal object cast to the `Job` type (`as unknown as Job`, Job from server/src/jobs/jobStore.ts or wherever featureJobs.ts imports it).
3. In the same new file (or appended to server/src/http/featureTriesStoppedReason.test.ts, which is new in this milestone and may be edited), one test named `M63zh-AC2: an approved feature job entry has no stopped_reason` that drives a feature job to approval through the real HTTP routes, copying the setup of an existing approval test (server/src/http/featureJobsApprove.test.ts), and asserts the approved entry in `GET /v1/features/{id}` has `outcome: "approved"` and `stopped_reason` undefined. If driving approval over HTTP is not possible with the existing helpers, instead call `moveOnFromApprovedJob` (featureJobs.ts) the way featureJobsApprove.test.ts or another existing test does, and report which you did.

Relevant Files:
- server/src/jobs/featureJobs.ts (stoppedWords ~line 249; moveOnFromApprovedJob sets outcome "approved" ~line 178)
- server/src/http/featureJobsApprove.test.ts (setup pattern; do not edit)
- server/src/http/featureTriesStoppedReason.test.ts (new in this milestone)

Files Allowed To Change:
- server/src/jobs/featureJobs.ts (the `export` keyword only)
- server/src/jobs/featureStoppedWords.test.ts (new)
- server/src/http/featureTriesStoppedReason.test.ts
- server/src/http/featureApprovedNoStoppedReason.test.ts (new, optional)

Constraints:
- Follow existing repository patterns.
- Do not change behaviour. Do not edit any other existing test file.
- Do not introduce dependencies.
- Do not weaken tests.
- Never touch the live Mac or a running server. Do not use git stash. Do not commit.
- Run only the focused tests below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/featureStoppedWords.test.ts src/http/featureTriesStoppedReason.test.ts $(ls src/http/featureApprovedNoStoppedReason.test.ts 2>/dev/null) && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 1 (Cheap, with one continuation): AC1 (export) and AC2 (5 stoppedWords unit tests in server/src/jobs/featureStoppedWords.test.ts) done and passing — keep them. AC3 not done: the approved-entry test was appended to server/src/http/featureTriesStoppedReason.test.ts using that file's server (featureRewrite: true) and `featureWithJob(2, 52)`; job 1 went stuck with "The model gave no usable scenario proposal in 3 attempts" ("The answer must start with the 1 rewritten feature check, in the same order"). Tried: a 1-job feature; the no-rewrite flow from featureJobsApprove.test.ts inside this file's rewrite-on server; a proposal-first reply script. The moveOnFromApprovedJob fallback does not set outcome "approved" (onFeatureJobApproved / markApproved ~line 168 does), so that fallback cannot work.

Orchestrator decision for this attempt (allowed): put the approved-entry test in its own `describe` with its OWN server setup copied from server/src/http/featureJobsApprove.test.ts (the config and helpers it uses to drive a feature job to sign-off and approve it, e.g. featureWithJobReady), so the rewrite step is not in play. It may live in server/src/http/featureTriesStoppedReason.test.ts (a separate describe, own beforeAll/afterAll) or in a new file server/src/http/featureApprovedNoStoppedReason.test.ts. Remove the failing AC3 test from the rewrite-on describe. Do not edit featureJobsApprove.test.ts; copy what you need.
