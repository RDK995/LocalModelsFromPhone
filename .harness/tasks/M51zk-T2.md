TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a one-condition addition to an existing predicate plus a test written from a stated assertion, following an existing test in the repository.

Goal:
A job paused "waiting for you" on a library-step replacement request (waiting_for "library_step", added by task M51zk-T1) holds the job queue exactly as a job waiting for a package answer (FR70) does: a second approved job stays "queued" while the first waits, and starts after the answer as today.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774): "The job pauses (*waiting for you*, as FR70)". FR70's pause holds the queue.

Acceptance Criteria:
- M51zk-AC1 (supporting): a job paused on a library-step request is waiting for you as FR70's package request is, which includes holding the queue.
- M51zk-AC5: focused server tests and `cd server && bun run typecheck` pass, no test removed or weakened.

Relevant Files:
- server/src/jobs/jobQueue.ts lines 20-22 (`holdsQueue`, and its doc comment at line 20) and the doc comment above `kick()` (~lines 95-99).
- server/src/http/jobsPackages.test.ts lines 177-200: the existing "the queue holds" assertion pattern (a second approved job stays "queued" while the first waits for a package answer).
- server/src/http/jobsLibraryStepRequest.test.ts: the new library-step API tests (scripted model setup already there) — add the new test here.

Files Allowed To Change:
- server/src/jobs/jobQueue.ts
- server/src/http/jobsLibraryStepRequest.test.ts (additions only; do not change existing tests in it)

Change:
1. In `holdsQueue`, add `|| j.waiting_for === "library_step"` to the waiting_for condition. Update the two doc comments to mention a library-step replacement request (FR84) alongside the package request (FR70).
2. Also in jobsLibraryStepRequest.test.ts: the `waitFor` helper has a fail-fast line checking `job.state === "failed"`; "failed" is not a JobState (server/src/jobs/jobStore.ts:19-31), so drop that dead half and keep the `"stuck"` check unchanged.
3. In jobsLibraryStepRequest.test.ts add one test (write it first and see it fail before step 1): while job A is paused waiting_for "library_step", a second approved job B is still "queued" (GET /v1/jobs/B state "queued"); after A's request is answered (allow or refuse), the existing flow continues. Mirror jobsPackages.test.ts:177-200 for how the second job is created and approved.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not weaken tests.
- NEVER run the full `bun test` suite (owner instruction: ~16 min, over the shell cap) and never background a test run. Never git stash. Do not commit.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsLibraryStepRequest.test.ts src/http/jobsPackages.test.ts src/http/jobsQueue.test.ts src/http/jobsQueueMode.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
