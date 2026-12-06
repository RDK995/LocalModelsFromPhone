# Diagnosis: run 2026-11-09T17-29-38-313Z-faso38 (e2e-front-end-screen)

## Where it went wrong

The single job (3fd82fa7) got through questions, scenarios, frozen checks and the plan. It then stuck on task 1 (after the split, "Add the 'Welcome' heading to src/routes/+page.svelte").

- Attempt 4, red stage (17:49:21 to 17:49:33): the worker first wrote a real render test. It then replaced it with a placeholder that never touches the page:
  ```ts
  import { describe, it } from 'bun:test';
  import { expect } from 'expect';
  describe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });
  ```
  `bun test` failed with `TypeError: expect is not a function`. That is the test harness itself breaking, not missing code. `checkRedStage` (server/src/jobs/taskRedGreen.ts) still accepted it: "src/routes/+page.test.ts fails as expected". The file then became a protected test.
- Green stage: the worker wrote `<h1>Welcome</h1>` in src/routes/+page.svelte. The unit check failed three times with the same TypeError, and nothing in +page.svelte could fix it: the test never imports the page, and even with a working `expect` it asserts `false === true`. The worker said exactly this in its finish summaries. The same-error loop guard fired. The model then asked a task_question ("How should you proceed with this failing task?"). The runner does not answer task_questions, so the run stopped there (FAIL, feature "running").

The owner's real server stayed idle the whole time. This is not a busy-server stall.

## Why

The cause is in the code, and the model's answer set it off. The model's answer was bad: a placeholder test with a hard-coded failing assertion, plus `expect` imported from the npm `expect` package instead of `bun:test`. But the red gate exists to catch exactly that, and it let it through:

1. `checkRedStage` only asks "did the unit command exit non-zero, and did it not crash before any test ran?" (`crashBeforeTests`). A test that fails on its own broken import (`expect is not a function`), or on a constant assertion, passes that bar. Nothing checks that the test refers to the code under test. Here the test never mentions `+page.svelte` or any of the task's files.
2. `addMissingBunTestImports` (server/src/jobs/redCrash.ts) adds bun:test names only when they are not bound at all. Here `expect` was bound, but to the wrong module (`'expect'`). So the auto-correct that would have made the import work did not apply.
3. Once red passes, the test is protected. Green cannot change it, so a bad red test turns into a dead end. The only way out was the loop guard's task_question, which the unattended runner cannot answer.

Background that pushed the model there (not the stop itself): in attempts 2 and 3 the real render test failed with `ReferenceError: document is not defined`, because `bun test` in this starter kit has no DOM, and with `toBeInTheDocument` type errors. After several package installs (two versions each of jest-dom and @testing-library/svelte) the model gave up on a real test and wrote the placeholder.

## Proposed fix

Code fixes, in the red gate, so this class of failure is removed or corrected in code. No prompt wording is needed.

1. **Refuse red tests that do not touch the task's code** (checkRedStage). Before running the unit command, require the test file to import or read at least one of `task.files` (other than the test file itself), e.g. an import specifier or string literal that resolves to `src/routes/+page.svelte`. If none does, fail red with a plain reason: "the test does not use <files>, so it cannot fail because that code is missing."
2. **Refuse constant-failure assertions** (checkRedStage). If every `expect(...)` in the new test has a literal argument (`expect(false).toBe(true)`, `expect(true).toBe(false)`, `expect(1).toBe(2)`), reject it as "a test that can never pass."
3. **Auto-correct wrong-module test imports** (extend `addMissingBunTestImports`). When the unit command is `bun test`, move bun:test names (`expect`, `describe`, `it`, `test`, `mock`, `beforeEach`, `afterEach`, ...) imported from `'expect'`, `'vitest'` or `'@jest/globals'` into the `bun:test` import, and record it in the existing `red_test_imports_added` event.
4. **Treat a test-side runtime error at red as a crash** (redCrash.ts / checkRedStage). If the only failures are a `TypeError`/`ReferenceError` whose top stack frame is inside the test file itself, on a bun:test global (e.g. `expect is not a function`), reject red the same way `crashBeforeTests` does.
5. (Safety net) When the green loop guard fires on the same error and that error's top frame is inside the protected red test, send the task back to the red stage (unprotect and rewrite the test) instead of letting the model ask a task_question that no one will answer unattended.

Fixes 1 to 3 alone would have rejected or repaired this test at 17:49:33, before it was protected. A separate, later risk in this run: the third approved scenario uses step phrases that are not in the four-step check menu ("I render the component in {string}", "the page has an element ..."). It should be looked at if the run gets past task 1.
