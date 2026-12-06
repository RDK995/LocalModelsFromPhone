# Diagnosis: e2e-list-screen run 2026-11-16T22-57-15-970Z-7wci94

Result: FAIL (helped 1). The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Two traps, both in job 3 ("Implement removing items", job 56651339-a062-4c70-a769-6dea0fe359c2).

**Trap 1, the failure that ended the run.** Task 2 ("Implement the logic to remove the specific item from the state when the delete button is clicked ...") hit its 5-attempt cap. Every green attempt failed the same locked scenario, "Removing an item from the list":

```
Then the page has an element "button" with the text "Delete"
AssertionError: no "button" element has this text (found: ["Add"])
```

That scenario, as approved at 23:37:03, reads:

```
When I open the component in "src/App.tsx"
And I type "First Item" into "input"
And I click the button with the text "Add"
And I click the button with the text "Delete"
Then the page has an element "button" with the text "Delete"
And the page has an element "li" with the text "First Item"
And the page has an element "div" with the text "First Item"
```

It adds one item, deletes it, and then requires that item and its Delete button to still be on the page. Working delete code can never pass it. The worker's code did delete the item (only the "Add" button was left), so the code was right and the check was wrong.

**Trap 2, the helped answer.** At 00:03:45, after attempt 3 of task 2, the worker asked a task question: "The delete logic failed 12 times. How should I proceed?" with options [Focus only on removing items by ID | Reset state and start over | Keep current approach and add more debug logs | Stop the job]. The stand-in chose "Reset state and start over". None of the options could help, because the check that kept failing was impossible to pass. Attempts 4 and 5 failed the same way and the job became stuck.

## Why

The scenario reviewer saw the problem. Review 1 (event `scenario_review`, 23:37:03) said of "Removing an item from the list": *"... requires a browser or a rendered environment, violating rule (7). Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists."*

The server then threw that whole objection away (event `scenario_review_browser_objection_set_aside`). In `server/src/jobs/jobs.ts` around line 6166, the FR172 (5) set-aside removes any reason for a menu-interaction scenario when `citesOnlyRuleSeven(reason)` is true. `citesOnlyRuleSeven` (`server/src/jobs/interactionDeps.ts:43`) only looks at the rule numbers in the text. This reason named only "(7)", so it counted as "a browser objection only". The second sentence, the real contradiction finding, cited no rule number and was dropped along with it. With every reason set aside, the review counted as passed and the contradictory scenario was approved and locked.

This is a code fault, not a model fault. The model wrote a bad scenario, but the reviewer model caught it, and the code threw the catch away. Once the check was locked, the worker had no way to finish. Five attempts, one task split earlier, and a helped answer were all spent on a check that could not be passed.

The helped question (trap 2) is a result of the same fault. Retries kept hitting the exact same locked assertion, so the worker ran out of ideas and asked. Nothing in the code saw that the failure was the same every time and in a locked check the worker cannot change, so the question went to the owner (here, the stand-in). No answer on offer could fix it.

## Proposed fix

Code first. Both fixes are mechanical.

1. **Trap 1 (scenarios stage): only set aside the browser part of a review reason, never the whole reason.** In the FR172 (5) set-aside, and the same way in the FR232 (B1) render set-aside next to it (`jobs.ts` ~6160-6200), split each reason into sentences. Drop only the sentences that make the browser / rendered-environment / rule (7) objection. If any sentence is left (here: "Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists."), keep the reason with just those sentences as a live objection, so the review fails and the scenario goes back for a rewrite. Set the reason aside fully only when nothing but the browser objection is left. Add a test that uses this run's exact reason text: the set-aside event is still recorded, but the review stays failed with the contradiction sentence as its reason.

2. **Trap 1 backstop (scenarios stage): a code check for "removed but still expected".** Before approval, check each menu scenario. If a "When I click the button with the text {X}" step has a remove-like X (Delete, Remove, ×, Clear), then any later Then "the page has an element ... with the text {T}" or "the page contains the text {T}" where T is text typed earlier in the same scenario, or is X itself, is a contradiction. Reject the scenario with a clear reason ("asserts the removed item is still present"), the same way an untestable scenario is handled. This catches the fault even when the reviewer misses it.

3. **Trap 2 (task stage): do not ask the owner when a locked check fails the same way every time.** When a task's failure on attempts N-1 and N is the same failing locked scenario step with the same assertion message, code handles it instead of letting the worker ask a task question. It sends that scenario back for a reviewed rewrite of the job's checks (like the existing locked-check send-back, but rewriting the scenario in the feature file, since the menu step definitions cannot change). If that is not possible, the job stops with a plain reason that names the failing step. A question whose options are all "try again in a different way" cannot fix a check that cannot be passed, so it should not reach the owner.

No prompt-only change is proposed. The reviewer prompt already found the contradiction; the loss was in code.
