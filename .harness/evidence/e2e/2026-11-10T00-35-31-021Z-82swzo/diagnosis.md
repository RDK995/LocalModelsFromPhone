# Diagnosis: e2e-front-end-screen run 2026-11-10T00-35-31-021Z-82swzo

## Where it went wrong

The second job of the feature (b554f8ee, "create src/App.tsx and src/main.tsx") got stuck on its
first task. The red stage passed on the second try, and the unit tests, lint and typecheck all
passed. Then the frozen scenario check failed every time on one step of the scenario
"Submit button is disabled while input is empty":

    And the page has an element "button" with the attribute "disabled" set to "true"
    -> no "button" element has it (found: [""])

The worker tried again twice (once more in the same conversation, once in a fresh one). The loop
guard stopped it after the same error three times in a row. The planner gave no usable split, so
the server asked a task question ("How should we proceed with this persistently failing task?").
The runner does not answer task questions, so the run ended as FAIL. The owner's real server
stayed idle the whole time, so this is not a busy-server stall.

## Why

The app code was right. The button *was* disabled. The check could never pass.

`disabled` is a yes-or-no (boolean) HTML attribute. When React renders `disabled={true}`, the page
gets `disabled=""`: the attribute is there, but its value is the empty string. The step
"the page has an element {string} with the attribute {string} set to {string}" compares the value
exactly (checkMenu.ts says "set to exactly this value"), so `""` does not equal `"true"`. The
worker cannot get around this either: under the strict typecheck, React's `disabled` prop takes a
boolean, so it cannot write `disabled="true"`.

So the model's scenario expressed the right idea ("the button is disabled"), but the check menu
gave it no way to say that which would work. Nothing in the server stopped or fixed that value:
the "text" blank check in checkMenu.ts only checks that the text is one line and not empty, and the
scenario review passed it. The cause is the code (a missing rule for boolean attributes), not the
worker's answer. Once the check was frozen, every retry was certain to fail.

A side issue, not the cause: the runner logs each job question as "undefined"
(server/scripts/e2e-runner.ts:428 reads `q.question`, but the job's questions keep their wording in
`text`). This only affects the log and the report.

## Proposed fix

A code fix, no prompt change:

1. Make the attribute step understand boolean attributes (in the step file the server writes into
   each project, the code behind `the page has an element {string} with the attribute {string} set
   to {string}`). For the known boolean attributes (disabled, checked, selected, required,
   readonly, hidden, multiple, autofocus, open and similar), treat "true", the attribute's own name,
   or "" as "the attribute is present", and "false" as "no matching element has it". Other
   attributes keep the exact match.
2. As a second guard, when a scenario proposal is checked (the blank checks in
   server/src/jobs/checkMenu.ts), if the attribute blank is a boolean attribute, rewrite the value
   to a single standard form (for example "true"/"false"). Turn down any other value with a clear
   message. That way the frozen check always means what it says. Change the menu entry's
   "meaning" text in the same edit so it describes boolean attributes.
3. Add tests: a page with `<button disabled="">` passes "disabled" set to "true" and fails
   "disabled" set to "false". A button without the attribute does the opposite.
4. Small fix for the side issue: in server/scripts/e2e-runner.ts:428, log `q.text` (and fall back
   to `q.question`), so the logs and the report show the real question wording.
