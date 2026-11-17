TASK (M63zzzzzzi T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a fixed scenario check plus a refusal hooked into the scenario-review loop, route-tested)

Goal:
Before a menu job's scenarios are reviewed by the model, a fixed code check refuses any of the job's own menu scenarios that removes the one item it typed and then still expects that item (or the remove button) on the page. The refusal is a failed review with reason "asserts the removed item is still present: <step>", and the scenarios go back for a rewrite on the same path a failed review takes, without asking the review model for that proposal.

Relevant Requirements:
.harness/requirements.md FR246 part (2) and (4) (lines 5178-5224), AC245 (lines 7158-7164). Milestone: .harness/milestones.md section "## M63zzzzzzi" (### Outcome, "Fix (FR246 (2))"). Diagnosis: .harness/evidence/e2e/2026-11-16T22-57-15-970Z-7wci94/diagnosis.md (the approved scenario "Removing an item from the list" is quoted there; job events in the run folder's jobs/ hold the exact proposal).

Context from T1 (already committed, 9f6a7492): server/src/jobs/interactionDeps.ts now has browserPartOf; jobs.ts scenario review (~6140-6220) has the FR172 (5) and FR232 (B1) set-asides rewritten through a helper splitBrowserObjections. Do not change that behaviour.

Design (agreed at planning):
- New pure exported helper removedStillExpected(scenario) in server/src/jobs/interactionDeps.ts, over a menu scenario { given, when, then } of PhraseStep ({ phrase, args } | { new_step }). Walk the when and then steps in order (given steps may be included in the walk for the typing count, but state what you chose):
  - a click step with phrase "I click the button with the text {string}" whose arg, trimmed, case-insensitive, is or starts with one of Delete, Remove, ×, Clear;
  - exactly one distinct arg typed with "I type {string} into {string}" (the first arg) before that click, and no type step after it;
  - a later then step "the page has an element {string} with the text {string}" (text = second arg) or "the page contains the text {string}" (text = the arg) whose text equals the typed text or the click text;
  -> returns the offending step's text (render it as the phrase with its args filled in, e.g. `the page has an element "li" with the text "First Item"`), else null.
  Use the exact phrase strings from server/check-menu/ (do not change them).
- In server/src/jobs/jobs.ts scenario review loop, for a menu job (menu is set) and only the job's own proposal.scenarios (not put-in feature checks), right before `this.reviewScenarios(...)` is called: if any scenario hits, record an event (kind "scenario_removed_item_still_expected", detail naming the scenario and the step), do not call the review model for this proposal, and treat it as a failed review whose reasons are [{ scenario, reason: "asserts the removed item is still present: <step>" }] for each hit, going back for a rewrite on the same path a failed review takes. It counts as a review (the reviews counter increments as for a model review), so the existing review limit still applies. Read how a failed verdict feeds the rewrite request before deciding where to hook in; reuse that path rather than duplicating it.
- No prompt, reply schema or menu phrase change.

Acceptance Criteria (M63zzzzzzi-AC2):
- New unit test server/src/jobs/removedStillExpected.test.ts:
  - this run's "Removing an item from the list" scenario (type "First Item" into input, click "Add", click "Delete", then the page has a "button" with the text "Delete", an "li" and a "div" with the text "First Item") -> hit, naming a step;
  - two typed items, delete one, expect the other -> null;
  - type one, add, delete, then "the page contains the text \"No items yet\"" -> null;
  - the known-good list screen remove scenario from .harness/e2e/known-good/e2e-list-screen/07-scenario-proposal.json (load the file in the test, or copy its scenario verbatim and cite the file) -> null.
- New route test server/src/http/scenarioReviewRemovedItem.test.ts in the style of server/src/http/scenarioReviewMenuInteraction.test.ts (copy its helpers; do not edit it): a menu job whose first proposal holds this run's scenario is sent back with the reason "asserts the removed item is still present: ..." with no review model call for that proposal (count review requests: the first review request happens only for the second, fixed proposal), the event is recorded, the second proposal (fixed) is reviewed and passes.
- Red first: save the failing output to .harness/evidence/M63zzzzzzi-T2-red.log.
- Every existing test in the Tests line passes with no expect line changed.

Relevant Files:
- server/src/jobs/interactionDeps.ts, server/src/jobs/jobs.ts (scenario review loop ~6100-6260)
- server/check-menu/ (phrase strings; read only)
- .harness/e2e/known-good/e2e-list-screen/07-scenario-proposal.json (read only)

Files Allowed To Change:
- server/src/jobs/interactionDeps.ts
- server/src/jobs/jobs.ts
- server/src/jobs/removedStillExpected.test.ts (new)
- server/src/http/scenarioReviewRemovedItem.test.ts (new)
- .harness/evidence/M63zzzzzzi-T2-red.log (new), .harness/evidence/M63zzzzzzi-T2-worker.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzi-rules.txt and follow every line.
- Do not touch prompts, reply schemas, server/check-menu/, or anything under .harness/e2e/known-good/.

Tests:
cd server && bun test src/jobs/removedStillExpected.test.ts src/http/scenarioReviewRemovedItem.test.ts src/http/scenarioReviewBrowserPart.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewRenderStep.test.ts src/http/scenarioReviewFeatureCheckInteraction.test.ts src/jobs/checkMenuProposal.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
