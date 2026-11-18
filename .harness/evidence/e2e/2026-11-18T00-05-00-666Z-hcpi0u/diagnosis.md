# Diagnosis: e2e-list-screen run 2026-11-18T00-05-00-666Z-hcpi0u

## Where it went wrong

Job 1 of 3 ("ListItem row component", job 7409ab87) built and checked its one task cleanly: red passed (module missing), green passed, and every per-task check passed, including `bun test src/ListItem.test.tsx` (3 pass, 0 fail) and both scenarios. Then the job's final checks ran the whole project's tests with plain `bun test` (`final_unit`, 00:48:10.914Z) and it failed: "Ran 4 tests across 3 files", 2 pass, 2 fail. Both failures are in `src/ListItem.test.tsx` with `TestingLibraryElementError: Found multiple elements with the role "button"`. The page dump shows two, then three, copies of the rendered ListItem on the page at once. The job became stuck, and the feature paused. The owner's real server stayed idle for the whole run (report.md), so this is not a busy-server stall.

## Why

The cause is the code's test setup, not the model's answer. The model's test file is ordinary and correct: each test renders one `<ListItem>` and calls `screen.getByRole('button')`. That only works if the page is cleared after each test.

Nothing clears it reliably under bun:
- The DOM preload the server and the screen kit lay down (`test/happydom.ts`, `DOM_TEST_PRELOAD_SOURCE` in `server/src/jobs/domTestPreload.ts`) only calls `GlobalRegistrator.register()`. It never unmounts rendered components between tests.
- `@testing-library/react` clears the page itself only by registering a global `afterEach(cleanup)` when the module is first loaded. Under `bun test` with several files, the module is loaded once and cached, so that `afterEach` is tied to the first test file that imported it. Here that is the screen kit's own `src/App.test.tsx`. Later files, such as `src/ListItem.test.tsx`, get no cleanup, and each render piles onto the same page.
- Run alone, `src/ListItem.test.tsx` is the first file to import the library, so it does get the cleanup. That is why every per-task `unit` check passed and the problem only showed at `final_unit`, the first time the whole suite ran together.

So any React job's tests that render more than once and use a single-element query (`getByRole`, `getByText`) will fail the final check once the kit's `App.test.tsx` (or any other rendering test file) sorts before them. Rewording prompts would not remove this.

## Proposed fix

Code fix: make cleanup between tests part of the server-owned test setup, so it never depends on file order.

1. Add a second server-owned preload, for example `test/rtl-cleanup.ts`, with the source
   `import { afterEach } from "bun:test"; import { cleanup } from "@testing-library/react"; afterEach(() => { cleanup(); });`.
   Put it in bunfig.toml's `[test] preload` right after the happydom entry, using the same `PreloadSpec` / `after` mechanism `setJestDomPreload` already uses in `server/src/jobs/domTestPreload.ts`. Set it whenever `@testing-library/react` is in the worktree's package.json, or whenever the DOM preload is set and a test imports `@testing-library/react`. A preload's `afterEach` applies to every test file, so all files get cleaned up no matter which one loaded the library first.
2. Add this file to the screen kit's laid files (the kit's bunfig.toml preload list and its files, via `screenKitLay.ts` and the kit folder). Also add it to the server-files lists in `server/src/jobs/jobs.ts`, the ones that already list `bunfig.toml`, `DOM_TEST_PRELOAD_FILE`, `JEST_DOM_PRELOAD_FILE` and `JEST_DOM_TYPES_FILE`, so the file guard and the "other changed files" checks treat it as the server's own file.
3. Make the per-task `unit` check catch this earlier: when a task's test file renders, also run the full `bun test` at the task's green check. Then a suite-only failure goes back to the worker during the task instead of making the job stuck at final checks. This is a safety net, not a replacement for step 1.
4. Add a test for each step: a two-file fixture where the first file renders and the second renders twice and uses `getByRole`. It should pass under `bun test` after the change, and it fails today.
