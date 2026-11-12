TASK M63zzzzu-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: one new set-aside step in the scenario review path of proposeScenarios, modelled on the adjacent FR172 (5) set-aside; clear test oracle through HTTP tests)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzu-rules.txt first and follow it exactly.

Goal:
FR217 (1) "unanswerable objections set aside". In server/src/jobs/jobs.ts `proposeScenarios` (lines 4816-5205), for a MENU job only (the existing `menu` variable is set), add a block right AFTER the FR172 (5) browser set-aside block (lines 5069-5086) and BEFORE the FR139 block (`if (failed) {` at 5087). It drops ("sets aside") each review reason that no rewrite can answer:
 (a) the reason's `scenario` names a put-in feature check (a name in `featureCheckNames`, i.e. job.feature_checks) and the reason is NOT marked untestable (`r.untestable !== true`). Untestable reasons naming a feature check are left alone and still reach FR130's send-back (checks_sent_back_untestable) exactly as today.
 (b) the reason names one of the job's own scenarios (not a feature check) AND all of:
    - the menu has exactly one Given phrase (count `menu` entries with keyword "Given"; TYPESCRIPT_MENU has one: "the project folder has a package.json", checkMenu.ts:28-31);
    - that scenario's given group in the current `proposal` is exactly one step, and it is that one Given phrase's step;
    - the reason quotes that Given phrase (case-insensitive substring) OR says "Given" (case-insensitive whole word, /\bgiven\b/i);
    - the reason quotes no phrase of that scenario's When or Then steps. "Quotes" = after normalising both the reason and the step text (lowercase, remove the quote characters ' " ` , collapse whitespace), the normalised reason contains the normalised step text. Check both the step's filled-in text (with its values) as it appears in the proposal and the menu/library phrase with each {string} blank removed only if what remains is the whole step text; keep it simple and document the exact rule you used in a short comment and in your return.
 When at least one reason is set aside: reload the job exactly as the browser set-aside does (`const fresh = this.store.load(id); if (!fresh || fresh.state === "thrown_away") return; Object.assign(job, fresh);`), push ONE event `{ kind: "scenario_review_unanswerable_objection_set_aside", detail }` whose detail names each set-aside scenario and its reason (e.g. `The reviewer's objections that no rewrite can answer were set aside (a put-in feature check cannot be rewritten here; the menu's only Given step cannot be removed): "<scenario>": <reason>; ...`), set updated_at, save, then `verdict.reasons = verdict.reasons.filter(r => !setAside.includes(r)); failedReasons = verdict.reasons; failed = failedReasons.length > 0;`. If no reason is left, the existing code already treats the review as passed and offers the proposal with no review_objection — do not add a second path. If reasons remain, only they continue to FR139 / FR130 / the send-back ("Fix every point").
 Non-menu jobs: unchanged (the block runs only when `failed && menu`). Unchanged: FR172 (5), FR139, FR130/FR131, MAX_REVIEW_REWRITES, review and proposal prompts.
If the event kind needs adding to a union type of event kinds anywhere (search for "scenario_review_browser_objection_set_aside" across server/src and shared/), add it next to that one and list the file — but ask yourself first whether it is just a string; only add to a union if typecheck requires it. If that file is outside Files Allowed To Change, return BLOCKED naming it rather than editing it.

Requirements: FR217 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4396-4429 (part (1), (4), (5)); AC216 lines 6197-6204. Milestone section "## M63zzzzu" in .harness/milestones.md (AC1, AC2, AC4 and the Follow-ups).

Acceptance Criteria (write all in ONE new test file server/src/http/scenarioReviewUnanswerableObjection.test.ts; copy helpers/pattern from server/src/http/featureChecksPutInMenu.test.ts (serverFor 82-104, fake Ollama, feature job with put-in checks and the menu on) and server/src/http/scenarioReviewMenuInteraction.test.ts (start 77-84, fail 70-71, setAsides 86)):
- M63zzzzu-AC1: the real verdict from run 2026-11-12T14-26-47-866Z-smr8pj, word for word (taken from .harness/evidence/e2e/2026-11-12T14-26-47-866Z-smr8pj/jobs/9d19c0af-8790-48ef-b58d-3ae7783cff08.json line 715 `reply`):
  {"verdict":"fail","reasons":[{"scenario":"Counting words in a basic string","reason":"The Given step 'the project folder has a package.json' is irrelevant to the behaviour of counting words and does not provide a necessary precondition for the function call."},{"scenario":"Counting words with irregular whitespace","reason":"<same text>"},{"scenario":"Counting words with tabs and multiple spaces","reason":"<same text>"}]}
  (copy the exact reply string from the job record into the test — the evidence folder is not tracked, so the test must hold it inline). Against a scripted TypeScript menu feature job whose proposal holds two put-in feature checks and one own scenario (use those three names; e.g. the first two are the feature checks), each with given only "the project folder has a package.json", and whose When/Then steps are not quoted by the reason: the review passes — exactly one review request to the fake model, exactly one scenario_review_unanswerable_objection_set_aside event naming all three scenarios, the job state waiting_for_you with the proposal offered and no review_objection.
- M63zzzzu-AC2 (bounds, each sent back as today — a second proposal request carrying "Fix every point", or FR130's checks_sent_back_untestable — with NO set-aside event unless stated):
  1. a reason naming a put-in feature check marked untestable still goes to FR130's send-back (checks_sent_back_untestable event);
  2. an own-scenario reason that says "Given" but also quotes a When or Then step of that scenario;
  3. an own-scenario reason that does not mention the Given, e.g. "(3) the steps are in the wrong order";
  4. a reason against an own scenario whose given holds more than one step (find a second Given-group-usable step: a library Given phrase, or if none, state why this case cannot be built on the TS menu and build it another way);
  5. a reason from a menu with more than one Given phrase (e.g. PYTHON_MENU if it has more than one Given — check server/src/jobs/checkMenu.ts:291-446; else explain how you built it);
  6. a verdict mixing a set-aside reason and a kept reason: one set-aside event naming only the set-aside one, and the send-back note holds only the kept reason;
  7. a job with the menu off and the same verdict: unchanged (no set-aside event; sent back as today).
- Your share of M63zzzzu-AC4: no existing test file changed; no expect line changed; prompts unchanged; plan replay keeps every accepted id and red replay gets none wrong outside known-wrong.json (report both score lines BEFORE your change and AFTER); typecheck passes.

Relevant Files:
- server/src/jobs/jobs.ts (proposeScenarios 4816-5205; browser set-aside 5069-5086; FR139 5087-5113; FR130 5114-5141; send-back 5142-5160)
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU 28-288, PYTHON_MENU 291-446) — read only; T3 is editing it concurrently, do not edit it.
- server/src/http/scenarioReviewMenuInteraction.test.ts, server/src/http/featureChecksPutInMenu.test.ts, server/src/http/featureCheckReviewSendBack.test.ts, server/src/http/impossibleChecksRemoved.test.ts (patterns; must still pass unchanged). Known at planning: existing menu review-fail tests use reasons that neither name a feature check nor mention the Given, and the feature-check review tests run with the menu off — if any of them now fails, STOP and return BLOCKED with file:line and the received value.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/scenarioReviewUnanswerableObjection.test.ts (new)

Constraints:
- Follow existing patterns; no new dependencies; do not weaken tests; existing tests' assertions unchanged. Red -> Green: write the new tests first, run them, see them fail, then implement.
- Keep the new logic in a small pure helper (e.g. `unanswerableObjections(reasons, proposal, menu, featureCheckNames)` in jobs.ts) so the rule is readable; the event/reload stays inline beside the browser set-aside.

Tests:
- cd server && bun test src/http/scenarioReviewUnanswerableObjection.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/jobsCheckMenu.test.ts src/http/featureChecksPutInMenu.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/impossibleChecksRemoved.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary; Files changed; Tests run (each command, pass/fail counts); Replay score lines before and after; the exact "quotes" and "says Given" rules you implemented; any edited made-up model answer (none expected); Interpretation choices; Unresolved issues; Terminal status PASS, FAIL, BLOCKED or CONTINUE (handoff path .harness/tasks/M63zzzzu-T2-handoff.md).
