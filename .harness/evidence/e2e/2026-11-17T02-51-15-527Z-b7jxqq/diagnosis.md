# Diagnosis: run 2026-11-17T02-51-15-527Z-b7jxqq (e2e-list-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

There are two traps. Both come from the same cause.

**Trap 1: the failure that ended the run.** Jobs 1 and 2 were approved. Job 3, "Implement item removal" (job 7fb9b6f9), got stuck on its task 1, "Add a Delete button to each list item in src/ListScreen.tsx and write a test to verify the button is present". It used all 5 attempts (12 turns each), and the task was split once along the way. Every green run failed the same two checks in `src/ListScreen.test.tsx`:

- line 26, "adding an item to the list": `expect(items?.[0].textContent).toBe("Buy milk")`, but the list item's text was `"Buy milkDelete"`
- line 41, "adding a second item preserves the first": `expect(items?.[0].textContent).toBe("First")`, but the text was `"FirstDelete"`

Job 2 ("Implement item addition", job bdd8d3df) wrote those two checks and locked them. In job 3 the file is in `protected_tests`, so the task could not change them. Job 3's own test file is the same file, `src/ListScreen.test.tsx`.

Along the way:
- 03:45:49 `off_limits_block`: every failure is in the protected test.
- 03:47:13 `off_limits_decision`: the review model said **keep** the test. Its reason was that "the implementation replaced the item text with a button, causing li.textContent to be 'Delete'". That is not what the output shows. The text was `"Buy milkDelete"`: the item's text plus the button label.
- 03:53:07 `loop_guard` same_error, then the test was sent back to red and the task was split. The new task 1 hit the same two failures until the attempt cap.

**Trap 2: the helped answer (job 7fb9b6f9, task 1).** Question: "How should the test checks handle the new Delete button appearing inside the list items?" The stand-in chose option 1: "Change the component to keep the text in a separate span so item text stays clean". That option cannot work. The check reads the whole `<li>`'s `textContent`, which includes every child, so wrapping the text in a `<span>` changes nothing. The stand-in's own reason even says so ("a separate span alone won't stop the button text from appearing in it"). The two attempts after the answer (04:03:37, 04:04:41) failed the same way.

## Why

The root cause is job 2's test. It checks that each item's whole text is *exactly* the item name (`textContent` with `toBe`). That rules out ever putting anything else inside a list item. The feature's approved plan says each item gets a "Delete" button next to it, which is exactly what job 3 has to add. Once the check is locked, job 3 cannot pass it with normal code. The only ways out are a button outside the `<li>` (an odd layout, and the model never found it) or changing the earlier test, which is not allowed. Making the code better cannot clear it.

The server noticed the block, but nothing in code recognised the pattern. Then two model answers made it worse:
- The off-limits review model misread the output. It said "keep, bug in the task's code" when the real text shows the button was *added* next to the item text, not swapped in for it. That is the model's answer, not the code. But the code let a model decide a case it could have decided itself.
- The worker's question offered a fix that cannot work (the span), and the stand-in picked it. That is also a model answer. The question only came up because the job was stuck in a spot code can't get out of.

So the fault is in the task stage. It was planted by job 2's task, which wrote a whole-text-equals check on a container element. It showed up in job 3's task, where that check blocked the next planned feature.

## Proposed fix

These are code fixes. No prompt changes.

1. **Stop the over-tight check at red time (prevents both traps).** Add a red rule in `server/src/jobs/redRules.ts`, run when a task's red test is checked and locked. The rule finds `expect(<x>.textContent).toBe(<string>)` (and `toEqual`) where `<x>` comes from `querySelector`/`querySelectorAll` on a container tag (`li`, `ul`, `ol`, `div`, `tr`, `section`, `form`, `main`, `article`). It auto-corrects the matcher to `toContain(<string>)`, the same way `dropMatcherMessages` rewrites a matcher today, and records a `*_corrected` event with detail and worker feedback. The check still proves the item text is there, but later jobs can add buttons or icons inside the item. Exact text checks stay allowed on leaf elements and on `getByText` lookups.

2. **A known repair for checks that were locked before the rule (fixes trap 1 in place).** Add an entry to `KNOWN_REPAIRS` in `server/src/jobs/knownRepairs.ts`, for example `container-text-widened`. It applies when all of these are true:
   - the blocked file is in `protected_tests`
   - every failure is a `toBe` on `.textContent`
   - the received text starts with or contains the expected text
   - the extra text is a label the current job's approved scenarios require (here the scenario step `the page has an element "button" with the text "Delete"`)

   It rewrites only those lines to `toContain`, commits them the way the server commits its own repairs, updates the stored protected-test hash, and reruns the check. Because this case is decided in code, the off-limits review model is never asked, so its misread "keep" cannot happen.

3. **No owner question for this case (fixes trap 2).** If the repair in (2) applies, the task question is never raised. If it doesn't apply but the same pattern is found (received = expected + extra text from the current job's scenarios, in a protected test from an earlier job), the server should not let the worker ask a free-form question with options that cannot work. It should raise one fixed, server-written choice: "widen the earlier job's text check so it allows the new button" or "stop the job".

Tests to add: one red-rule test that turns a `li.textContent).toBe("x")` red test into `toContain`, one repair test using this run's two failure outputs, and one test that this pattern raises no worker task question.
