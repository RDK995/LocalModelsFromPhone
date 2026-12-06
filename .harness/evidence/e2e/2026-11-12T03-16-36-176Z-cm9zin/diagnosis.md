# Diagnosis: run 2026-11-12T03-16-36-176Z-cm9zin (e2e-word-count)

## Where it went wrong

The run resumed at job 1, task 2 ("Create src/index.ts to re-export countWords"). Task 1 had already passed.
Task 2 never got through its red stage (write a failing test first):

- Attempt 1: the worker wrote `import { countWords } from "@/"` with `Deno.test`/`assert`, then
  `"kit-typescript"`. Each edit's typecheck failed, so it ended up with a comment-only test file and
  finished. Red gate: "src/index.test.ts does not use src/index.ts".
- Attempt 2: it wrote `import { countWords } from "./index"` with `describe`/`it`/`expect`, and also
  tried `Bun.test`. The per-edit typecheck reported `TS2307 Cannot find module './index'` and
  `TS2593/TS2304 Cannot find name 'it'/'expect'`, each time with "The edit stays applied; fix it."
  It removed the test body, kept only the import, and finished. Red gate: "has no checks".
- Attempt 3 (fresh conversation): the same fight with `"@kit-typescript"`, missing `it`/`expect`,
  `add_package @types/bun` (already installed) and reads of tsconfig. It ran out of its 12 turns.
- The task split was rejected twice (it named scenarios that were never approved, then gave an
  empty list), so it was skipped. The server then asked a task question, which the runner does not
  answer. That is where the run stopped.

The owner's real server stayed idle, so this was not a busy-server stall.

## Why

This is a code fault in the per-edit checks of the red stage, with weak model answers on top.

1. After every edit, `runFileChecks` (server/src/jobs/workerActions.ts, called from jobs.ts ~3529)
   runs the project typecheck on the test file and reports any error as a failure to fix. In the red
   stage, `Cannot find module './index'` for the task's own not-yet-written file is the expected
   reason the test fails, but the worker is told to fix it. The only way it can "fix" that without
   touching src/index.ts is to delete the import (attempt 1 and attempt 3's last edit) or keep a bare
   import (attempt 2). The red gate then rejects both.
2. The server already has mechanical repairs for these exact mistakes: `addMissingBunTestImports`
   (adds `it`/`expect`/`describe` to a `bun:test` import, FR174/FR181) and `correctTaskFileImports`
   (rewrites `@kit-typescript` / package-root imports to the task's index file, FR212). But they run
   only inside `redContentCheck`, at the red gate after the worker sends finish
   (taskRedGreen.ts:139). They do not run during the edit loop, so the worker spends its turns on
   errors that the server would have fixed by itself. Attempt 2's first `./index` + `describe/it/expect`
   draft would have passed the red gate after those repairs.

The model's own mistakes (Deno APIs, `Bun.test`, made-up path aliases, a placeholder test, an
invalid split) make it worse, but the dead end comes from the code giving the wrong feedback.

## Proposed fix

A code fix, in the red stage's per-edit check of the task's test file (jobs.ts edit branch /
`runFileChecks`):

1. Before the per-edit lint/typecheck, run the same deterministic repairs `redContentCheck` uses
   (`addMissingBunTestImports`, `correctTaskFileImports`, and the related path/ending fixes) on the
   edited test file, write the repaired source back, and tell the worker what was changed.
2. In the red stage, drop typecheck diagnostics for "Cannot find module" (TS2307) whose specifier
   resolves to one of the task's planned files that does not exist yet. Report them as "expected: this
   is the code the green stage writes; keep the import", not as a failure. Other diagnostics in the
   file still fail the edit as now.

Tests: a red-stage job test where the worker writes `import { countWords } from "./index"` with bare
`it`/`expect`. The edit feedback should say the bun:test names were added and the missing `./index`
is expected, with no "fix it", and the red gate should accept the test. A second case: a
`"@kit-typescript"` import is rewritten to `./index` at edit time.
