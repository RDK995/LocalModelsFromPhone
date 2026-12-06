TASK  M63zzzb-T3   Tier: Mid (sonnet)  routing: reason_code ORDINARY_IMPLEMENTATION, detail "one filtering step in the job scenario review decision in jobs.ts, with a scripted-model http test oracle"

Goal:
In the job scenario review (server/src/jobs/jobs.ts, the block after `const verdict = await this.reviewScenarios(...)`, currently ~line 4154-4185), set aside "needs a browser" fail reasons against the job's own scenarios that are made only of menu steps and hold at least one menu interaction step, before FR139's removal and the pass/fail decision, recording one event; if no reason is left, the review passes.

Relevant Requirements:
FR172 (5) and AC171 (e). Read them yourself: /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2667-2670 (FR172 (5)) and 4037-4048 (AC171). Exact FR172 (5) text:
"In the job scenario review (FR78 (A)), a fail reason that is marked untestable, or whose text cites rule (7) and no other numbered rule, and names one of the job's own scenarios that holds at least one menu interaction step (open the page or component, type, click) and only menu steps, is set aside before FR139's removal and the pass/fail decision, with one event naming it; if no reason is left, the review passes."

Acceptance Criteria:
- A reason qualifies for set-aside when BOTH: (i) it is marked `untestable: true`, OR its reason text cites rule (7) and no other numbered rule (decide a clear, tested matcher, e.g. numbered-rule references like "(7)", "rule 7", "rule (7)"; a reason citing "(7)" and also "(3)" does NOT qualify); AND (ii) its `scenario` names one of the job's OWN scenarios in the current proposal (not a feature check put in by code — see `featureCheckNames` / `ownNames` in the same block) whose every step is a menu step and at least one step is a menu interaction step (opens the page or component, types, clicks). Reuse existing helpers: server/src/jobs/interactionDeps.ts (`usesInteractionSteps` and whatever it uses to recognise interaction steps) and the menu matching in server/src/jobs/checkMenu.ts (the menu for the job's language; read how the proposal's scenarios/steps are represented and how menu vs library steps are distinguished). Export a small pure helper if it keeps jobs.ts readable (e.g. in jobs.ts or interactionDeps.ts).
- Qualifying reasons are removed from the verdict's reasons BEFORE the FR139 removal loop (so an untestable-marked qualifying reason does not remove the scenario) and before `failed` is decided. If none remain, the review is treated as passed.
- Exactly one job event is pushed when one or more reasons are set aside (follow existing `job.events.push({ at, kind, detail })` patterns; kind e.g. "scenario_review_browser_objection_set_aside"), whose detail names each set-aside scenario (and its reason). No event when nothing is set aside.
- Non-qualifying reasons behave exactly as today (a reason citing another rule still fails; FR139 removal of untestable reasons against scenarios that include library steps or no interaction step still happens; FR130 feature-check send-back unchanged).
- New test file server/src/http/scenarioReviewMenuInteraction.test.ts, driving a job through the real routes with a scripted model (copy the pattern from server/src/http/scenarioReviewProvableRule.test.ts or server/src/http/jobsUntestableSendBack.test.ts), covering: (1) the only fail reason cites rule (7) against a menu-only interaction scenario (e.g. When I open the page "src/index.html" / When I type ... / When I click ... / Then the element "#result" has the text "Ada") → the review passes, the proposal is offered with that scenario kept, exactly one set-aside event; (2) the same with `untestable: true` → scenario kept (not removed by FR139), one event; (3) a reason citing another rule (e.g. "(3)") against the same scenario still fails the review (no set-aside event); (4) a rule (7) reason against a scenario that contains a non-menu (library) step or has no interaction step is not set aside (today's behaviour). Use whatever menu step texts exist in TYPESCRIPT_MENU (server/src/jobs/checkMenu.ts) for type/click; do not invent phrases.
- Red, green, refactor: write the tests first and see them fail.

Relevant Files:
- server/src/jobs/jobs.ts (review block ~4146-4230; `reviewScenarios` ~4300; scenario review prompt rule (7) ~4544 for wording only — do NOT change prompt text)
- server/src/jobs/interactionDeps.ts (interaction step detection; read, may add an export if needed)
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU, menu matching; read only)
- server/src/http/scenarioReviewProvableRule.test.ts, server/src/http/jobsUntestableSendBack.test.ts, server/src/http/jobsInteractionDeps.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts (only the scenario review decision block and a helper it calls)
- server/src/jobs/interactionDeps.ts (only to add/export a helper; existing behaviour unchanged)
- server/src/http/scenarioReviewMenuInteraction.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not change any prompt or rule text, menu entries, or blanks.
- Do not weaken tests; no existing test file's expect lines may change. If an existing assertion contradicts this change, stop and report BLOCKED naming file:line and old/new expectation.
- Never git stash/reset/checkout/restore/clean; do not commit. Other people's uncommitted files (.harness/evidence/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) are not yours — do not touch them.
- Never touch 127.0.0.1:7789 except GET; do not start the e2e driver; do not restart any service.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewProvableRule.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsScenarioReview.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/jobsInteractionDeps.test.ts src/jobs/checkMenuInteraction.test.ts && bun run typecheck
(run once in the foreground)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
