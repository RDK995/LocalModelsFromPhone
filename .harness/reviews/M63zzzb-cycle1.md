# M63zzzb review, cycle 1

Verdict: CHANGES REQUIRED
Diff: a5b96b66..220096e0 (tree excluding .harness/evidence/e2e/**)
Architecture: all changes are inside C16 (server/src/jobs, server/check-menu). No drift.

Validation re-run at HEAD 220096e0:
- Group 1: 84 pass, 0 fail (1754 expect).
- Group 2: 33 pass, 0 fail (159 expect).
- Group 3: 11 pass, 0 fail (76 expect).
- Typecheck: exit 0.

Log: .harness/evidence/M63zzzb-review.log. The full suite was not run, on the caller's and owner's instruction (focused tests only).

## Acceptance criteria

Acceptance Criterion: M63zzzb-AC1
Implementation Evidence: server/src/jobs/checkMenu.ts TYPESCRIPT_MENU (new "I open the page {string}" When/path entry; "the field..." now selector/value; new "the element {string} has the text {string}" Then selector/text entry); checkBlank case "value"; server/src/jobs/interactionDeps.ts INTERACTION_STEP open-page pattern
Test Evidence: server/src/jobs/checkMenuPlainPageMenu.test.ts covers the entries, the value blank (""; 200 ok and 201 refused; newline refused), checkBlank("text", "  ") still refused, and the proposals being accepted. server/src/jobs/interactionDepsPlainPage.test.ts covers usesInteractionSteps.
Result: PASS

Acceptance Criterion: M63zzzb-AC2
Implementation Evidence: server/check-menu/typescript/ken-menu.steps.ts openPage, registerSimulatedPage, Then "the element {string} has the text {string}"
Test Evidence: server/src/jobs/checkMenuPlainPage.test.ts:
- The echo scenario passes: type, click submit, #result has "Ada", the field has "".
- A missing page, a directory, a missing script and a script outside the project each fail with a plain reason.
- A check with nothing opened fails with a plain reason.
- The script runs again in each scenario (runs 1/2/3).
Result: PASS

Acceptance Criterion: M63zzzb-AC3
Implementation Evidence: checkMenu.ts checkMenuProposal move pass; jobs.ts saved-check move (~3949-3962) and proposal event (~4069-4070); featurePlan.ts moved_steps; jobs.ts set-aside (~4160-4177)
Test Evidence:
- checkMenuMoveGroup.test.ts: a Then step under When, a Then step under Given, the empty-group refusal.
- jobsMenuStepMoved.test.ts: a Then step under When, one event.
- jobsMenuStepMovedFeatureChecks.test.ts and featurePlanMovedSteps.test.ts.
- scenarioReviewMenuInteraction.test.ts: a rule (7) or untestable reason is set aside with one event; a reason citing another rule still fails.
- NONE for the case the criterion names: a When step listed under Given, moved to the end of When.
Result: FAIL. Test evidence is missing for the named direction (the behaviour was probed by hand and works).

Acceptance Criterion: M63zzzb-AC4
Implementation Evidence: `git diff a5b96b66 HEAD --diff-filter=MD -- '*.test.ts'` is empty. The only modified non-new file under check-menu is ken-menu.steps.ts, which is production code. Re-run results: 84/0, 33/0, 11/0, typecheck exit 0.
Test Evidence: .harness/evidence/M63zzzb-review.log
Result: PASS

## Findings

Severity: IMPORTANT
Problem: AC3 and AC171 (d) name one case explicitly, "a When menu step listed under Given (Given still non-empty) is moved to the end of When in order and the move is reported", and it is the case from the incident. No test covers it. Every move test moves a Then step:
- under When: checkMenuMoveGroup.test.ts first test, jobsMenuStepMoved.test.ts, jobsMenuStepMovedFeatureChecks.test.ts, featurePlanMovedSteps.test.ts;
- under Given: checkMenuMoveGroup.test.ts second test.
Evidence: server/src/jobs/checkMenuMoveGroup.test.ts. No test file asserts `from: "Given"` / `to: "When"` or "from Given to When".
Why it matters: a criterion with no test proving it is not proven. Probing it by hand at HEAD gives the right result: moved = [{from: "Given", to: "When"}], and Given keeps its other step. But nothing would catch a regression in the exact case this milestone exists for.
Suggested correction: add a test to server/src/jobs/checkMenuMoveGroup.test.ts:
- Given holds "the project folder has a package.json" plus a When menu step (for example "I look at the project files"), and When already holds a step.
- Assert that the moved step comes last in When, in order.
- Assert that Given keeps "the project folder has a package.json".
- Assert that r.moved equals [{ scenario, step, from: "Given", to: "When" }].
No production change.

Severity: OPTIONAL
Problem: FR172 (4)'s rule "move to the end of its own group", implemented exactly as written, puts an opening step after the interactions in the motivating case. Take Given [the project folder has a package.json, I open the page "src/index.html"] and When [I type "Ada" into "input"]. The accepted result is When [I type ..., I open the page ...]. The scenario types before anything is opened, so it fails at run time with "nothing was opened".
Evidence: server/src/jobs/checkMenu.ts, checkMenuProposal move pass, `when: [...next.when, ...appended.when]`. This was reproduced at HEAD with a direct call to checkMenuProposal.
Why it matters: the move turns a refusal into an accepted check that cannot pass. That attempt is still used up, later, at the red gate.
Suggested correction: this is a requirement decision, not a conformance defect. Consider a follow-up (it needs an FR172 amendment first):
- A step moved from an earlier group (Given to When or Then) goes at the start of the target group.
- A step moved from a later group still goes at the end.

Severity: OPTIONAL
Problem: in the job proposal path, checks_menu_steps_moved is recorded as soon as checkMenuProposal accepts. That happens before the impossibleGiven check, which can still reject the proposal, so the event can name moves in a proposal that was never accepted.
Evidence: server/src/jobs/jobs.ts ~4067-4076 (event push before `if (impossible) ... else proposal = checked.value`)
Why it matters: the event log can be misleading. FR172 (4) speaks of an accepted proposal.
Suggested correction: push the event only in the `else proposal = checked.value` branch.
