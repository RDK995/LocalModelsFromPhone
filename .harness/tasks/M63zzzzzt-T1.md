TASK M63zzzzzt-T1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION - one-line production change but a new HTTP-level replay test driving the scenario-review path with a faked reviewer)

Read first: .harness/tasks/_M63zzzzzt-rules.txt (session rules, test groups).

Goal:
FR236 (1)+(3): in the FR172 (5) set-aside block of server/src/jobs/jobs.ts (~5622-5638), a "needs a browser" objection (untestable === true, or citesOnlyRuleSeven) against a PUT-IN FEATURE CHECK for which isMenuInteractionScenario(check, menuPhrases) is true is set aside exactly like one against the job's own scenarios: same event kind `scenario_review_browser_objection_set_aside`, same detail form, before FR130's untestable send-back. Built red -> green -> refactor.

Relevant Requirements:
FR236 (1) and (3), AC235 in .harness/requirements.md (grep -n 'FR236' / 'AC235'; read the full bullets). Milestone M63zzzzzt ### Outcome and AC1 in .harness/milestones.md (grep -n '^## M63zzzzzt').

Exact behaviour:
1. jobs.ts line ~5625 today: `const asideNames = new Set(proposal.scenarios.filter((s) => !featureCheckNames.has(s.name) && isMenuInteractionScenario(s, menuPhrases)).map((s) => s.name));`. Make put-in feature checks eligible too (they are in proposal.scenarios at review time; confirm this by reading how feature_checks are put into the proposal). Update the FR172 (5) comment to say FR236 (1) extends it to put-in feature checks. Do NOT add isRenderStepScenario here: render-step feature checks stay on FR232 (B1)'s rule. Feature checks with no open/type/click step (file checks, render-only checks) keep today's path. Nothing else in the block changes; event detail text unchanged.
2. New test server/src/http/scenarioReviewFeatureCheckInteraction.test.ts. Model it on server/src/http/scenarioReviewMenuInteraction.test.ts and server/src/http/scenarioReviewUnanswerableObjection.test.ts (read-only; copy their harness: fake models, job with feature + feature_checks, etc.). Cases:
   (a) Replay of run 2026-11-15T10-36-12-123Z-j390un job 3 ("Add submit button and success message"): a put-in feature check named "job 3: check submit button success message" with steps Given `the project folder has a package.json` (or whatever the TypeScript menu's Given phrase is), When `I open the component in {string}` "src/App.tsx", When `I click the button with the text {string}` "Submit", Then `the page contains the text {string}` "success message" (use the real TypeScript menu phrases from server/src/jobs/checkMenu.ts; if a phrase differs slightly, use the menu's real phrase and say so). The scenario reviewer replies failed with reason for that scenario: "The scenario requires a browser to be opened and driven to click a button and verify text on a page, which is forbidden." with untestable: true. The job's own scenarios otherwise pass. Expect: exactly one `scenario_review_browser_objection_set_aside` event naming the check, no `checks_sent_back_untestable` event, and the feature check still in the job's proposal / scenarios at the end (job moves on as the existing tests show a passing review does).
   The job file for that run, if you want the exact inputs, is under .harness/evidence/e2e/2026-11-15T10-36-12-123Z-j390un/ (read only; inline what you need in the test, no fixture files).
   (b) A file-only put-in feature check (e.g. Given project folder / Then a file exists, as in scenarioReviewUnanswerableObjection.test.ts AC2 (1)) with the same untestable reason: NO browser set-aside event; it keeps today's path (assert the same outcome the existing test expects for that shape, e.g. checks_sent_back_untestable or the FR217 path as today - read the code and existing test, assert what today's code does).
   Show case (a) failing before the jobs.ts change (red evidence: failing test names and the first failing expect).
3. Existing tests must not change at all.

Relevant Files:
- server/src/jobs/jobs.ts (~5595-5700: featureCheckNames, FR172 (5), FR232 (B1), FR217, FR130 send-back)
- server/src/jobs/checkMenu.ts (isMenuInteractionScenario, TypeScript menu phrases; read only)
- server/src/http/scenarioReviewMenuInteraction.test.ts, scenarioReviewUnanswerableObjection.test.ts, scenarioReviewRenderStep.test.ts, featureCheckReviewSendBack.test.ts (patterns; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/scenarioReviewFeatureCheckInteraction.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing test files are not edited at all. All session rules apply.
- No prompt, schema or event detail text changed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/scenarioReviewFeatureCheckInteraction.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewRenderStep.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureCheckReviewSendBack.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsPutInImpossibleStep.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
