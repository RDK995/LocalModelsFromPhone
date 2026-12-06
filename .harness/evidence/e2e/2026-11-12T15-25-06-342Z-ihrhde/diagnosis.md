# Diagnosis: run 2026-11-12T15-25-06-342Z-ihrhde (e2e-word-count, job 1 of 3)

The owner's real server stayed idle for the whole run, so this is an app failure, not a busy-server stall.

## Where it went wrong

The questions, scenarios, feature plan and job plan all went through. The fault is in the task stage of job 933708ab, task 1 ("implement countWords in src/word-count.ts, with src/word-count.test.ts").

1. Red stage passed. The model wrote `src/word-count.test.ts` using `describe`, `it` and `expect` **with no `bun:test` import at all** (its only import is `./word-count`).
2. Green stage: `countWords` was correct and `bun test` passed (4 of 4) on every attempt, and the scenarios passed too (15:53:53, 3 of 3). But the project typecheck (`bun run typecheck` = `tsc --noEmit`) failed four times with `TS2593/TS2304 Cannot find name 'describe' / 'it' / 'expect'` in the test file. Asking for and installing `@types/bun` changed nothing, because it was already there.
3. After attempt 3 the ladder split the task (15:54:46) into (a) "update package.json for test-runner types", which kept **all three scenarios** as its checks, and (b) "write countWords + its test". The split reset the worktree to the last commit, which deleted the working `src/word-count.ts` and the test file.
4. Sub-task (a) can only touch `package.json`, but it is checked against the scenarios that call `countWords` in `src/word-count.ts`. That file only comes with sub-task (b), so the scenarios check failed 4 times in a row (`resultNow`, ken-menu.steps.ts:375, file missing). The loop guard stopped it (`same_error`), and the job went to a `task_question` (15:56:35). The runner does not answer that, so the run ended FAIL.

## Why

Two code faults. The model's code was fine.

1. **A test with no `bun:test` import is never repaired, so the whole-project typecheck fails.** `addCalledBunTestNames` in `server/src/jobs/redCrash.ts` (called through `addMissingBunTestImports` from `redContentCheck`) only adds missing names when the file already has exactly one named `bun:test` import (`if (namedImports.length !== 1) return unchanged;`). When the file has no `bun:test` import, nothing is added. The red stage then deliberately ignores these errors: `redEditRepairs` in `redEditCheck.ts` sets `globalsSupplied` ("bun test supplies them at run time", owner Option A 2026-11-12), and `filterRedTypecheck` drops those lines. So red accepts the test. But the green stage's real `tsc --noEmit` has no such filter and fails on the same globals, every attempt, whatever the worker does to `src/word-count.ts`. The worker cannot fix this: the test file is protected after red, and the types package was already installed.
2. **The split gives a scenario check to a sub-task that cannot make it pass.** In `planAccept.ts` (split mode, around line 213) and `jobs.ts` (split at ~3089), every sub-task may list any of the parent's scenarios, and each listed scenario is run as that sub-task's check. Here the first sub-task only owns `package.json`, but it carries scenarios whose When step calls `countWords` in `src/word-count.ts`, which belongs to the second sub-task. After the split's worktree reset, sub-task 1 could never pass. Hitting the same error 3 times was certain, and so was the question that stopped the run.

Fault 1 caused the retries and the split. Fault 2 turned the split into a dead end and is what actually stopped the run.

## Proposed fix

Code fixes, both deterministic:

1. **Add the `bun:test` import when there is none** (`redCrash.ts`, `addCalledBunTestNames`). When the file has zero named `bun:test` imports and calls any `BUN_TEST_NAMES` (same call-detection rule and the same "not bound or declared" filter as now), insert one new line `import { <names> } from "bun:test";` at the top of the file (after any leading comment or shebang), and report the names in `importsAdded`. A file with two or more such imports stays unchanged, as now. With that done, `redEditRepairs` gets those names via `namesAdded`, and `globalsSupplied` becomes empty for this case. The written test then typechecks in green. Unit tests: (a) a test with only `import { countWords } from "./word-count"` that calls describe/it/expect gets `import { describe, it, expect } from "bun:test";` added, and its tsc passes; (b) a file with an existing named import behaves exactly as before; (c) a file that declares its own `describe` is not changed.
2. **Check each scenario only where it can pass** (split acceptance in `planAccept.ts`, split mode). After the split is accepted, a scenario that more than one sub-task names stays only on the **last** sub-task that names it. That is the one that runs after all the code exists. Earlier sub-tasks drop it. If that leaves a sub-task with no scenarios, it runs with the project's own unit tests, the same as when a split task has no test file today. Also: if a sub-task's scenarios call a file (a `{string}` arg that is one of the parent's files) that only a *later* sub-task owns, move that scenario to that later sub-task. Record a `plan_scenarios_moved` event. Unit test: replay this run's split reply. Sub-task 1 (`package.json` only) ends up with no scenarios, and sub-task 2 keeps all three.

Fix 1 alone would most likely have let this run pass at green attempt 1. Fix 2 stops any future split from creating a sub-task that cannot pass.
