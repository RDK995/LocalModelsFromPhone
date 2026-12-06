# Diagnosis: run 2026-11-11T08-48-27-072Z-zuagv3 (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Job 2 of the feature (`49a94db8-…`, "add an input and a Submit button below the header, plus a stylesheet") stopped at its
**second task**. The server asked a `task_question` ("The task failed after multiple retries…") that the runner never answers.

What happened, step by step:

1. Task 1 was too big, so the server split it in two (`task_split` at 09:09:03):
   - task 1: "create src/styles.css" (files: src/styles.css, styles.css, src/App.tsx, package.json),
   - task 2: "update src/App.tsx to import the stylesheet and add the input and Submit button" (unit test src/App.test.tsx).
   Before the split, the worker had already written the input and the button into src/App.tsx while trying to pass
   its own test (`src/styles.test.ts` checked for `<input` and a button). src/App.tsx was one of task 1's files, so
   that work went into task 1's commit `d4184d6`. **Task 2's whole job was already done before task 2 started.**
2. Task 2, red stage, attempt 1: the worker wrote a real test (testing-library render, input and Submit button).
   It passed (09:10:35, `red bun test src/App.test.tsx` exit 0), because the code was already there. The red gate
   (`checkRedStage` in `server/src/jobs/taskRedGreen.ts`, the `r.code === 0` branch) turned it down: "the new test
   passed before any code was written". That message is not true here; the code *had* been written, by task 1.
3. Red stage, attempt 2: to get a failing test, the model wrote one that can never pass:
   ```ts
   const app = <App />;
   expect(app.props?.children?.[0]?.props?.children[1]?.type?.name === "input").toBe(true);
   ```
   `<App />` is an element that has not been rendered. Its `props` are only what was passed to it (`{}`), so
   `props.children` is always undefined, whatever App returns. The red gate only checks "it fails", so it accepted
   this (`red_passed` 09:10:50) and the file became protected.
4. Green stage: the worker could only change src/App.tsx. It tried a div, a fragment, `{null}`, `key=` props,
   `type="submit"`. None can work. Both retries (same conversation, then fresh) used up their turns, and the server
   asked the owner what to do (09:11:58). The runner does not answer that, so the run failed.

Job 1 (`9542ee89-…`) finished normally. Job 3 never started.

## Why

There are two code faults, and one model answer that made things worse.

- **Main cause (code): the red stage has no "already done" outcome.** When a task's test passes before the worker
  writes any code, the server always calls the test wrong. It never checks whether an earlier task in the same job
  already did the work. Here an earlier task had already added the input and button to a file the two tasks
  share, so a correct test *had* to pass. The only way past the gate was a test that fails for a reason that has
  nothing to do with the code. The server already handles a close case: a task whose scenarios are all
  "keeps working" (FR199 (2), `isKeepsWorkingOnlyTask` / `checkOnlyTaskPasses` in `server/src/jobs/jobs.ts`)
  runs its checks once on the worktree as it is and counts the task done when they pass. That check is not
  applied when a "new" task's work is done already, which is likely after a split.
- **Second cause (code): a red test that can never pass is locked in, and green has no way back.** The red gate
  checks only that the test fails. It does not check that the failure is one code could fix. When green then
  fails every try on that protected test, the server asks the owner. It does not send the task back to red to
  rewrite the test.
- **The model's answer:** the impossible test (reading `.props.children` off an element that was never rendered)
  is the model's mistake. But the model was pushed into it by the false "no code was written" message, and the
  mistake falls into a pattern code can catch.

## Proposed fix

Code fixes only. A prompt change is not needed, because each fault can be found and handled in code.

1. **Settle "already done" in code before red (main fix).** In `server/src/jobs/jobs.ts`, before a red/green task's
   red stage (or when red's unit run exits 0 on the first attempt), run the task's checks once on the worktree as it
   is. This is the same step `checkOnlyTaskPasses` already does for keeps-working-only tasks: lint, typecheck, the
   task's unit command, and the task's scenarios, which here are the frozen menu checks "the page has an element
   input with type text" and "button with text Submit". If they all pass, record an event (for example
   `task_already_done`: "task N: its checks already pass after task M's commit; nothing to build") and move to the
   next task without a red stage or a commit. If they fail, run red as today. In this run, task 2's scenario checks
   would have passed against `d4184d6`, and the job would have gone straight on to its final checks.
   Test: a split job whose first part's commit already satisfies the second part's scenarios → the second part
   is counted done with no worker turns and no `task_question`.
2. **Catch the never-passing pattern at red (safety net).** In `redContentCheck` (`server/src/jobs/redContent.ts`),
   turn down a JS/TS red test that reads `.props` or `.props.children` from a JSX element built from an imported
   component (`<App />`, `React.createElement(App)`) without rendering it. The reason sent back: "an unrendered
   `<App />` only holds the props you passed it; render it (testing-library `render`) and query the page".
3. **Give green a way back to red (safety net).** When every green retry fails and the only failing tests are in
   the task's own red-written protected test file, send the task back to red once (with the failing assertion
   shown), rather than asking the owner. Cap it at one send-back per task so it cannot loop.

Fix 1 alone would have saved this run. Fixes 2 and 3 cover the same kind of stall when the work is not already done.
