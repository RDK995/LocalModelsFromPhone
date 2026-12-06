TASK — M63zf T3: a feature check the scenario review fails for the provable-check rule goes straight to FR131's send-back (server)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new trigger for the existing M63ze untestable send-back from the scenario review, with a job-level marker the existing helpers read; clear stubbed-model test oracle".

Goal:
A feature job's feature checks are put into its proposal by code (FR125). When FR78(A)'s scenario review fails one of those feature checks for the provable-check rule (a reason with `untestable: true` — added by task T2 — whose `scenario` is the name of one of the job's feature checks), the proposal is NOT sent back to the proposer in the normal review loop (the proposer cannot rewrite feature checks there). Instead, before any step definition is written, the job goes straight to FR131's untestable send-back (built in M63ze): the proposer gets the feature checks as rewritable and the review's reasons, the rewrite passes FR78(A) as usual and is shown to the owner with FR131's note; the owner approves or rejects as usual. This counts as the job's one FR131 send-back: if the approved checks later use up their 4 step-definition attempts, the job is stuck as today (no second send-back).

Relevant Requirements:
- .harness/requirements.md lines 1480-1495 (FR130), 1496-1511 (FR131), 1419-1430 (FR125), 822-858 (FR78) — read them. AC129 (lines 2520-2530). AC131 (lines 2540-2547) existing-test rule.

Acceptance Criteria (this task covers M63zf-AC3):
- M63zf-AC3: Server tests show a feature check put in by code (FR125) that the scenario review fails for this rule is not sent to the proposer in the normal review loop but goes straight to FR131's send-back, with feature checks rewritable, before any step definition is written, and that this counts as the job's one send-back (FR130, FR131, AC129).

Background (as built by M63ze, read the code):
- server/src/jobs/jobStore.ts `JobProposal.untestable_sent_back` / `untestable_note` (~line 117).
- server/src/jobs/jobs.ts `openUntestableSendBack(job)` (~line 292): open when a proposal carries `untestable_sent_back` and no later proposal is approved; returns `{ n, reasons }`. It drives: rewritable mode in `proposeScenarios` (~line 3448, first N reply scenarios are the rewritten feature checks, labelled new), the rewritable block and full schema in `proposalRequest` (~3859-3931), `untestable_note` on the offered proposal (~3561), and the replacement of the feature's saved checks on approve (~1302).
- `writeAndProveChecks` (~line 2043): `if (attempt === MAX_STEP_DEFINITION_ATTEMPTS && !rewrite && !job.proposals.some((p) => p.untestable_sent_back))` -> `sendBackUntestable`; otherwise stuck.
- Normal review loop in `proposeScenarios` (~3522-3545): a failed verdict with `round < MAX_REVIEW_REWRITES` sets `rejectedAttempt` with "A reviewer read your proposal and sent it back..." and `rewrite = true; continue`.

Design (decided; follow it):
1. jobStore.ts `Job`: add optional `untestable_review_sent_back?: { at: string; reasons: string[]; feature_checks: ProposedScenario[] }` with an FR130 doc comment: set when the scenario review failed a put-in feature check for the provable-check rule, before any proposal was approved; `reasons` are the review's reasons as "<scenario>: <reason>" lines (all reasons of that verdict); `feature_checks` is a structuredClone of `job.feature_checks` at that moment (the version before).
2. jobs.ts `openUntestableSendBack(job)`: keep its current proposal scan first. Then, if no approved proposal was found after... precisely: if the scan reaches an approved proposal it returns null as today; if the scan finds no `untestable_sent_back` and no approved proposal at all, return `job.untestable_review_sent_back ? { n: 0, reasons: job.untestable_review_sent_back.reasons } : null`. (Once the owner approves a proposal, the review send-back is closed, exactly like FR131's.) Make the `proposalRequest` text for this case not say "Proposal 0 was approved": when `n === 0` (or via a separate flag in the return), say instead "The reviewer found that the feature checks below cannot be proven by a test run inside the project, so they were sent back to be rewritten. The reviewer's reasons:" followed by the "- " lines and "Rewrite the checks so that a test can prove each one." The rewritable feature-checks block is the same as FR131's.
3. A helper `usedUntestableSendBack(job)` = `job.proposals.some((p) => p.untestable_sent_back) || !!job.untestable_review_sent_back`; use it in `writeAndProveChecks`'s condition (~2043) so the review send-back counts as the job's one send-back.
4. In `proposeScenarios`'s failed-verdict branch, BEFORE the normal `round < MAX_REVIEW_REWRITES` handling: if the job is a feature job with `feature_checks`, the send-back is not already open, `usedUntestableSendBack(job)` is false, and some verdict reason has `untestable === true` and a `scenario` equal to the name of one of `job.feature_checks` -> set `job.untestable_review_sent_back` (as in 1), push event `{ kind: "checks_sent_back_untestable", detail: "The feature checks were sent back to be rewritten because the reviewer found a test could not prove them: <reasons joined with '; '>" }`, save the job, set `rejectedAttempt = null`, reset `reviewReasons`/`reviewNote`/`roundRejections`, and start the proposal rounds afresh so the rewrite gets the full MAX_REVIEW_REWRITES review rewrites (e.g. set `round = -1` before `rewrite = true; continue`, or restructure equivalently). Load/merge the job the same way the surrounding code does so the review's saved model calls/events are not lost (the review saves the job; see the `Object.assign(job, fresh)` pattern just below).
   A reason flagged `untestable` that names only the model's own scenarios (not a feature check) goes through the normal review loop unchanged. A non-feature job is unchanged. While the send-back is open (rewritable mode), the normal loop applies (a failing review of the rewrite goes back to the proposer as FR78(A) says).
5. Nothing else changes: no step definitions are written before the owner approves (the job is still in its proposal stage); the owner's approval of the rewrite replaces the feature's saved check through the existing M63ze approve path (it reads `openUntestableSendBack`); the mislabel/locked-check cap (`sendBacksUsed`) is not touched.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/jobStore.ts
- server/src/http/jobsUntestableSendBack.test.ts and server/src/http/featureChecksRewritten.test.ts — the M63ze harnesses to copy feature-job setup from; server/src/http/scenarioReviewProvableRule.test.ts (from T2) for an untestable review stub.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/featureCheckReviewSendBack.test.ts (new)

Constraints:
- Follow existing repository patterns; FR130 comments in the style of the surrounding FR131 comments.
- Red, green, refactor: write the new tests first and see them fail, then implement.
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Existing tests: do NOT edit any existing test file. If one fails, do not change it — stop and report file, test name and assertion under Unresolved Issues (needs the owner's OK).
- Focused tests only. NEVER run the full server suite. Run tests in the foreground, never in the background.
- Do not touch the live Mac server. Tests use in-process servers and stubs only.
- Do not touch reports/ or research_notes/. No git commits, no git stash.

New tests (server/src/http/featureCheckReviewSendBack.test.ts), names prefixed "M63zf-AC3:", stubbed model, through the HTTP job/feature routes as the M63ze tests do:
- a feature job whose feature check "<check name>" the first scenario review fails with `untestable: true`: the next proposal request does NOT contain "A reviewer read your proposal and sent it back"; it contains the review send-back text and the rewritable feature-checks block ("For this rewrite only they may be changed or replaced"); the stub's rewrite (first scenario = rewritten check) is reviewed (a second scenario_review call) and passes; the job waits for approval with `untestable_note` on the offered proposal; no step_definitions call has been made at any point before approval; the job record has `untestable_review_sent_back` with the reasons and the original feature checks, and one `checks_sent_back_untestable` event;
- after the owner approves the rewrite, the feature's saved check for that job is the rewrite (GET /v1/features/{id} or `featureChecksOfJob`, as featureChecksRewritten.test.ts does);
- it counts as the one send-back: after approval, 4 failing step-definition attempts make the job stuck with today's reason (exactly 4 step_definitions calls, no further proposal round);
- control: an `untestable: true` reason naming only the model's own (non-feature-check) scenario goes through the normal review loop ("A reviewer read your proposal and sent it back" in the next request) and sets no `untestable_review_sent_back`;
- control: a non-feature job with an `untestable: true` reason goes through the normal review loop.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureCheckReviewSendBack.test.ts src/http/scenarioReviewProvableRule.test.ts src/http/provableCheckRule.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureChecksRewritten.test.ts src/http/featureChecksPutIn.test.ts src/http/featureJobProvesChecks.test.ts src/http/featureJobOwnChecks.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsRedGate.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsLockedCheckSendBack.test.ts

Return:
- Summary
- Files changed
- Existing tests edited — must be "none"
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues
