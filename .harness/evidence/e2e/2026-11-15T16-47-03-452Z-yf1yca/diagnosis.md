# Diagnosis: run 2026-11-15T16-47-03-452Z-yf1yca (e2e-front-end-screen)

## Where it went wrong

Job 1 ("Create HTML structure"), task 1, at the red stage. The task's red/green test file was `src/index.test.ts`. The model wrote it with a Jest-style failure message as a second argument to every matcher, e.g. `expect(existsSync(htmlPath)).toBe(true, "src/index.html should exist")`. In bun's types `toBe` takes one argument, so `tsc --noEmit` reports `TS2554: Expected 1 arguments, but got 2` on lines 7, 14, 19, 24 and 29.

The per-edit check did show the model this typecheck error (model call at 17:21:54: "The typecheck check of src/index.test.ts failed ... The edit stays applied; fix it."). The model read files, ran commands and then sent `finish` without changing the test. The red check (17:22:37) only linted the test (`bunx biome lint src/index.test.ts`, exit 0) and ran it (`bun test`, fails because `src/index.html` is missing). It accepted the test ("src/index.test.ts fails as expected") and locked it as a protected test.

From then on the green stage could not pass. The page was written, the unit test passed (4/4) and both scenarios passed (2/2), but every finish failed the `typecheck` check on the protected test file. That file can no longer be edited. The retries (same conversation, fresh conversation, split: no usable split, task question, retry) all hit the same five lines, until the attempt cap (5) made the job stuck and paused the feature at 17:27:58. Nothing the green worker could change in its allowed files (`src/index.html`, `package.json`, `index.html`) could fix it. The task question was also misleading. It said "the implementation only accepts 1 argument", but the one-argument signature is bun's `toBe`, not the job's code. So option 0 ("update the implementation") could not work.

The owner's real server stayed idle during the run, so this is not a busy-server stall.

## Why

There are two parts. The model's answer started it, and a gap in the code made it fatal.

- Model: the coder model wrote invalid TypeScript in the test (a message argument to `toBe`) and finished the red stage even after the edit feedback reported the typecheck error.
- Code: `checkRedStage` (`server/src/jobs/taskRedGreen.ts`, around lines 100-175) runs only the content checks, the one-file lint and the unit run before it accepts a red test. It never typechecks the test file. The FR213 typecheck handling (`filterRedTypecheck` in `server/src/jobs/redEditCheck.ts`, used by `runFileChecks` in `workerActions.ts`) is only edit-time feedback and does not gate the finish. So a test with its own type errors, which have nothing to do with the code not existing yet, gets protected. Then the green stage's project typecheck fails on a file nobody may change, which is a dead end by construction.

## Proposed fix

A code fix, in two parts:

1. **Gate (removes the failure class):** in `checkRedStage`, after the lint and before the unit run, run the project's one-file typecheck (`typecheck_file`, same template rules as `runFileChecks`) on the test file. Pass its output through the existing `filterRedTypecheck` / `RedEditHandled` logic so the lines the red check already handles do not count: bun:test names it adds, bun globals, rewritten specifiers, and imports of task code files the green stage will write (missing-module errors for not-yet-written code). If any typecheck line naming the test file remains, turn the red down with a new rule reason (e.g. `typecheck-failed`: "Red stage: the typecheck of src/index.test.ts failed ...; fix the type errors in the test file") and the remaining lines. Do not protect the test. The worker stays in the red stage and can still edit the test. Register the rule in `redRules.ts` like `lint-failed`.
2. **Auto-correct (this exact pattern):** add a deterministic repair to the red content check (next to the existing import/path/ending corrections): for bun:test matchers that take exactly one argument (`toBe`, `toEqual`, `toStrictEqual`, `toContain`, `toMatch`, `toHaveLength`, ...), when a call has a second string-literal argument, drop that argument (optionally keep it as a trailing `// message` comment), record it as a `red_test_paths_corrected`-style event, and tell the model in the red-held feedback. This turns the commonest Jest-ism into a non-event instead of a send-back.

Also consider, as a follow-up: when a protected test file itself is what fails the green typecheck, the green ladder (retry, fresh retry, split, task question) cannot help. Detect that case (every failing typecheck line names only the protected test file) and send the task back to the red stage at once, instead of burning all 5 attempts and asking a question whose options cannot work.

Tests to add: a red test using `toBe(x, "msg")` is auto-corrected and accepted. A red test with some other type error in the test itself is turned down with the typecheck reason and is not protected. A red test whose only typecheck errors are a missing import of a task file still passes red.
