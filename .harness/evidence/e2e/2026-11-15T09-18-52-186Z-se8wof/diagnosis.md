# Diagnosis: run 2026-11-15T09-18-52-186Z-se8wof (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is a real app failure, not a stall caused by a busy server.

## Where it went wrong

Job 1 (the Tailwind and React setup) finished. Job 2 ("Add header", job d9ec55c9) got stuck. Its task 2, "Update the App component layout to use the centered Tailwind CSS classes 'flex min-h-screen items-center justify-center'", used all 5 of its attempts. Every attempt failed on the same locked scenario check, "App component uses centered layout":

    Then the page has an element "div" with the attribute "class" set to "min-h-screen flex items-center justify-center"
    AssertionError: ... no "div" element has it (found: ["flex min-h-screen items-center justify-center"])

At that point lint, typecheck and the unit test (`bun test src/App.test.tsx`) all passed. Only this one scenario step failed. Before the task was split, the original combined task had already failed its first 3 attempts the same way.

## Why

Two locked checks ask for the same four Tailwind classes in two different orders:

- Job 2's approved scenario (written by the scenario model at 10:04) wants the class attribute to be exactly `"min-h-screen flex items-center justify-center"`.
- The feature plan, job 1's code, the job 2 task goal and the protected unit test `src/App.test.tsx` all use `"flex min-h-screen items-center justify-center"`. The unit test checks for that exact text: `expect(html).toContain('flex min-h-screen items-center justify-center')`. In job 1's record that order appears 115 times. The other order appears nowhere except in job 2's scenario.

The `class` attribute holds a set of class names, so both orders give the same styling. The menu step "the page has an element {string} with the attribute {string} set to {string}" compares the value as an exact string, though. One div cannot meet both checks. The scenario file is frozen and the unit test is protected, so the worker had no legal way to pass. It flipped between the two orders until the attempt cap ran out. Asking the stand-in did not help: its choice ("reorder the classes to match") just broke the unit test instead. The locked-check send-back was also skipped ("a menu job has no step code to rewrite"), so nothing could correct the scenario.

The trigger was the model's answer: the scenario writer reordered the class names it copied from the existing code. The code made that harmless slip fatal in two ways. The step compares class lists exactly, in order. And a menu job has no way to send a self-contradicting locked check back.

## Proposed fix

A code fix. It removes this whole class of failure.

1. In the TypeScript check-menu step code (`server/check-menu/typescript/ken-menu.steps.ts`, the step for "the page has an element {string} with the attribute {string} set to {string}"): when the attribute is `class`, split the expected and the actual values on whitespace and compare them as sets of class names. Order, repeats and extra spaces stop mattering. Every other attribute keeps its exact match, and yes-or-no attributes keep their FR187 handling. Update the phrase's `meaning` text in `server/src/jobs/checkMenu.ts` to match (for "class", the same class names in any order). Do the same in any other language's copy of this step.
2. Add a test with a page whose div has `class="flex min-h-screen items-center justify-center"`. The step must pass for `"min-h-screen flex items-center justify-center"`. It must still fail when a class name is missing or added.

With this fix, the code that job 1 and the unit test already agreed on would have passed job 2's scenario on the first attempt. No prompt change is needed.
