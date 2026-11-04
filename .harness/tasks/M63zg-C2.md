TASK

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "review cycle 1 finding 2: record a carried try's FR67 mislabel send-back on the job, mirroring the existing carried_checks_sent_back, and read it in four places; clear oracle".

Goal:
Fix review finding 2 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zg-cycle1.md (read the "### 2" section). A carried try (a job started with `carried_checks`, which has approved_scenarios but no approved proposal) whose red gate finds mislabelled scenarios (FR67 mislabel send-back) currently loses the send-back: `sendBackMislabelled` in server/src/jobs/jobs.ts marks `checks_sent_back` only on an approved proposal, so the reasons and red-gate output are dropped from the re-proposal and scenario-review requests, settled keeps-working names are lost, and the send-back is not counted against MAX_MISLABEL_SEND_BACKS. Fix it the way M63zg-T1 fixed the FR131 untestable send-back with `Job.carried_checks_sent_back`: when there is no approved proposal, record the mislabel send-back on the job (e.g. `Job.carried_checks_mislabel_sent_back?: <the same shape checks_sent_back has> `), and include it everywhere `proposals[*].checks_sent_back` is read: sendBacksUsed (~line 282), settledKeepsWorking (~line 219), the scenario-review request's sent-back block (~line 3870) and the proposal request's sent-back block (~line 3927). A job with an approved proposal must behave exactly as today.

Relevant Requirements:
FR132 (/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 1512-1522: the carried try "goes on to its step definitions" like an approved try), FR67 (mislabel send-back rules; find with grep -n 'FR67' in requirements.md), AC130 (lines 2531-2539).

Acceptance Criteria:
- A new server test file server/src/http/featureRetryKeepsChecksMislabel.test.ts (reuse patterns/helpers from featureRetryKeepsChecks.test.ts and jobsMislabelSendBack.test.ts by copying what you need - do not edit those files) drives a carried try (through POST /v1/features/{id}/try-again after an earlier try had owner-approved checks) whose red gate reports a mislabel streak that triggers the FR67 mislabel send-back. It asserts (a) the re-proposal request (the proposal model call after the send-back) carries the mislabel reasons / red-gate output as an approved try's would, and (b) the send-back counts toward MAX_MISLABEL_SEND_BACKS (the carried try gets no more mislabel send-backs than the cap allows). The test fails before the production fix (red) and passes after (green).
- Existing mislabel and untestable send-back tests in the Tests command still pass unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (sendBackMislabelled, sendBacksUsed, settledKeepsWorking, the two prompt builders; carried_checks_sent_back handling from T1 as the model to mirror)
- server/src/jobs/jobStore.ts (Job type; carried_checks_sent_back is declared here)
- server/src/http/jobsMislabelSendBack.test.ts, server/src/http/jobsSettledLabels.test.ts (how a mislabel send-back is driven and asserted; read only)
- server/src/http/featureRetryKeepsChecks.test.ts (how a carried try is set up; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/featureRetryKeepsChecksMislabel.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests. Do not edit any existing test file; add the new file only. If an existing test would have to change, stop and report FAIL with the test name and why.
- Build it red, green, refactor: write the failing test first and confirm it fails for the stated reason.
- Never run the full server suite. Run only the Tests command below, in the foreground (never backgrounded).
- Do not touch reports/ or research_notes/, .harness/, or anything outside the repository. Nothing on the live Mac (no server restart, no HTTP calls to a running server).
- Do not commit; the orchestrator commits. Never git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureRetryKeepsChecksMislabel.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsSettledLabels.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureRetryKeepsChecks.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
