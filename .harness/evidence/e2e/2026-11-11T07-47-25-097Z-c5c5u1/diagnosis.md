# Diagnosis: run 2026-11-11T07-47-25-097Z-c5c5u1 (e2e-front-end-screen)

## Where it went wrong

The questions, scenarios, scenario review, job plan and red stage all went through. The run stopped in the task stage of job a25adaaa (task 1, "Create the App component"), on its third attempt.

- Attempt 3 (fresh conversation, 08:01:39) spent 6 of its 12 worker turns on the red stage and passed red at 08:02:44.
- In green, the worker wrote `src/App.tsx` with `<h1>App</h1>` and a `<p>confirmation</p>` message. Its own weak unit test passed, but the frozen scenarios failed at 08:03:12. They wanted the h1 text "My App" and the page text "Message submitted!".
- On turn 12 (08:03:20) the worker replied with the right edit: `<h1>My App</h1>` and `<p>Message submitted!</p>`. That was the last turn allowed, so the loop in `server/src/jobs/jobs.ts:3402` ended. It returned "did not pass its checks within 12 turns" (`jobs.ts:3661`) without ever checking that edit.
- The split planner gave invalid answers twice (`task_split_skipped`). The job then raised a task question ("Which aspect of the implementation needs to be corrected?"), which the runner does not answer, so the run failed.

Earlier, attempt 1 was lost to a server-written file. The jest-dom preload `test/jest-dom.ts` (from `JEST_DOM_PRELOAD_SOURCE`, `server/src/jobs/domTestPreload.ts:119`) crashed under `@testing-library/jest-dom@5.17.0`. The error was ``expect.extend: `default` is not a valid matcher. Must be a function, is "object"``. The red stage blamed the test file and retried.

## Why

There are two code causes. The model's answers were weak, but they were not what stopped the run.

1. **The turn cap throws away the last edit unchecked.** Red and green share one budget of 12 turns. When the cap is reached, the loop exits without running the checks on the tree the worker just edited. Here the 12th-turn edit fixed both failing scenarios word for word. The scenario failures named the exact expected text. The job failed anyway, and the failure turned into a question nobody can answer.
2. **The jest-dom preload breaks on jest-dom v5.** `import * as matchers from "@testing-library/jest-dom/matchers"` gives a namespace with a `default` key that holds an object, not a function. Bun's `expect.extend` rejects any value that is not a function, so the preload crashes before any test runs. That cost a whole attempt (attempt 1). The server then reported it to the worker as a fault in the test file, though the server wrote that file itself.

The model's part: the first green `App.tsx` used "App" and "confirmation" instead of the request's "My App" and "Message submitted!". Its red test only checked `expect(App).toBeDefined()`, so the unit check could not catch the wrong text. The split planner and the task-question model also gave unusable answers. These are model-quality issues. The worker did recover by turn 12, and only the code above stopped that recovery from counting.

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Proposed fix

Both are code fixes. No prompt change is needed.

1. **Check the final edit when the turn cap is reached** (`server/src/jobs/jobs.ts`, worker loop around lines 3402–3661). If the worker's last turn changed files and the loop has hit `turnCap`, run the same path a `finish` takes before returning `failed(...)`: `domPreloadForTest`, then `checkRed` in red or `checkTask` + `guardAndCommit` in green. If the checks pass, the task passes. If they fail, return the usual failure with that check output. This removes the "right fix written on the last turn, never checked" failure class. Test: a scripted worker whose 12th reply is a correct edit should end with `task_checked`, not with a turn-cap failure.
2. **Make the jest-dom preload work across jest-dom versions** (`JEST_DOM_PRELOAD_SOURCE`, `server/src/jobs/domTestPreload.ts:119`). Register only the exports that are functions. For example: `const m = (matchers as any).default && typeof (matchers as any).default === "object" ? { ...(matchers as any).default, ...matchers } : matchers; expect.extend(Object.fromEntries(Object.entries(m).filter(([, v]) => typeof v === "function")));`. Or pin the server-installed jest-dom to a version whose namespace has no `default`. Add a real `bun test` check with jest-dom 5.17.0 installed. Also, when the red stage crashes inside a file the server wrote (`test/jest-dom.ts`), it should say that the server's file failed, not tell the worker to fix its test.
