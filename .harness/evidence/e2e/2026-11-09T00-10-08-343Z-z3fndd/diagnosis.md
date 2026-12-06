# Diagnosis: run 2026-11-09T00-10-08-343Z-z3fndd (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Jobs 1 (the stylesheet) and 2 (the HTML page) both reached sign-off. Job 3, `6a08a167-c84f-4e9c-961b-e47a40acb262` ("Add the submit handler in TypeScript"), never got past writing its checks. It became stuck at `scenario_proposal` with "The model gave no usable scenario proposal in 3 attempts", and the feature was paused.

The job's `model_calls` and `events` show four rounds:

1. **Proposal round 1.** Attempts 1 and 2 were rejected because a When-only step was put under Given ("Given I read the page {string}", then "Given I look at the project files"). Attempt 3 passed. **Review 1 failed it**: every scenario only checked that `src/main.ts` contains words like `addEventListener`, `value` and `textContent`. The reviewer called that an implementation detail (rules 3 and 5), and said the three things the owner asked for were missing (rule 1).
2. **Proposal round 2.** Attempt 1 was rejected because `"p#result"` was given where the step "the page has an element {string} with the text {string}" needs a tag name. Attempt 2 passed and used the open, type and click steps. **Review 2 failed it**: the reviewer said "I type" and "I click" need a browser (rule 7), and again rejected the file-contains scenarios.
3. **Proposal round 3.** Passed on the first try. **Review 3 failed it** for the same file-contains reasons.
4. **Proposal round 4.** All three attempts were rejected:
   - "Given I read the project's package.json" is a When step put under Given.
   - `"#result"` is not a tag name.
   - `the field "input" has the value ""` was refused because the `text` blank does not allow empty text (`checkBlank`, `server/src/jobs/checkMenu.ts:495-497`).

   That used up the attempts, and the job became stuck.

## Why

This is mostly the code. The model kept making small mistakes, but each one tripped a gap in the code, and fixing one mistake just exposed the next gap.

1. **No step can test a plain web page's behaviour.** The owner asked for behaviour of a plain TypeScript script with no framework: type into the box, press submit, the text appears, the paragraph shows, the box is cleared. The only menu steps that can type and click start with "I open the component …" (`server/src/jobs/checkMenu.ts:232-245`). Those open a React component that a file exports. They cannot open `src/index.html` and run the module script it loads. Every other step only reads files or static HTML. So the model could either check the words in the source, which the reviewer rightly refuses, or misuse the React-only open step. That is why rounds 1 and 3 failed review.
2. **Checking for an empty field is refused.** The request says the input must be cleared after submit. The step "the field {string} has the value {string}" uses the `text` blank, which rejects `""` (`checkMenu.ts:269-273` and `495-497`). So the most natural check for "the input is emptied" can never pass. This caused the last rejection.
3. **The element-with-text step takes only a tag name.** "the page has an element {string} with the text {string}" takes a `tag` blank. The model twice gave a selector (`p#result`, `#result`), which is the natural way to point at "the result paragraph". The type, click and field steps already take selectors (the `selector` blank), so the menu is inconsistent and the model trips on it.
4. **Steps under the wrong heading are rejected instead of moved.** Three of the twelve attempts were lost only because a When step was listed under Given. The keyword of every menu step is fixed (`MenuEntry.keyword`), so the right group is known for certain.
5. **Partly the model's answer (the reviewer).** In review 2 the reviewer rejected the type and click steps as "needing a browser" (the rule in `server/src/jobs/provableCheckRule.ts:7`). Yet these menu steps run in a simulated page inside the test run, and the server adds the packages they need itself (`server/src/jobs/interactionDeps.ts`). That rejection was wrong. But it would not have saved this job, because of point 1.

## Proposed fix

These are code fixes, in order of importance. No prompt wording change is proposed.

1. **Add a check-menu step that opens a plain HTML page in the simulated page** (TypeScript menu in `server/src/jobs/checkMenu.ts`, plus its step definition). An example is `When I open the page {string}` with a `path` blank. It loads the HTML file into the simulated page and runs the module scripts it points to. After that, the existing "I type", "I click", "the field … has the value" and "the page has an element …" steps work on it, just as they do after "I open the component". The step must also count as an interaction step in `usesInteractionSteps` (`server/src/jobs/interactionDeps.ts`), so the simulated-page packages get added before the red gate.
2. **Let a field's value be empty.** The field-value step should use a blank type that allows `""`, but still holds one line of at most 200 characters with no line breaks. The Python menu already has one like this (`pyvalue`). Another option is a step "the field {string} is empty".
3. **Accept a selector for "the element with this text".** Either change the first blank of "the page has an element {string} with the text {string}" from `tag` to `selector`, or add "the element {string} has the text {string}" with a selector blank. Then `#result` and `p#result` are valid, and plain tag names like `header` still work.
4. **Move steps into the right group instead of rejecting them.** In `checkMenuProposal`, a step whose menu entry has a fixed keyword but was placed in another group (for example a When-only step under Given) should be moved into its own group, in the same order, with an event recorded. Do this when the result still has at least one When and one Then. Reject the proposal only when moving would leave a group empty.
5. **(Smaller) Stop review rejections of menu interaction steps on the "needs a browser" rule.** Every step in an approved menu runs inside the test run by construction. If a review finding cites only that rule against a scenario made only of menu steps, set the finding aside in code before deciding pass or fail.

Fix 1 is the one that removes this failure. Fixes 2 to 4 remove the rejections that used up the attempts, and fix 5 removes the reviewer's wrong rejection.
