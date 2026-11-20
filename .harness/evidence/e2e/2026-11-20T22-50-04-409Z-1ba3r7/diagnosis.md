# Diagnosis: run 2026-11-20T22-50-04-409Z-1ba3r7 (e2e-list-screen)

Result: FAIL (helped 1). The owner's real server stayed idle the whole run, so this is not a busy-server stall.

## Where it went wrong

Jobs 1 (basic layout) and 2 (add items) were approved. Job 3 (95e1145b, "Implement remove functionality") ended stuck.

The job's approved checks (proposal 1, frozen at 23:25:59) held three scenarios. Two of them use the menu step `I click {string}` with values that are not CSS selectors:

- "Verify clicking delete removes the item from the list": `I click "button:contains('Delete')"`
- "Verify delete button removes only the specific item": `I click "button:contains('Second Item')"`

`:contains(...)` is a jQuery-only pseudo-class. It is not CSS, so the check menu's click step can never match it. The second one is also wrong in meaning: the remove button carries the text "Delete", not the item's text, so even a working selector would not find a button named "Second Item".

The worker built the feature: its own unit tests passed (7 pass, 0 fail), and lint, typecheck and the full unit run all passed. The scenarios check failed every time with the same message:
`I click "button:contains('Delete')": the page has no element matching "button:contains('Delete')"` (and the same for `'Second Item'`). The task used up all its turns. Then came a retry with the failure output, a retry in a fresh conversation, and a split attempt (the planner gave no usable split in 2 tries). After that the server asked a task question.

Trap 1 (the failure that ended the run): the locked scenarios above could not pass whatever code was written.

Trap 2 (helped answer): task 1's question "The delete button task failed to pass tests after 12 attempts. How would you like to proceed?" The options were rerun with a stricter time limit, fix by hand, break into smaller steps, or stop. The stand-in chose 3 "Stop the job" because the checks themselves were broken. That was a correct reading, but the run could only end stuck. No option let the owner repair the check, and the server had not spotted on its own that the checks were impossible.

## Why

The cause is the model's answer, and the code let it through. The job's scenario writer (qwen3.8:27b-q8_0) wrote jQuery-style `:contains()` selectors. It used them to mean "the button with this text", although the menu already offers `I click the button with the text {string}` for that. In the third scenario it also pointed at the item's text instead of the button's.

The code let this through at three points:

1. **Proposal check.** The `selector` blank check in `server/src/jobs/checkMenu.ts` (case `"selector"`, about line 620) only checks that the value is not empty, is one line, and is at most 200 characters. It never checks that the value is a real CSS selector. So `button:contains('Delete')` was accepted, approved and frozen. Both scenario reviews (23:22:52 and 23:25:56) objected only about a browser, and that objection was rightly set aside. Neither review caught the selector.
2. **Impossible-check detection.** The output "the page has no element matching X" is treated as something the code could fix (see `jobsImpossibleCheck.test.ts:145`: a valid `#x` gives null). That is right for a valid selector. But when X is not valid CSS, no code change can ever make it match. The server still spent 12 turns, two retries and a split before asking.
3. **Task question.** Because of point 2, the task question that reached the owner (here, the stand-in) offered no "fix the check" route. Only "Stop the job" was honest, so the run had to end stuck.

## Proposed fix

Code fixes, in order of value:

1. **Check selectors when a proposal comes in (removes this whole class of failure).** In `checkMenu.ts`, case `"selector"`: also parse the value as CSS, using `happy-dom` (already a server dependency). For example, call `new Window().document.querySelector(value)` inside try/catch. A thrown syntax error means the value is refused. Also refuse non-CSS pseudo-classes outright (`:contains(`, `:has-text(`, `:text(`, `:visible`, `:eq(`) in case happy-dom accepts them loosely. The refusal message should say: "is not a CSS selector (`:contains` is not CSS); to click a button by its text use `I click the button with the text {string}`". The proposal is then sent back to the writer through the existing blank-refusal retry, before any check is frozen.
   Tests: `button:contains('Delete')` is refused, and the message names the button-text step. `input[type=text]`, `li:nth-child(2) button` and `#x` are still accepted.
2. **Count an invalid selector as an impossible check.** In the impossible-check detector (the code behind `jobsImpossibleCheck.test.ts`): when a scenarios failure reads `the page has no element matching "X"` and X fails the same CSS check as in fix 1, classify it as an impossible check. Do this on the first failure, so the job goes straight to the locked-check send-back route instead of burning turns. The existing test for a valid `#x` (null) stays unchanged. Add a case for `button:contains('Delete')` that returns non-null. This protects checks frozen before fix 1, and any selector fix 1 misses.
3. **Optional, smaller:** where a scenario uses `I click {string}` with a selector that names text which only appears in a non-button element, nothing more is needed. Fix 1 already forces a valid selector, and the `I click the button with the text {string}` hint steers the writer to the right step. No prompt change is proposed: fix 1 makes the bad selector impossible to approve, so wording is not needed.

Both traps share this root cause. Fix 1 stops trap 1. Fix 2 makes sure trap 2's dead-end question is replaced by the check send-back route if a bad selector ever gets through.
