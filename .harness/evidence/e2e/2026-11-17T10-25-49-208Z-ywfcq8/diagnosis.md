# Diagnosis: run 2026-11-17T10-25-49-208Z-ywfcq8 (e2e-list-screen, FAIL, helped 1)

The owner's real server stayed idle for the whole run, so nothing here is a busy-server stall.

Two traps in this run:

1. **The failure that ended the run.** Job 3 ("Remove Item Logic", job cc760fe0), task 1 ("Implement delete button UI and identifier format for items in the list") used all 5 attempts and the job got stuck, which paused the feature.
2. **The helped answer.** Task question "How should we proceed?" (task 1, job cc760fe0). A stand-in picked "Increase the turn limit to 20 and retry".

## Where it went wrong

Job 3 had to add a Delete button next to each list item. Job 2 (762d27e9) had already written a test in `src/App.test.tsx` and locked it (it is in `protected_tests`):

```ts
const list = getByRole("list");
expect(list.children).toHaveLength(1);
expect(list.children[0].textContent).toBe("New item");
```

When a Delete button sits inside the `<li>`, that item's text becomes `"New itemDelete"`. The worker even tried renaming the button, which just gave `"New itemRemove"`. From 11:20 onwards, every unit run in every attempt failed on this one line. In attempt 2, the other checks passed (9/9 unit, lint, typecheck). In attempts 4-5, 10 of 11 unit tests passed. The worker could not finish the task by changing app code. Any button in the item changes the item's text, and the worker may not edit the earlier job's check.

The server already has a fix built for exactly this case (FR247): the `container-text-widened` known repair, plus the server's own question "an earlier job's locked check expects the exact text…, widen it?". Neither one fired. There is no `red_test_paths_corrected`, known-repair or `container_text_widened_*` event in the job. Instead the ladder went retry → fresh retry → split → the model-written task question → stuck.

Helped answer: after attempt 4 ran out of turns, `askTaskQuestion` asked the job model for a question. It wrote "How should we proceed?" with the options "Increase the turn limit to 20 and retry", "Split the task…", "Manually review and adjust the code…" and "Stop the job". The stand-in chose the turn-limit option. Attempt 5 still ran with the 12-turn limit ("did not pass its checks within 12 turns") and failed on the same line.

## Why

This is a code fault, not a bad model answer. The app code the model wrote was right. The earlier job's locked check can never pass once a button is in the item. Three gaps in the server let this through:

1. **The detector does not recognise this way of writing the check.** `widenContainerText` (`server/src/jobs/redRules.ts`, FR247 (1)) has two limits:
   - `TEXT_CHECK` only matches `expect(<name>[<index>]?.textContent)`. A property chain like `list.children[0].textContent` does not match.
   - A name only counts as a container when it comes from `querySelector`/`querySelectorAll` with a container tag. `const list = getByRole("list")` is not counted, and neither is `.children[n]` of such a name.

   So `widenContainerText(source).changes` is empty for this line. That means `fixableTextFailures` returns null, and both the known repair and the FR247 (3) owner question are shut off.
2. **The turn-limit path never asks the offer.** The attempt ended at the turn limit with the unit check still failing. `lastActionPassedUnit` was false, so the turn-cap finish (with `knownRepairsFirst`) never ran. The failure came out of `failedBase` with `check: null`. `containerTextWidenOffer` returns null at once when `failure.check === null`.

   On top of that, the earlier job's check lives in the same file as this task's own locked red test (`src/App.test.tsx` is both `protected_tests` and `test_file`). `containerTextWidenOffer` skips `file === opts.lockedRedTest`, so the offer would skip it even with a check.
3. **The helped question offered something the server cannot do.** Once the server's own question was out of the picture, the fallback was a model-written question. Its options are kept as written, apart from stop-like options. "Increase the turn limit to 20" is not something the server can carry out: `turnCap` is fixed by `limits.taskTurnCap ?? MAX_TASK_TURNS`, and the chosen option only goes into the next attempt as text (`ladder.chosen`). So the stand-in, choosing reasonably, bought nothing, and the run was helped for no gain.

A smaller point: in attempts 1-3, the worker's own red test also asked for `delete-item-<index>`, while the approved scenario wants `delete-button-item1`. That clash cost attempts 1-3 as well. It did not end the run, because the text check was the only failure left.

## Proposed fix

Code fixes, all mechanical (no prompt wording):

1. **Widen what the container-text detector sees** (`server/src/jobs/redRules.ts`, `widenContainerText`):
   - Let `TEXT_CHECK` accept a short property/index chain before `.textContent`, such as `x.children[0]`, `x.firstElementChild`, `x.lastElementChild` and `x.children.item(0)`.
   - Count a name as a container when it is bound to `getByRole`/`getAllByRole`/`queryByRole`/`findByRole` with a container role ("list", "listitem", "row", "table", "rowgroup", "form", "main", "article", "region"), or to `getByTestId`/`querySelector` of a container tag.
   - Count a `.children[...]`/`.firstElementChild` of a list, or of a list item, as a container too.

   Add a test with exactly this job-2 block, expecting `toBe("New item")` → `toContain("New item")`.
2. **Run the FR247 known repair and the owner offer when an attempt ends at the turn limit with the unit check failing.**
   - At turn-cap end, when `lastActionPassedUnit` is false but the last unit/worker command failed, use that last command's output for the failure (`check: "unit"`) instead of `check: null`. Then run `knownRepairsFirst` / `containerTextWidenOffer` on it.
   - When the protected earlier-job file is the same as the task's locked red test, do not skip it. Widen only the test blocks that were already in the protected (earlier-job) content, using `testStartLines` against the base content, and keep the task's own new tests unchanged. Then update the protected hash and the stored red test the way `keepProtectedFileInStep` already does.

   With fixes 1 and 2, this run would have had its check widened automatically, or the owner would have been asked the server's own fixed widen question. Either way the task would have passed.
3. **No model-written task-question option the server cannot carry out** (`askTaskQuestion`, `server/src/jobs/jobs.ts`).
   - Drop options that ask for something the ladder does not do: a raised turn or attempt limit, "manually review/adjust", or "split" once the task has already been split (`task_splits` holds it).
   - If nothing is left, fall back to `FALLBACK_TASK_OPTIONS`.
   - Alternatively, make a "more turns" choice really raise `turnCap` for the next attempt. Whichever way, the option shown must match what will happen.

   This removes the helped question's trap. Fix 2 also means this failure would reach the server's fixed widen question first, not the model's question.
4. (Secondary, for the attempt 1-3 clash.) At red, compare the `data-testid` values in the red test with the `data-testid` values in the approved scenario args. If the red test hard-codes a different id format, send it back to red with the scenario's value.
