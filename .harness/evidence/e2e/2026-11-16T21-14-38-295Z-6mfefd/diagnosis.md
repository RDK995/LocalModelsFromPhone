# Diagnosis: run 2026-11-16T21-14-38-295Z-6mfefd (e2e-list-screen)

The owner's real server stayed idle for the whole run, so a busy server played no part in this failure.

The run had two traps:

1. **The failure that ended the run.** Job 4, "Add Local Storage persistence" (job c43466dd-a9b2-4cff-8459-813c7460f0a6), task 1, hit its attempt cap of 5. Its approved scenario "add local storage persistence" never passed.
2. **Helped answer.** Same job, task 1, question "How should the task proceed after 12 failed turns?". The stand-in chose option 4, "Cancel the task for now".

## Where it went wrong

Jobs 1 to 3 (layout, adding items, removing items) were approved. Job 4 is where it went wrong.

**Trap 1: the scenario check that ended the run.** The approved scenario for job 4 was:

```
Given the project folder has a package.json
When I open the component in "src/App.tsx"
And I type "Persistent item" into "input[type=text]"
And I click the button with the text "Add"
And I open the component in "src/App.tsx"
Then the page contains the text "Persistent item"
```

It acts out "refresh the page" by opening the component a second time. On every attempt the last step failed the same way: after the second open, the page text was only `"Hello from the screen kit Add"`. That is the empty list.

By the last attempt the app code itself was working:
- The unit test file passed with 9 of 9 tests (22:11:50 and 22:13:14), lint and typecheck passed, and only the scenarios check failed (22:13:14).
- The app's restore-on-start code worked under the unit test DOM. In attempts 1 and 2 the older tests broke because items saved by earlier tests showed up again in later renders ("Expected length: 2, Received length: 3" and "queryByText("Two") … Received: HTMLLIElement"). Saved items came back on a fresh render there.

The task failed 5 times: two plain retries, one fresh conversation, a split into 2 sub-tasks, and one try after the helped question. The job then went stuck and the feature was paused.

**Trap 2: the helped question.** After attempt 4 the job asked its fallback question on the model's own wording. The question was "How should the task proceed after 12 failed turns?", with these options:
- Restart with simpler test expectations
- Skip the test file and only modify App.tsx
- Manually review the current code first
- Cancel the task for now

The stand-in chose "Cancel the task for now". But the job did not stop. It ran attempt 5 anyway, which failed the same way three minutes later (22:12:49 to 22:15:47), and only then went stuck on the attempt cap.

## Why

**Trap 1: the check could not pass, and the cause is in the code, not the model's answer.** The scenario relies on saved browser data surviving a second "I open the component in …". The menu describes that step only as "Opens the component … in a simulated browser page". It promises nothing about keeping saved data from an earlier open in the same scenario.

The evidence says a second open starts with empty saved data:
- the app saves and restores correctly under the unit test DOM;
- the reopened page in the scenario is exactly the empty starting screen;
- no change the worker made to the app in five attempts moved that result at all.

The step file's own source is outside the paths this diagnosis may read, so this conclusion rests on that evidence, not on reading the step code. Either way, no menu step can express "refresh the page and keep what was saved".

Two other parts let the scenario through anyway:
- **The scenario review.** It objected ("requires a browser environment to simulate … page refreshing"). That objection was set aside on purpose because the scenario only uses open, type and click steps. So nothing checked whether a persistence scenario can actually pass with the menu's steps.
- **The worker's attempts.** The worker kept rewriting the app and the unit test, but the failing piece was the check's simulated page. It had no way to fix that from inside the task's files. That is why it ran out of turns every time.

**Trap 2: the question's options are written by the model, and the code only treats one exact wording as "stop".** The code asks the job model for 2 to 4 free-text options, in `askTaskQuestion` (`server/src/jobs/jobs.ts:3909`). It then stops the job only when the chosen option is exactly `"Stop the job"` (`STOP_OPTION`, `server/src/jobs/jobs.ts:174`, checked at about line 3333). The model wrote "Cancel the task for now" instead, so the stand-in's clear "stop" answer was passed to the worker as plain advice and one more full attempt ran.

The other options also point to things the code never does: make the test simpler, skip the test file, review by hand. So the question is a trap whichever answer is chosen. Only the wording of the options is the model's doing. The real fault is that the code lets free-text options decide control flow.

## Proposed fix

Code first for both traps. No prompt-only change is proposed.

**Fix for trap 1 (the scenario check, code).**
1. In the TypeScript check menu step file, keep one simulated page's saved browser data (local and session storage) for the whole scenario. Clear it once in the scenario's Before hook, not on every "I open the component in …". A second open in the same scenario then works as a page refresh, which is what a person writing that scenario means. Update the step's meaning in `server/src/jobs/checkMenu.ts` to match, for example: "… saved browser data from an earlier open in the same scenario is kept, so opening again works like refreshing the page".
2. Add a menu test that proves it: open, type, click "Add", open again, then the page contains the added text, with a tiny component that saves to and restores from local storage.
3. Optional guard in the same change: when the menu is created or copied in, run that tiny persistence scenario as part of the menu's own red gate (already "menu checks: passed" at 21:52:05). A step file that loses saved data on reopen is then caught before any job depends on it.

**Fix for trap 2 (the helped question, code).**
1. In `askTaskQuestion`, always add the fixed `"Stop the job"` option, removing any model option that means the same, so a stop answer always stops. Better still, build the whole option list in code from the steps the ladder can actually take: retry with the last failure as feedback, or stop the job. The model may phrase the question but not invent the actions.
2. Treat any chosen option the code cannot act on as "retry with feedback", and record that in the job's events. Never let a free-text "cancel" become worker advice.
3. Add a test where the model's reply offers "Cancel the task for now" and the stand-in chooses it. The job must stop at once with no further attempt.

With fix 1 the scenario can pass, so the question would not have been asked. With fix 2, a question that is still asked can no longer waste an attempt or offer actions the code cannot do.
