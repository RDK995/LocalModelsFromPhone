TASK (M63zzzzzzi T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: sentence-level split of a reviewer reason plus two scenario-review set-aside paths, route-tested)

Goal:
In the scenario review, a reviewer objection on a qualifying menu scenario is set aside only in its browser sentences. Any other sentence stays as a live objection, so the review stays failed and the scenarios go back for a rewrite. A reason that is only browser sentences is still set aside whole, exactly as today.

Relevant Requirements:
.harness/requirements.md FR246 part (1) and (4) (lines 5178-5224), AC245 (lines 7158-7164). Milestone: .harness/milestones.md section "## M63zzzzzzi" (### Outcome, "Fix (FR246 (1))"). Diagnosis: .harness/evidence/e2e/2026-11-16T22-57-15-970Z-7wci94/diagnosis.md.

This run's exact reviewer reason (the regression case; use it verbatim in tests):
the reason text from scenario review 1 of job 56651339 — read the full verbatim reason from the run folder .harness/evidence/e2e/2026-11-16T22-57-15-970Z-7wci94/ (diagnosis.md quotes it; the job events under jobs/ hold the full text). It ends: "... requires a browser or a rendered environment, violating rule (7). Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists." If you cannot find the full first sentence verbatim, use the diagnosis's quote and say so in your return.

Design (agreed at planning):
- New pure exported helper in server/src/jobs/interactionDeps.ts: browserPartOf(reason: string): { aside: string[]; rest: string }.
  - Split the reason into sentences on ".", "!" or "?" followed by whitespace or end of text. Rule numbers like "(7)" stay inside their sentence (a "." inside "(7)." ends the sentence after it, as normal).
  - A sentence is a browser sentence when (a) it cites rule (7) and no other numbered rule "(n)", or (b) it names any of a fixed word list, case-insensitive: browser, rendered environment, rendering environment, real page, running app.
  - aside = the browser sentences (trimmed, original text); rest = the other sentences joined with a single space, trimmed ("" when none).
  - Expected: this run's reason -> aside = [first sentence], rest = "Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists."; "(7) the page needs a real browser to be proven" -> rest ""; "needs a browser" -> rest ""; "(3) the steps are in the wrong order" -> aside [], rest = the whole reason; "(7) ... and (3) is also broken"-style (cites (7) and (3), no browser word) -> not a browser sentence.
  - citesOnlyRuleSeven stays exported and unchanged.
- server/src/jobs/jobs.ts, scenario review (~line 6163, FR172 (5); and ~line 6183, FR232 (B1) render set-aside). Today each path filters reasons with `asideNames.has(r.scenario) && (r.untestable === true || citesOnlyRuleSeven(r.reason))` and drops them whole. New: a reason whose scenario qualifies (same name sets as today; the FR232 (B1) path keeps its isFirstRenderJob condition) and that is untestable OR has at least one browser sentence (browserPartOf(...).aside.length > 0 — this covers today's citesOnlyRuleSeven case):
  - rest empty -> set aside whole (today's path, unchanged).
  - rest non-empty -> the reason is replaced in verdict.reasons by { scenario, reason: rest } with the untestable flag dropped (so FR139 does not remove the scenario); it stays, so failedReasons is non-empty, the review stays failed and the scenarios go back for a rewrite on the existing failed-review path.
  - An untestable reason with no browser sentence at all: rest = whole reason, so it becomes a live objection (this is what the agreed design says; if an existing test's expect line breaks because of this, STOP and return BLOCKED naming file:line).
  - The set-aside event (scenario_review_browser_objection_set_aside / scenario_review_render_objection_set_aside) is recorded whenever any part of any reason was set aside. When a reason is set aside whole its piece of the detail text is exactly today's (`"<scenario>": <reason>`), so existing tests reading the detail are unaffected; when only part was set aside, its piece names only the aside sentences (e.g. `"<scenario>": <aside sentences joined by space>`). Keep the detail's existing leading sentence unchanged.
- Read the code around both set-asides and how verdict.reasons / failedReasons / failed feed the rewrite path before editing. Keep the change minimal.

Acceptance Criteria (M63zzzzzzi-AC1):
- New unit test server/src/jobs/browserPartOf.test.ts covering the five expected cases above.
- New route test server/src/http/scenarioReviewBrowserPart.test.ts, in the style of server/src/http/scenarioReviewMenuInteraction.test.ts and server/src/http/scenarioReviewRenderStep.test.ts (reuse their fakes/helpers pattern; copy helpers rather than changing those files):
  (a) menu job, menu interaction scenario, review reply with this run's exact reason (untestable flag as the real reply had it, or both true and false if unsure): scenario_review_browser_objection_set_aside event recorded naming the browser part; the review is failed with exactly one reason whose text is "Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists."; scenarios are proposed again and the next proposal is reviewed again (count proposal and review model calls).
  (b) the same for the FR232 (B1) render path (first render job, render-step scenario): scenario_review_render_objection_set_aside recorded, review failed with only the contradiction sentence, proposed and reviewed again.
  (c) a browser-only reason ("(7) the page needs a real browser to be proven") is still set aside whole and the review passes (may already be covered by existing tests; one case here is enough).
- Red first: show the new tests failing before the jobs.ts change (save the failing output to .harness/evidence/M63zzzzzzi-T1-red.log).
- Every existing test in the Tests line passes with no expect line changed.

Relevant Files:
- server/src/jobs/interactionDeps.ts (citesOnlyRuleSeven line 43)
- server/src/jobs/jobs.ts (~6140-6205 scenario review set-asides; import line 21)
- server/src/http/scenarioReviewMenuInteraction.test.ts, server/src/http/scenarioReviewRenderStep.test.ts, server/src/http/scenarioReviewFeatureCheckInteraction.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/interactionDeps.ts
- server/src/jobs/jobs.ts
- server/src/jobs/browserPartOf.test.ts (new)
- server/src/http/scenarioReviewBrowserPart.test.ts (new)
- .harness/evidence/M63zzzzzzi-T1-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzi-rules.txt and follow every line.
- Do not touch the scenario-review prompt, its reply schema, server/check-menu/ phrases, or any known-good reply under .harness/e2e/known-good/.

Tests:
cd server && bun test src/jobs/browserPartOf.test.ts src/http/scenarioReviewBrowserPart.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewRenderStep.test.ts src/http/scenarioReviewFeatureCheckInteraction.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
