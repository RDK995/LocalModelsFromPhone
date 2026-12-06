TASK M63zzzzzp-T3   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION)

Read first: .harness/tasks/_M63zzzzzp-rules.txt (session rules, test groups).

Goal:
FR232 B1 + B2. In the first screen-building job of a feature built with a named UI framework, (B1) a "needs a browser" scenario-review objection against a render-step menu-only scenario is set aside (like FR172 (5) does for open/type/click), and (B2) a send-back rewrite of that job's feature checks that drops every render-step scenario gets the first sent-back render-step check put back. Built red -> green -> refactor with a new test file.

Relevant Requirements:
FR232 (B1, B2) and AC231 in .harness/requirements.md: read lines 4737-4750 (the B1 and B2 clauses, verbatim authority) and the head of the FR232 bullet at 4706. Milestone M63zzzzzp ### Outcome in .harness/milestones.md (grep -n '^## M63zzzzzp').

Exact behaviour:
- interactionDeps.ts: add small pure helpers next to isMenuInteractionScenario (line ~52), e.g. `isRenderStepScenario(sc, menuPhrases)`: every step is a menu step and at least one step is a render step (`I render the component in {string}` or `I render the component {string} in {string}` - match the phrase forms the step library/menu uses; find them with grep -rn 'I render the component' server/src), and `namesUiFramework(text)`: whole-word, case-insensitive match of React, Preact, Vue, Svelte, Solid, Angular.
- jobs.ts, B1: in the proposal scenario review (the FR172 (5) set-aside block at ~5507-5520, which builds asideNames via isMenuInteractionScenario over the job's own scenarios only), for a FEATURE job (job.feature set) whose feature's answered questions (find how the feature's questions/answers are stored and read; grep for answered questions on the feature record) name a framework, and which is the feature's lowest-numbered job whose checks (feature checks / proposal scenarios) hold a render step: an objection marked untestable or citing only rule (7) (citesOnlyRuleSeven) against a menu-only scenario with a render step - own scenario OR put-in feature check - is set aside BEFORE the FR130 send-back (~5575-5585): one event `scenario_review_render_objection_set_aside` naming the scenarios and reasons, the objection dropped, no checks_sent_back_untestable, no removal. Same shape as the existing FR172 (5) set-aside (reuse its event-detail pattern).
- jobs.ts, B2: in that same job (same conditions), when the feature checks are rewritten after a send-back (job.untestable_review_sent_back.feature_checks holds the sent-back checks; see ~5359, ~5403 putInFeatureChecks, ~5580) and the rewritten feature checks hold no render-step scenario while the sent-back ones did: put the first sent-back render-step check back in place of the rewritten check with the same name, else add it if under MAX_SCENARIOS, else replace the last rewritten one; one event `render_check_kept` naming it.
Unchanged: every prompt and schema; FR172 (5) open/type/click behaviour; FR217 (1); single (non-feature) jobs; later feature jobs; features with no framework answer; the menu steps; T1/T2 clash code.

Acceptance Criteria (M63zzzzzp-AC3):
- a feature job 1 whose feature answers name React has an untestable or rule-(7)-only objection to its render-step feature check set aside (one scenario_review_render_objection_set_aside event, no checks_sent_back_untestable);
- a send-back rewrite of that job's feature checks with no render step gets the first sent-back render-step check put back (one render_check_kept event);
- a single job, a later feature job, and a feature with no framework answer take today's path.

Tests (new file server/src/http/scenarioReviewRenderStep.test.ts; model it on server/src/http/scenarioReviewMenuInteraction.test.ts (FR172 (5) set-aside harness), server/src/http/featureCheckReviewSendBack.test.ts and server/src/http/jobsUntestableSendBack.test.ts (feature jobs, send-back and rewrite)):
- B1 set aside: feature with a React answer, job 1, render-step feature check gets a rule (7) objection -> one set-aside event, no send-back event.
- B2 put back: a send-back happens (e.g. objection on a non-render check, or for a reason B1 does not cover) and the rewritten feature checks hold no render step -> render check restored, one render_check_kept event.
- Today's path: single job; later feature job (job 2 when job 1 already has render checks); feature with no framework answer -> objection sent back as today, no new events.
Unit tests for the pure helpers may go in the same file. Show the new tests failing before the change (red evidence).

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/interactionDeps.ts
- tests above (read only, must keep passing; do not change their expect lines)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/interactionDeps.ts
- server/src/http/scenarioReviewRenderStep.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change any existing expect line. All session rules apply. No prompt or schema change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/scenarioReviewRenderStep.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureRetryKeepsChecks.test.ts src/http/jobsPutInImpossibleStep.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new tests failing before the change: the failing test names)
- Interpretations made
- Unresolved issues
