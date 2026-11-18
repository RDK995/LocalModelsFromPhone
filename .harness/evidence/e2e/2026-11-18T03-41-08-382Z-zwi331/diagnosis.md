# Diagnosis: run 2026-11-18T03-41-08-382Z-zwi331 (e2e-front-end-screen)

## Where it went wrong

Job 2 ("Add text input field", job f3729905) asked "Should the text input include a placeholder attribute?" and the runner picked "No, keep the input clean without placeholders". The checks the model then wrote and the reviewer approved included the scenario "Verify input does not have a placeholder attribute", whose last step was:

    Then the page has an element "input" with the attribute "placeholder" set to "false"

The app code was right: the built input had no placeholder at all (the step's own message shows `found: [null]`). But the step compares "placeholder" with the literal text "false", so it can never pass on an input with no placeholder. It failed twice with the same message, the server correctly called the job stuck ("it cannot be passed by changing the code"), and the feature paused. Job 1 (f7d5200c) had passed. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

## Why

The cause is the model's answer at the scenario-writing stage, let through by the code.

The menu entry for this step (`server/src/jobs/checkMenu.ts:164-167`) says that for a yes-or-no attribute such as "disabled" or "checked", "false" means "no element has it". The step code (`server/check-menu/typescript/ken-menu.steps.ts:307-316`) only gives "false" that meaning for names in `BOOLEAN_ATTRIBUTES`. "placeholder" is not on that list, so the step falls through to the plain comparison at line 328 (`values.some((v) => v === text)`) and looks for `placeholder="false"`. The model used the yes-or-no wording for an ordinary attribute to mean "it is not there".

The proposal check (`checkMenuProposal`, FR187 block, `checkMenu.ts:786-806`) only looks at the value when the attribute is on the yes-or-no list (`if (!BOOLEAN_ATTRIBUTES.includes(attr)) return st;`). A "true"/"false" value on any other attribute goes through unchanged. The reviewer approved it, and the checks were frozen. The menu also has no step for "no element with this tag has this attribute", so the model had no correct way to say "no placeholder".

## Proposed fix

A code fix, in two parts.

1. **Add a step for "attribute not there".** Add a menu phrase `the page has no element {string} with the attribute {string}` (blanks: tag, attribute) to `TYPESCRIPT_MENU` in `server/src/jobs/checkMenu.ts`, and its step in `server/check-menu/typescript/ken-menu.steps.ts`. It passes when the page has at least one element with the tag and none of them carries the attribute, whatever its value. It works for any attribute name. Do the same for the Python menu if it has the matching attribute step.

2. **Fix such proposals in code before review.** In the FR187 block of `checkMenuProposal`, when the attribute is *not* on `BOOLEAN_ATTRIBUTES` and the value is "false" (any case), rewrite the step to the new "has no element ... with the attribute" step. Do not do this for attributes whose real values are the words "true"/"false": names starting with `aria-` or `data-`, and `contenteditable`, `draggable`, `spellcheck`. Those keep the literal comparison. When the value is "true" on such an ordinary attribute, turn the proposal down with a reason that names the real value to write (the turn-down path the FR187 block already uses). Change the menu entry's wording to match: "false" means "not there" only for yes-or-no attributes, and the new step is the one to use for "no such attribute".

Tests: the proposal from this run (`input` / `placeholder` / `"false"`) becomes the new absence step and passes against an input with no placeholder; `aria-expanded` set to "false" stays unchanged; `placeholder` set to "true" is turned down; the yes-or-no cases in `checkMenuBooleanAttrProposal.test.ts` are unchanged.

This is a mechanical fix. It removes the whole class of mistake ("false" used to mean "not there" on an ordinary attribute) whatever the model writes, so no change to the prompt wording is needed.
