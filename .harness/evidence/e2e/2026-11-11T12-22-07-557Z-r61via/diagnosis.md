## Where it went wrong

The run resumed job 1 ("Render header and text input"), task 1, and stopped in the task stage. The job ended up waiting on a task question
("Which approach should be used to complete this task?"), which the runner does not answer. The owner's real server stayed idle, so this is not a busy-server stall.

Timeline inside task 1:

- Attempt 1 (12:22): the red check failed because `src/main.test.tsx` used `<App />` without importing it. Retried.
- Attempt 2 (12:23:29): red passed (`Cannot find module './App'`). The test file was protected. It has two tests:
  1. `render(<App />)` then `expect(...).toHaveTextContent('Welcome')` (a jest-dom matcher);
  2. "renders App component via entry point": `const root = createRoot(div); root.render(<App />); expect(div.innerHTML).toContain('Welcome')` with no `act(...)`.
- Green in attempt 2: the worker's unit check showed test 1 passing and test 2 failing with `Received: ""`. The server then started a fresh retry from the last commit (12:23:49, `task_retry_fresh`).
- After the reset, `restoreAllowedPackages` re-installed the allowed packages (`packages_restored`, including `@testing-library/jest-dom@6.4.0`) and the happy-dom preload, but **not** the jest-dom matcher preload (`bunfig.toml` entry plus `test/jest-dom.ts`). From then on every unit check (12:23:59, 12:24:03, 12:24:16, 12:24:26, 12:24:29) failed both tests: test 1 with `toHaveTextContent is not a function`, and test 2 still with `Received: ""`.
- The worker hit its turn cap without a passing unit check, so the turn-cap finish (FR206 (1)) did not apply. The split planner gave two invalid answers (`task_split_skipped`), and the ladder ended in `task_question`.

## Why

Two faults, one from the model's answer and one in the code:

1. **The protected test cannot pass (model's answer).** Test 2 calls React 18's `createRoot(div).render(<App />)` and reads `div.innerHTML` right away. That render is asynchronous: without `act(...)` (or an await/flush), the container is still empty when the assertion runs. No code in `src/App.tsx` or `src/main.tsx` can make it pass. The red stage accepted it because it did fail ("Cannot find module './App'"), and once protected the green worker could not change it. The scenario-clash check (FR200 (2)) only fires when the unit test and the frozen scenarios disagree, and the isolation check (FR201) only fires for state leaks between tests, so nothing sent this test back to red.

2. **The jest-dom matcher set-up is lost after a fresh retry (code).** `setUpJestDomMatchers` runs only inside `domPreloadForTest`, which `workTask` calls only on a `finish` (red or green) and on the turn-cap finish (`server/src/jobs/jobs.ts:3622`, `:3646`, `:3712`). A fresh retry resets the worktree to the red commit, which does not hold the matcher preload. `restoreAllowedPackages` → `setUpAfterInstall` (`jobs.ts:4058`) sets up only the happy-dom preload for `@testing-library/*`, not the jest-dom matchers. So in the green stage after the reset, the worker's own `check unit` and `check command` runs had no `toHaveTextContent`. Test 1, which passed before the reset, failed after it, and the worker spent its turns on an error it could not fix inside its allowed files.

Fault 1 is what made the task impossible. Fault 2 made the retry worse and hid how close it was (one test passing became zero).

## Proposed fix

Code fixes, no prompt change:

1. **Put the test set-up back at the start of every attempt (code, `server/src/jobs/jobs.ts`, `workTask`).** When `redTest` is restored after a reset (around `jobs.ts:3358`), or `ctx.restorePackages` is true, call `this.domPreloadForTest(job, index, worktree, testFile)` right after `restoreAllowedPackages`, and add its files to `manifestFiles`. This puts back the happy-dom preload, the jest-dom matcher preload and the types before the worker's first unit check. To be safe, also run it before a worker `check unit` / test `check command` in the green stage (it does nothing when already set). Test: a fresh retry of a green-stage task whose protected test uses `toHaveTextContent` gets `test/jest-dom.ts` and the `bunfig.toml` preload back before the first worker turn, and the unit check does not report "toHaveTextContent is not a function".

2. **Refuse, at red, a test that reads a React root synchronously (code, red-stage check `checkRed`, with a detector next to `needsDomTestPreload` in `server/src/jobs/domTestPreload.ts`).** If the test file calls `createRoot(...)` then `.render(` and the call is not inside `act(` (and the file has no `await`/`waitFor`/`findBy` after it), fail the red stage with a fixed, mechanical message: "`root.render` in React 18 is asynchronous; wrap it in `act(() => root.render(...))` imported from `react`, or use Testing Library's `render`." Better still, auto-correct: rewrite `root.render(X);` to `act(() => { root.render(X); });` and add `import { act } from "react";`, then record the change the way `pathsCorrected` / `endingsCorrected` already are. Tests: a red test with a bare `createRoot(div).render(<App />)` followed by an `innerHTML` assertion gets corrected (or refused); one already inside `act(` is left alone.

Fix 2 removes the failure class that made this task impossible. Fix 1 stops a fresh retry from breaking a test that was already passing.
