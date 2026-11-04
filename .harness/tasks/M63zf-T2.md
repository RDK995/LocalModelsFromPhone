TASK — M63zf T2: FR78(A)'s scenario review carries the provable-check rule and sends breaking scenarios back (server)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "review prompt rule plus an optional machine-readable flag on the scenario review schema and verdict type, consumed by task T3".

Goal:
FR78(A)'s scenario review request is given the provable-check rule as a failing condition. A review that fails a scenario for needing a running server, a browser, the network or a person sends the proposal back to the proposer, as FR78(A) already does, with a reason naming the scenario and the step. Each reason in the scenario review's reply may carry `"untestable": true` when it is a failure of this rule; the flag is parsed and kept on the verdict's reasons so task T3 can route on it. Feature checks still get no model review, and FR112's code refusals are unchanged.

Relevant Requirements:
- .harness/requirements.md lines 1480-1495 (FR130) and 822-858 (FR78) — read them. AC129 (lines 2520-2530). AC131 (lines 2540-2547) existing-test rule.

Acceptance Criteria (this task covers M63zf-AC2):
- M63zf-AC2: Server tests show FR78(A)'s scenario review request carries the rule, and a review that fails a scenario for needing a running server, a browser, the network or a person sends the proposal back to the proposer with a reason naming the scenario and the step; feature checks get no model review and FR112's code refusals are unchanged (FR130, AC129).

Design (decided; follow it):
1. server/src/jobs/jobs.ts `scenarioReviewRequest` (~line 3809): add failing condition "(7) a scenario cannot be proven by a test run on its own inside the project: " followed by the rule from `PROVABLE_CHECK_RULE` (exported by server/src/jobs/provableCheckRule.ts, added in task T1 — import it; do not duplicate the text), placed after condition (6). Then add: "For a fail under (7), name the scenario, say in the reason which step needs it, and set \"untestable\": true on that reason." Update the reply-shape sentence so it shows the optional `"untestable": true`. Leave every other word unchanged.
2. The scenario review schema only (`SCENARIO_REVIEW_SCHEMA`; the step-definition review schema is unchanged): each reason item gets an optional `untestable: { type: "boolean" }` property (not required; additionalProperties stays false). Change `reviewSchema` minimally to allow this for the "scenario" key only.
3. The verdict check that parses the scenario review reply (find it from `reviewScenarios` ~line 3600: `checked.value`) keeps `untestable: true` on a reason when present (absent or false -> omitted). The `reviewScenarios` return type becomes `reasons: Array<{ scenario: string; reason: string; untestable?: true }>`; the existing sent-back flow (`reviewReasons`, `reviewNote`, the "A reviewer read your proposal and sent it back" message) is otherwise unchanged and still lists every reason as "- <scenario>: <reason>". Do not add any routing on the flag — that is task T3.
4. Feature checks: do not add any review to the feature checks call, fix-up or re-plan checks (featurePlan.ts) and do not change FR112's refusals (validateFeatureChecks).

Relevant Files:
- server/src/jobs/jobs.ts (reviewSchema ~482-499; proposeScenarios review branch ~3522-3545; reviewScenarios ~3600-3660; scenarioReviewRequest ~3809-3850)
- server/src/jobs/provableCheckRule.ts (from T1)
- server/src/jobs/reviewExamples.ts (SCENARIO_REVIEW_EXAMPLES — do not change)
- server/src/http/jobsScenarioReview.test.ts — the closest existing harness to copy from.
- server/src/http/featureChecksFreshWriter.test.ts, server/src/jobs/featureChecksCall.test.ts — feature checks call harness.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- the module holding the scenario review verdict check, if it is not in jobs.ts (name it in your return)
- server/src/http/scenarioReviewProvableRule.test.ts (new)

Constraints:
- Follow existing repository patterns; FR130 comments in the style of the surrounding FR78 comments.
- Red, green, refactor: write the new tests first and see them fail, then implement.
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Existing tests: do NOT edit any existing test file. If an existing test fails because it pins the old review prompt or schema exactly, do not change it — stop and report file, test name and assertion under Unresolved Issues (needs the owner's OK).
- Focused tests only. NEVER run the full server suite. Run tests in the foreground, never in the background.
- Do not touch the live Mac server. Tests use in-process servers and stubs only.
- Do not touch reports/ or research_notes/. No git commits, no git stash.

New tests (server/src/http/scenarioReviewProvableRule.test.ts), names prefixed "M63zf-AC2:", stubbed model, through the HTTP job routes:
- the scenario review request (step "scenario_review" in the stub) system message contains PROVABLE_CHECK_RULE and the "(7)" condition; its `format` schema allows `untestable` on a reason and the step-definition review schema does not;
- a single (non-feature) job: the stub review fails with `{"verdict":"fail","reasons":[{"scenario":"<name>","reason":"the step \"the development server is started\" needs a server left running","untestable":true}]}` -> the next proposal request to the proposer contains "A reviewer read your proposal and sent it back" and the line "- <name>: ...the development server is started..." (scenario and step named); the review passes on the rewrite and the job waits for approval with no owner rejection counted; the verdict reason kept on the job's review record/event (whatever the existing record is) carries the scenario name;
- the parsed verdict keeps `untestable: true` (assert through whatever the job record keeps, or unit-test the verdict check directly if it is exported);
- feature checks get no model review: a feature planning run (plan call, checks call) through the feature routes with a stubbed model makes no "scenario_review" call;
- FR112's code refusals unchanged: the existing tests in the Tests list that pin validateFeatureChecks still pass unedited.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/scenarioReviewProvableRule.test.ts src/http/provableCheckRule.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewReask.test.ts src/http/jobsReviewModel.test.ts src/http/jobsReviewReplay03.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsStepDefinitionReview.test.ts src/jobs/featureChecksCall.test.ts src/http/featurePlanChecks.test.ts src/http/featureChecksFreshWriter.test.ts

Return:
- Summary
- Files changed
- Existing tests edited — must be "none"
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues
