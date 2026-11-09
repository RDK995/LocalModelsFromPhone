# Diagnosis: e2e-front-end-screen, run 2026-11-09T02-15-53-178Z-3xz2oe

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

Job 4f8ed6f5 (task 1: create `index.html`, test file `index.test.ts`, rule `red_green`).

1. Red stage, attempt 3 (02:31:54): the worker wrote an `index.test.ts` that starts with
   `import { test, expect } from 'bun:test';` and then calls `describe('index.html', ...)` without importing `describe`.
   `bun test index.test.ts` crashed while loading the file:
   `# Unhandled error between tests` / `ReferenceError: describe is not defined` / `0 pass 1 fail 1 error`.
   The server's red check recorded this as "index.test.ts fails as expected" and then **protected** the file
   (`job.protected_tests` now holds its sha256).
2. Green stage: every unit check failed with the same `ReferenceError` — no test ever ran, so nothing in `index.html`
   could make it pass, and the worker was not allowed to change the protected test file.
3. The task split (02:32:42) kept the same test file; the sub-task's red stage again accepted the same crash as
   "fails as expected" (02:32:56).
4. The worker tried to get around it by asking for an npm package called `bunfig.toml@0.0.0` (not a real package;
   install failed with a 404), then hit the same error three times (`loop_guard: same_error`) and asked a
   `task_question` ("bun:test does not support describe ... which approach?"). The runner does not answer task
   questions, so the run stopped there with the job `waiting_for_you`.

## Why

The first mistake is the model's answer: it used `describe` without importing it from `bun:test`. But the reason the
job could not recover is in the code. `checkRedStage` in `server/src/jobs/taskRedGreen.ts` treats **any** non-zero exit
of the unit test command as a good red ("the test fails because the code is not written yet"). It does not tell apart
"the tests ran and their assertions failed" from "the test file itself is broken and crashed before any test ran".
Once red is accepted, `jobs.ts` (around line 3474) locks the test file, so a broken test turns into a dead end: the
green stage can never pass, and the worker is not allowed to fix the real fault. Lint and typecheck both passed on the
broken file, so nothing else caught it.

## Proposed fix

Code fix (deterministic), in two parts:

1. **Validate the red failure** in `checkRedStage` (`server/src/jobs/taskRedGreen.ts`): after the unit run exits
   non-zero, reject the red stage when the output shows the test file broke on its own instead of failing on
   behaviour. For bun this is the `# Unhandled error between tests` block, or a `ReferenceError` / `SyntaxError` /
   `TypeError` thrown at the test file's top level, with `0 pass` (for pytest: `error during collection` caused by a
   `NameError` / `SyntaxError` inside the test file). A missing module the task is meant to create (`Cannot find
   module` / `ModuleNotFoundError` for a task file) stays a valid red. On rejection return `ok: false` with the output
   and a plain reason such as "Red stage: index.test.ts crashed before any test ran (ReferenceError: describe is not
   defined). Fix the test file so its tests run and fail on the missing code." The test file is then not protected, so
   the worker can fix it on the next attempt. Add a unit test in the red/green tests with this exact bun output.
2. **Auto-correct the common case** before the red unit run: when a TypeScript test file imports from `bun:test` and
   calls `describe`, `it`, `beforeEach`, `afterEach`, `beforeAll`, `afterAll`, `mock` or `spyOn` without importing them,
   add those names to the existing `bun:test` import (a small pure helper with its own test), and record an event.
   This removes this failure class without any model turn.

Part 1 alone is enough to stop the dead end; part 2 saves the retry. No prompt change is needed.
