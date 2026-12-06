# Diagnosis: run 2026-11-11T03-20-52-773Z-66jqk4 (e2e-front-end-screen)

## Where it went wrong

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

The feature questions, scenarios, feature plan and frozen checks all went through. The first job ("Create the App component", job f85b01c3) stopped in its first task, at the green step. The protected red test `src/App.test.tsx` calls jest-dom matchers (`toBeInTheDocument()`, `toHaveValue()`), and the first version also called `jest.spyOn(...)`. Every green run of `bun test src/App.test.tsx` failed the same way:

- `TypeError: expect(...).toBeInTheDocument is not a function` (and `toHaveValue is not a function`)
- `ReferenceError: jest is not defined` (first version of the test)

The worker could not fix this inside `src/App.tsx`. It asked for package after package (`@testing-library/jest-dom` 6.1.5, then 6.5.0, `@types/jest`, `@testing-library/react` 16.1.0, even `jest` 29.7.0). All were allowed and installed, and none changed the result. The task was split in two, the red test was rewritten (attempt 4: `describe`/`it`, still jest-dom matchers), and the same error came back three times. The `loop_guard` (`same_error`) fired at 03:37:50 and the job asked a `task_question` ("How would you like to proceed with the failing task?"), which the runner does not answer. The run stopped there.

## Why

The cause is in the code, not in the app the model wrote.

1. **jest-dom matchers are never registered at run time.** When a test draws a screen, the server writes the preload `test/happydom.ts` (`DOM_TEST_PRELOAD_SOURCE` in `server/src/jobs/domTestPreload.ts`). It only calls `GlobalRegistrator.register()`. For jest-dom, `setJestDomTypes` (FR188) adds only the *types* (`src/jest-dom.d.ts`), so the type checker accepts `toBeInTheDocument()`. But nothing ever calls `expect.extend(matchers)` from `@testing-library/jest-dom/matchers`. So under `bun test` the matchers do not exist, whatever is installed. Even `import "@testing-library/jest-dom"` in the test file does not add them to `bun:test`'s `expect`. And the attempt-4 test uses the matchers without importing jest-dom at all, so the jest-dom step (`needsJestDomTypes`) did not even start (the only event was "imports a library that draws a screen").
2. **`jest` is not in the list of names the server adds to the import.** `BUN_TEST_NAMES` in `server/src/jobs/redCrash.ts` lists `describe`, `it`, `test`, `expect`, hooks, `mock` and `spyOn`, but not `jest`. `bun:test` exports `jest`, but it is not a global. So `jest.spyOn` gave `jest is not defined`, and the red step's import fixer (it added `describe` here) never added `jest`.
3. **The red step let through a test that can never pass for setup reasons.** Red only checks that the test fails. Here it failed with "Cannot find module" (the app file was not there yet), which is a fine red failure. So the missing matcher setup only showed up at green, where the worker cannot touch the protected test or the preload. Everything the model could do after that (more packages, another split) was wasted effort.

The model's choices (jest-style matchers and `jest.spyOn` in a Bun test) set this off. But they are a common, predictable pattern, and the server already claims to support jest-dom. The gap is the missing run-time registration in the server's setup.

## Proposed fix

Code fix, deterministic, in `server/src/jobs/domTestPreload.ts`, `server/src/jobs/redCrash.ts` and the call site in `server/src/jobs/jobs.ts` (`domPreloadForTest`):

1. **Register jest-dom matchers at run time.** Detect jest-dom use by import *or* by matcher name in the test source (`toBeInTheDocument`, `toHaveValue`, `toHaveTextContent`, `toBeVisible`, `toBeDisabled`, `toHaveAttribute`, … — the jest-dom matcher list, ignoring comments and strings with the existing tokenizer). When found, (a) install `@testing-library/jest-dom` pinned through the same install runner used for happy-dom, if `package.json` does not list it, and (b) write a second preload, e.g. `test/jest-dom.ts`, with `import { expect } from "bun:test"; import * as matchers from "@testing-library/jest-dom/matchers"; expect.extend(matchers);`, added to the bunfig `[test] preload` list after `./test/happydom.ts`. Also write the types file (`setJestDomTypes`) in the same case, not only when the import is present. Tests: a red test that uses `toBeInTheDocument()` with no jest-dom import gets the preload and the package, and a minimal App then passes `bun test`.
2. **Add `jest` to `BUN_TEST_NAMES`**, so a test that calls `jest.spyOn` / `jest.fn` gets `jest` added to its `bun:test` import at red (and gets it moved from `@jest/globals`). Test: a red test using `jest.spyOn(console, "log")` without an import comes out with `import { …, jest } from "bun:test"`.
3. Optional backstop: after these setups, the red-step check could try loading the test file with only the app imports stubbed. That would catch "matcher is not a function" before green. Items 1 and 2 are enough for this run.

No prompt change is needed. The failure class goes away in code.

Side note, not the cause of this stop: the plan step listed `console.log` as a file for task 1/2 (event `plan_files_added`, "console.log added to task 2"). That is a phrase from the goal mistaken for a file name. The filename auto-fix should accept only names that look like paths in the project (a directory part or a known source extension), not `object.method` tokens.
