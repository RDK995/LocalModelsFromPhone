# Diagnosis: run 2026-11-10T02-21-40-896Z-i35hy6

The owner's real server stayed idle for the whole run (report.md, runner.log), so the busy-server rule does not apply. This is a real app failure.

## Where it went wrong

Job 16812996, task 1 (add `vite.config.ts` and `index.html`). In the red stage the worker wrote the test file `vite.config.test.ts` at the project root. It looks for the files like this:

```ts
const configPath = resolve(import.meta.dir, '..', 'vite.config.ts');
const indexPath  = resolve(import.meta.dir, '..', 'index.html');
```

The test sits at the project root, so `'..'` points one folder **above** the project. Every run fails with
`ENOENT: no such file or directory, open '/Users/ryankenny/.phone-models-test/worktrees/vite.config.ts'`, which is the worktrees folder, not the job's worktree.

The red check accepted the test at 02:35:14 ("vite.config.test.ts fails as expected") and protected it. The test could never pass after that, whatever the worker wrote. The worker ran `bun test` about 15 times with the same failure (a first retry, then a retry in a fresh conversation, then an allowed package install of `@vitejs/plugin-react`). The split was skipped because the planner gave no usable split, and at 02:38:29 the job asked a task question ("How should we proceed with this persistent failure?"). The runner does not answer task questions, so the run stopped there.

## Why

The cause starts with the model's answer: it wrote a test whose path climbs out of the project. The code is what let that answer through. The red content checks (`redContentCheck` in `server/src/jobs/redContent.ts`, with helpers in `redTestShape.ts`) read the plain string literals `'vite.config.ts'` and `'index.html'`. They see task files there, so the test "uses task files" and is not "out of task". They never work out the real path those literals make when they are joined with `import.meta.dir` / `__dirname` and `'..'`. The red run then fails for the wrong reason (the file is missing *outside* the project), and `checkRed` in `server/src/jobs/jobs.ts` treats any failure as a valid red. So a test that can never pass gets protected, and the green stage cannot succeed. No retry or split can fix it, because the worker is not allowed to change a protected test.

## Proposed fix

Code fix (deterministic). It goes in the red content check that the red stage and the plan replay share:

1. **Auto-correct (preferred).** In `redContentCheck` (`server/src/jobs/redContent.ts`), find path-building calls `resolve(...)` / `join(...)` / `path.resolve(...)` / `path.join(...)` whose first argument is `import.meta.dir`, `import.meta.dirname` or `__dirname`, and whose other arguments are all string literals. Work out the target relative to the project root, using the test file's own folder (`posix.dirname(testFile)`). If the leading `'..'` segments climb above the project root, and the path that is left (for example `vite.config.ts`) is a task file or a file that exists, remove the extra `'..'` segments so the path resolves inside the project. Rewrite the source the same way the existing missing-import repair does (it goes back through `result.source`). Record an event such as `red_test_paths_corrected` with the before and after values.
2. **Turn down otherwise.** If a climbing path cannot be matched to a task file or an existing file, return a plain reason, e.g. "`vite.config.test.ts` looks for `../vite.config.ts`, which is outside the project; the test file is at the project root, so use `resolve(import.meta.dir, 'vite.config.ts')`". The worker then rewrites the test before it is protected.
3. **Safety net on the red run output.** In the red stage (`checkRedStage`), if the failing output's only failures are `ENOENT` on absolute paths outside the worktree, do not count it as a valid red. Send it back with the same plain reason.

Tests to add next to `redContent.test.ts` / `redTestShape.test.ts`:
- a root-level test using `resolve(import.meta.dir, '..', 'vite.config.ts')` with `vite.config.ts` as a task file is corrected to `resolve(import.meta.dir, 'vite.config.ts')`;
- the same test in `src/` (one `'..'`) is left unchanged;
- a climbing path to an unknown file is turned down with the plain reason;
- a red run whose only failures are out-of-worktree `ENOENT` is not accepted as red.

A side issue is not the cause: the job still ends on a task question that the unattended runner cannot answer. That only follows from the protected test that can never pass, and it goes away once that test is fixed.
