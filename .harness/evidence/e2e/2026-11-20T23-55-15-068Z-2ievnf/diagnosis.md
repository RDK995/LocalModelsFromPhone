# Diagnosis: run 2026-11-20T23-55-15-068Z-2ievnf (e2e-list-screen)

The owner's real server stayed idle for the whole run (runner.log, report.md), so this is not a busy-server stall.

The run has two traps:

1. **The failure that ended the run.** Job 2 (8c8306ea, "Implement adding items") got stuck. Task 1 reached its 5-attempt cap because the locked scenario "Verify adding an item to the list" failed on every attempt, always at `Then the page contains the text "Buy milk"`.
2. **Helped answer.** In job 8c8306ea, task 1, the worker asked "How should we proceed with the failing task that exceeds the turn limit?" with the options [Retry with a simpler implementation | Ask for more context about the errors | Abandon and report as failed | Stop the job]. The stand-in chose 0, "Retry with a simpler implementation". Attempt 5 then failed in exactly the same way.

## Where it went wrong

Job 1 (738d9f3d) finished. Job 2 got its approved scenario:

```
When I open the page "src/index.html"
And I type "Buy milk" into "input"
And I click the button with the text "Add"
Then the page contains the text "Buy milk"
And the page has an element "button" with the text "Delete"
```

The scenario is sound. The worker wrote a standard controlled React list in `src/App.tsx`: a `useState` items array, a `useState` input value, `onChange={(e) => setInputValue(e.target.value)}`, an Add button that appends the trimmed value, and an `<li>` with a Delete button for each item. The project's own unit tests for typing, adding and deleting passed on every try: 7/7 at 00:35:17 and 00:36:01, and 5/5 at 00:43:12 and 00:44:05. The unit tests use `fireEvent.change` and `fireEvent.click` through Testing Library, which wraps them in React's `act`.

The scenario check failed the same way every time (00:35:19, 00:36:09, 00:43:15, 00:44:12):

```
the page contains the text "Buy milk": the page text does not contain it
(first 300 characters: "Hello from the screen kit Add")
```

That text is the page as first drawn, with an empty list. The run used up its turns, a retry, a fresh-conversation retry, a split, the task question, and the last attempt, all on an app that already worked. (One attempt, at 00:37:48, failed differently: the worker pointed `src/index.html` at a missing `/src/main.tsx`. That change was thrown away when the job reset to the last commit, and the later attempts went back to the original failure.)

## Why

**Trap 1 (the stop): the cause is the check-step code. The model's answer was not at fault.**

The worker read the shared check steps (`features/steps/ken-menu.steps.ts`, the server's copy from `server/check-menu/typescript/ken-menu.steps.ts`, written by `server/src/jobs/checkMenu.ts` as `MENU_STEP_FILE`), and the run's saved worker messages show this:

- `registerSimulatedPage` sets up the page with a pass-through act: `sim = { act: async (callback) => callback() as unknown as void, ... }` (line 613).
- `openComponent` (lines 618-669) swaps that for the project's own React `act`, using `registeredPage.value.act = act` and `IS_REACT_ACT_ENVIRONMENT = true`.
- `openPage` (lines 674-725), the path behind `I open the page {string}`, never does. It imports the module scripts (the kit's entry calls `createRoot(...).render(<App/>)` itself) and keeps the pass-through act.
- `interact` (lines 728-746) runs the type or click inside `sim.act(...)`, which on this path is just `callback()`. It then takes a snapshot right away with `page = { value: document.body.innerHTML }`.
- `pageNow` (lines 249-255) and `the page contains the text {string}` (line 360) read that stored snapshot. They never read the live page.

So on the open-the-page path, React's updates from the typed `input` and `change` events, and from the click, are never flushed before the next step or before the snapshot. React schedules them for later. The handler on the Add click still sees the old, empty input value, and the stored markup is the first render: "Hello from the screen kit Add", no `<li>`. A correct app cannot pass this check. That is why every attempt, the split and the "simpler implementation" retry all failed the same way. The same component opened through `I open the component in {string}`, or through the unit tests, would have worked, because those paths run under React's `act`.

**Trap 2 (the helped question): a by-design step of the retry ladder, asked about a failure no answer could fix.**

After attempt 4, `askTaskQuestion` (`server/src/jobs/jobs.ts` around line 4203) asked the model for a "how to proceed" question. The model wrote a question about the job's own process, not about the owner's app:

- "Retry with a simpler implementation" is just another attempt, which the ladder does anyway.
- "Ask for more context about the errors" is something the server cannot do.
- "Abandon and report as failed" means stop, but `meansStop` did not catch it.

`carriableTaskOptions` (`server/src/jobs/taskQuestionOptions.ts`) only drops raised-limit and repeat-split options, so all three were stored. None of them pointed at the real problem: the same locked scenario failed with the same message while the app's own tests passed. The stand-in's pick was reasonable, but no pick could have helped, because the fault was in the check code (trap 1).

## Proposed fix

Code fixes for both traps. Neither is a prompt change.

1. **Trap 1: make `I open the page` run under React's act and read the live page** (`server/check-menu/typescript/ken-menu.steps.ts`, the step file that `server/src/jobs/checkMenu.ts` copies into each job):
   - (a) In `openPage`, when the project has `react` installed, do what `openComponent` does: set `IS_REACT_ACT_ENVIRONMENT = true`, load the project's `react` `act` with `loadAsProjectFile("react")`, set `registeredPage.value.act = act`, and run the module-script imports and the `DOMContentLoaded`/`load` dispatch inside `await act(async () => { ... })`. Then the first render and every later `interact` are flushed before the next step. With no React in the project, keep today's pass-through.
   - (b) To be safe on any framework, after `sim.act(...)` in `interact`, wait one macrotask (`await new Promise((r) => setTimeout(r, 0))`) before taking the snapshot. Also have `pageNow` re-read `document.body.innerHTML` from the live simulated page when one is open, instead of returning the stored snapshot.
   - (c) Add a regression test next to the existing check-menu tests, such as `server/src/jobs/checkMenu*.test.ts`. A page fixture (`index.html` plus a `main.tsx` that renders a controlled input, an Add button and a `<ul>` of items) must pass `I open the page` → `I type "Buy milk" into "input"` → `I click the button with the text "Add"` → `the page contains the text "Buy milk"`. The same fixture must fail on today's code. Add this list-screen reply to the known-good replay too, so the driver catches a regression before any live run.

2. **Trap 2: don't send a pure process question when the evidence points at the check** (`server/src/jobs/jobs.ts` `askTaskQuestion`, `server/src/jobs/taskQuestionOptions.ts`):
   - (a) Drop options the server cannot carry out: "ask for more context / more information about the errors". Treat "abandon", "give up" and "report as failed" as stop, so they fold into the fixed "Stop the job".
   - (b) When the same locked scenario step has failed with the same message on two or more attempts, and the task's own unit tests passed on those attempts, the server should not ask the model for a retry question. It should offer the existing send-back of the locked check (`locked_check_send_backs`), worded as "the screen check still sees the first page after typing and clicking; the app's own tests pass", next to "Stop the job". Then a check-code fault like trap 1 surfaces as a check problem, not as one more blind retry.

Fix 1 removes the failure. Fix 2 stops the same kind of fault from being hidden behind a helped "retry" answer.
