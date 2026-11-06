TASK M63zn-T2 — The removal reaches the phone's fetch on every proposal path (FR139 / M63zn-AC5)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new route-level tests across four proposal paths (first, after owner rejection, FR131 rewrite, re-plan job); needs reading of several existing flows, not mechanical".

Goal:
Prove through the server's HTTP routes, with a stubbed model (stubbed proposer and reviewer), that a job's proposal fetched the way the phone fetches it leaves out a removed (job-written, untestable-flagged) scenario and carries the removal note (`removed_checks_note` on the proposal — confirm the exact field name in server/src/jobs/jobStore.ts, added by task M63zn-T1, commit on this branch), for each of four paths:
1. a job's first proposal;
2. the next proposal after an owner rejection (the removal from an earlier review stays removed, and a fresh untestable flag in the new round is removed by the same rule);
3. the proposal after an FR131 rewrite (feature-check send-back, `untestable_review_sent_back`);
4. a re-plan's job (find how a re-plan creates jobs — e.g. featureReplan*.test.ts — and prove the rule applies to that job's proposal).
Find how the phone fetches a proposal (mobile/src — e.g. the jobs screen's fetch of a job / its proposals; use the same server route and response shape) and fetch through that route in the tests.

Tests only are expected. If a path turns out NOT to apply the rule (a real bug in T1's implementation), you may fix it in server/src/jobs/jobs.ts, red first, and say so explicitly.

Relevant Requirements:
FR139 (/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md, around lines 1596-1625): "Applies to every scenario proposal: a job's first, after an owner rejection, a FR131 rewrite and a re-plan's job." (3) "Every proposal offered after a removal carries a short plain-words note listing each removed scenario and the reviewer's reason."

Acceptance Criteria:
- M63zn-AC5: Through the server's HTTP routes with a stubbed model, a job's proposal fetched as the phone fetches it leaves out a removed scenario and carries the note, for a job's first proposal, after an owner rejection, an FR131 rewrite and a re-plan's job.

Relevant Files:
- server/src/http/impossibleChecksRemoved.test.ts (T1's tests: reuse its stubs/helpers style)
- server/src/http/featureCheckReviewSendBack.test.ts, server/src/http/jobsUntestableSendBack.test.ts (FR131 path)
- server/src/http/featureReplan.test.ts, server/src/http/featureReplanChecks.test.ts (re-plan path)
- server/src/jobs/jobs.ts, server/src/jobs/jobStore.ts
- mobile/src/ui/jobsScreen.ts and the mobile API client (read only, to find the route the phone uses)

Files Allowed To Change:
- server/src/http/impossibleChecksRemovedRoutes.test.ts (new)
- server/src/jobs/jobs.ts (only if a path is a real bug, red first, reported)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No existing test may be edited.
- Run focused tests and the server typecheck only; never the whole suite; foreground only, at most about 8 test files per bun invocation.
- Do not touch the owner's real server at 127.0.0.1:7789.
- Do not use git stash; do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/impossibleChecksRemovedRoutes.test.ts src/http/impossibleChecksRemoved.test.ts

Return:
- Summary
- Files changed
- Tests run (exact command) and counts
- Test result
- For each of the four paths: the test name and what it asserts
- Unresolved issues
