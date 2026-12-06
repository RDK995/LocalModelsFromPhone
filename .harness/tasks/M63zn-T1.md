TASK M63zn-T1 — Impossible job-written checks are removed at once (FR139 core rule)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary change to the scenario-review branch of proposeScenarios with a clear test oracle; not mechanical".

Goal:
In the server's scenario-proposal loop, whenever the scenario review (FR78(A)) fails a proposal and a reason marked `untestable: true` names one of the job's OWN scenarios (a scenario in the proposal that is NOT a feature check put in by code, i.e. its name is not in `job.feature_checks`), code removes that scenario from the proposal at once, in that review and every later review of the job. Build it red, green, refactor, and add new tests proving it through the server's HTTP routes with a stubbed proposer and reviewer.

Relevant Requirements:
FR139 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (around lines 1596-1625; read it in full). Amends FR66, FR78(A), FR130. FR131 (feature-check send-back) and FR125 (feature checks put in by code) are context.

FR139 rules, verbatim summary to implement exactly:
(1) If the review gave other reasons too, the proposal goes back to the proposer as FR78(A) already does, with THOSE OTHER reasons only, plus the list of removed scenarios and a line saying they must not be written again. The 3 review rewrites (MAX_REVIEW_REWRITES) are unchanged. A rewrite that brings a removed scenario back (same name) has it removed again by code (before/at its review; it must never be offered).
(2) If every reason named a removed scenario, the rest of the proposal is treated as passing that review: it is offered to the owner at once, with no further rewrites and WITHOUT `review_objection`.
(3) Every proposal offered after a removal carries a short plain-words note listing each removed scenario and the reviewer's reason. Owner approves/rejects as usual; a rejection's next proposal is reviewed as usual with the same rule (removals stay removed).
(4) Feature checks put in by code are never removed this way: the existing FR130 branch (send to FR131's send-back) stays; if that send-back is already used they stay and are offered with the objection as today.
(5) If removal would leave the proposal with no scenarios, the job goes *stuck* with a plain reason saying every check it proposed was judged impossible to test, naming them. Use the existing way the jobs module makes a job stuck with a reason (find it in jobs.ts; follow it).
The job record keeps each removal: scenario name, reviewer's reason, review number.

Acceptance Criteria (this task):
- M63zn-AC1: tests with a stubbed proposer and reviewer show a review marking a job-written scenario untestable plus another reason removes that scenario and sends the rest back with the other reason only and the do-not-write-again line, and a rewrite bringing it back (same name) has it removed again.
- M63zn-AC2: a review whose only reasons name removed scenarios offers the proposal at once with no objection; the offered proposal's checks leave out the removed scenario and keep the others and any feature checks; the plain-words note lists each removed scenario and reason.
- M63zn-AC3: a feature check flagged untestable is not removed: it goes to FR131's send-back, or is offered with the objection when that send-back is used. (Existing tests featureCheckReviewSendBack.test.ts l.174, l.202, l.238 and featureRetryKeepsChecks cover this — they must still pass unchanged; add one new test of a review flagging BOTH a feature check and a job-written scenario untestable, showing the job-written one is removed and the feature check is not.)
- M63zn-AC4: removal of every scenario makes the job stuck with the plain reason naming them, and the job record keeps each removal (scenario, reason, review number).

Design decisions already taken (follow them):
- The plain-words note is carried in a NEW optional field on JobProposal in server/src/jobs/jobStore.ts, e.g. `removed_checks_note?: { note: string; removed: Array<{ scenario: string; reason: string }> }`, set on every proposal pushed after any removal for this job. Do NOT reuse `untestable_note` or `review_objection`. No phone (mobile/) change — a phone display is a follow-up.
- The job record gets a new optional field on the job, e.g. `removed_checks?: Array<{ scenario: string; reason: string; review: number }>`, where `review` is the review number (`reviews` counter in proposeScenarios) at which it was removed. Re-removal of a re-introduced scenario appends a new entry with its review number.
- Persisted removals are per job (they survive an owner rejection and the next proposal round; "every later review").
- Removal is by scenario name against the parsed proposal (find how proposal scenarios are represented — `proposal` in proposeScenarios — and how feature checks appear in it). After removal, the offered proposal's `feature`, `plain_text` etc. must be rendered from the reduced proposal so the removed scenario appears nowhere in what is offered.
- An event should be pushed on the job for each removal (follow the existing `job.events.push({ at, kind, detail })` style, e.g. kind "checks_removed_untestable").

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (proposeScenarios; review branch at about lines 3563-3610; MAX_REVIEW_REWRITES; reviewScenarios; openUntestableSendBack/usedUntestableSendBack; stuck handling elsewhere in the file)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobStore.ts (JobProposal l.~103-119, job record type)
- Existing tests to model new ones on: /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/scenarioReviewProvableRule.test.ts, /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/featureCheckReviewSendBack.test.ts, /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsScenarioReview.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/impossibleChecksRemoved.test.ts (new file for this task's new tests)
- server/src/http/scenarioReviewProvableRule.test.ts — ONLY the two tests at (baseline) l.109 "M63zf-AC2: a review that fails a scenario for needing a running server sends the proposal back naming the scenario and the step; no owner rejection is counted" and l.128 "M63zf-AC2: the verdict keeps untestable true on the reason when the review fails on the last round"
- server/src/http/featureCheckReviewSendBack.test.ts — ONLY the two tests at (baseline) l.223 "M63zf-AC3 control: an untestable reason naming only the model's own scenario goes through the normal review loop" and l.246 "M63zf-AC3 control: a non-feature job with an untestable reason goes through the normal review loop"

Owner's OK for the four existing tests (verbatim answer 2026-11-06: "Update all four (Recommended)"): in those four tests ONLY the assertions about the replaced behaviour may change, to expect FR139's behaviour (removal; stuck with the plain reason; or offered at once with the removal note). Their setup (stubs, fixtures, requests, test names may stay) stays the same. Expected new behaviour per test, from the planning read: (a) l.109 single-scenario proposal is emptied by removal -> job stuck; (b) l.128 removed at review 1 -> job stuck (no 4 failing reviews); (c) l.223 own scenario removed, the rest (feature check) offered at once with the note, no send-back; (d) l.246 removal empties the proposal -> stuck. Confirm each against the actual test setup; if a test's setup makes its expected outcome differ from this list, follow FR139 and say so in Unresolved issues. NO other existing test may be edited at all; if another existing test fails because of the change, STOP and return BLOCKED naming it and why — do not edit it.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> green -> refactor: write the new failing tests first, see them fail, then implement.
- Run focused tests and the server typecheck only. Never run the whole server suite. Run tests in the foreground, never in the background, at most about 8 test files per bun invocation.
- Do not touch the owner's real server at 127.0.0.1:7789 (no requests to it, no restarts). Tests use their own in-process server/stubs.
- Do not use git stash; do not commit (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/impossibleChecksRemoved.test.ts src/http/scenarioReviewProvableRule.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureRetryKeepsChecks.test.ts

(If featureRetryKeepsChecks lives elsewhere, use its real path and say so.)

Return:
- Summary
- Files changed
- Tests run (exact command) and counts
- Test result
- For each of the four owner-OK'd tests: the old assertion and the new one
- Unresolved issues
