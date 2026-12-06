# Diagnosis: e2e-front-end-screen run 2026-11-09T18-33-53-308Z-tbjuyo

## Where it went wrong

The run stopped in the first job's first task (job ab1b6ec1, task 1). The owner's real server stayed idle the whole run, so this is not a busy-server stall.

- The plan split the job into three tasks. Task 1 could change only `package.json` and `index.html`. Task 2 owned `vite.config.ts`. Task 3 owned `src/main.tsx`. But task 1's goal text still said "create the entry point files (index.html, vite.config.ts, src/main.tsx)".
- In the red stage the worker wrote `package.test.ts` with six tests. Two of them read `vite.config.ts` and `src/main.tsx`, which are files task 1 is not allowed to touch. The red gate accepted the test ("package.test.ts fails as expected") and protected it.
- In the green stage the worker fixed `package.json` and `index.html`, so 4 of 6 tests passed. Every edit it tried on `vite.config.ts` and `src/main.tsx` was refused as outside the task's files (the `invalid` worker calls at 18:54:06, 18:54:40, 18:54:43, 18:54:51 and later). The two remaining tests could never pass.
- After that came a retry with the failure output, then a fresh retry, then a loop-guard stop ("went back and forth between two steps for 6 turns"). The split was skipped because the planner gave no usable split in 2 tries. The job then asked the owner a task question ("How would you like to proceed with this failing task?"). The runner does not answer that kind of question, so the run failed.

## Why

The cause is in the code. The model's answer made it happen, but the code let it through. The red gate checks that a red test uses the task's code (FR181 (1), `testUsesTaskFiles` in `server/src/jobs/redTestShape.ts`) and that it does not check only fixed values (FR181 (2)). Nothing checks that the test depends **only** on files this task may create or that already exist. So a red test that reads files from a later task (`vite.config.ts` in task 2, `src/main.tsx` in task 3) passes the red gate and gets protected. That locks the task into a state no green stage can satisfy. Every later step (retry, fresh retry, split, task question) was spent on a task that could not be done.

There is a second cause: the plan's goal text for task 1 named files that went to other tasks. That is what led the worker to test them. But the main, mechanical failure is that the red gate let through a test that could never pass.

## Proposed fix

Code fix, in the red gate (`server/src/jobs/redTestShape.ts`, called from the red-stage check in `server/src/jobs/jobs.ts` near the `red_passed` step):

1. Add a pure helper, for example `outOfTaskPaths(testFile, source, taskFiles, worktree)`. It collects the string literals in the test that resolve to a repo path, using the same literal scan and `resolveSpecifier` that `testUsesTaskFiles` already uses, and also the arguments of `readFileSync`/`existsSync`-style calls. It returns the paths that are neither in the task's `files` nor already in the worktree at the task's start commit. Package names and URLs do not count as paths: count only literals that look like files (they contain `/` or have a file extension) and are not bare package specifiers.
2. If that list is not empty, turn the red test down before it is protected. The reason should name the files and the task that owns them where known, for example: "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create (they belong to tasks 2 and 3). Test only this task's files: package.json, index.html." The worker then rewrites the test inside its own attempt, the same way the FR181 (1)/(2) rejections work.
3. Add a small plan-time fix as well: when a task's `goal` names a file path that is listed in another task's `files`, either move that file into this task's `files` or strip it from the goal text. This removes the wording that made the model test files from other tasks.

Tests: a unit test for the helper (a test reading a later task's file is flagged; reading an existing file or one of the task's own files is not; package imports such as `react` or `bun:test` are not flagged), and a red-gate test that replays this job's `package.test.ts` with task files `package.json, index.html` and expects a turn-down.
