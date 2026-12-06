# Diagnosis: run 2026-11-09T20-40-12-856Z-44zbdm (e2e-front-end-screen)

## Where it went wrong

The owner's real server stayed idle the whole run, so this is not a busy-server stall.

The first job (4b3f4261, setting up React) finished. The second job (eaf552a4, "add src/App.tsx with an h1, an input and a submit button") stopped in task 1:

1. Red stage, attempt 3: the worker wrote `src/App.test.tsx` using `@testing-library/react` and `@testing-library/user-event` (both allowed and installed). `bun test src/App.test.tsx` failed with `Cannot find module './App'`. The red gate counted that as the right kind of failure, passed it at 21:05:12, and locked the test file.
2. Green stage: the worker wrote `src/App.tsx`. The unit check `bun test src/App.test.tsx` failed in both tests with `ReferenceError: document is not defined` (inside `@testing-library/react` `render`) and `undefined is not an object (evaluating 'document[isPrepared]')` (inside `user-event` `setup`). Nothing was wrong with the component. The test run has no page (no DOM).
3. The worker said this itself in its finish summary ("the testing environment (Bun) does not provide a global `document` ... Since I cannot modify other files"). It then asked for `jsdom@24.0.0`, `happy-dom@12.10.3`, `@testing-library/jest-dom@6.1.4`, `@types/testing-library__jest-dom@6.0.0` and the package that does not exist, `@types/jest-dom` (404). All but the last installed, but nothing registers a DOM for `bun test`, so the same error came back at 21:05:50.
4. The task split failed twice (the planner named a scenario that was not approved, "App clears the input on submit", and left out `test_file`). The worker then raised a `task_question` ("testing environment lacks a DOM. How should we proceed?"). The runner does not answer task questions, so the run failed at 21:06:06.

## Why

The cause is in the code, not the model's answer. The worker's test and component were both reasonable.

The server already knows that React checks need a simulated page. For the check menu's open/type/click steps, `server/src/jobs/interactionDeps.ts` and `jobs.ts` (about lines 2352-2380, M63zzu) add `happy-dom` and `@happy-dom/global-registrator` before the red gate. That covers only the cucumber feature checks. The task's unit test runs as plain `bun test <file>`, with no preload that registers a global `document`, and the server sets up nothing for it. In a Bun TypeScript project, a unit test that uses `@testing-library/*` (or anything else that renders React into `document`) therefore can never pass. The task's file list (`src/App.tsx`), the locked test file and the worker's actions give no way to add a `bunfig.toml` preload. Installing more packages cannot fix it either, because a package does nothing until a preload registers it. The task was stuck from the moment the red test was locked.

A second, smaller gap: the red gate locked the test after it failed only on `Cannot find module './App'`. It did not first check that the test could run at all once the module existed. So a test that could never go green got locked in.

## Proposed fix

Code fix (deterministic). Give `bun test` a page whenever a TypeScript job's unit tests need one, the same way `setTsconfigForReact` already sets up `tsconfig.json` for React:

1. In `server/src/jobs` (next to `interactionDeps.ts` / `reactTsconfig.ts`), add a pure helper, e.g. `setDomTestPreload(worktree)`. If it is missing, it writes a small preload file (e.g. `test/happydom.ts`: `import { GlobalRegistrator } from "@happy-dom/global-registrator"; GlobalRegistrator.register();`). It then adds or merges `[test] preload = ["./test/happydom.ts"]` into `bunfig.toml`. It returns set / already-set / not-set with a reason, like `ReactTsconfigResult`.
2. Trigger it in `jobs.ts` in two cases. First, when an allowed npm install is `react-dom` or any `@testing-library/*` package in a TypeScript project (the same branch as the FR162 tsconfig step, around line 3454). Second, before the red gate runs on a test file that imports `@testing-library/*` or `react-dom`. In both cases, install `happy-dom` and `@happy-dom/global-registrator` pinned to `HAPPY_DOM_VERSION` (reuse `interactionDepsArgv` when `listsInteractionDeps` is false). Add `bunfig.toml`, the preload file and the manifest files to the task's committable files (`manifestFiles`), log an event (e.g. `dom_test_preload_set`), and add one line to the worker feedback.
3. Tests: a fixture with a Bun TypeScript project and a red test that uses `@testing-library/react` `render`. After the helper runs, `bun test` gets past `document is not defined`. Running the helper twice changes nothing. An existing `bunfig.toml` keeps its other settings.

Optional extra guard in the red gate. If the red test's failure output contains `document is not defined` / `window is not defined`, the gate turns the red down with a plain reason instead of locking it. That stops a test that can never pass from being locked, even in project shapes the preload does not cover.

No prompt change is proposed. The failure class goes away in code.
