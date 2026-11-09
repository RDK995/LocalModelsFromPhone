# Diagnosis: run 2026-11-09T21-48-31-247Z-c0sinu (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

The feature's first job (93fdfa37, "create the SvelteKit page `src/routes/+page.svelte`") planned fine, got its
scenarios approved and started task 1 under the red/green rule. The worker wrote a test
`src/routes/+page.test.ts` that renders `./+page.svelte` with `@testing-library/svelte` (which the owner allowed and
the server installed, exit 0). The server then turned down three red attempts in a row:

1. 22:09:56 - "only the test file src/routes/+page.test.ts may change, but bun.lock, package.json also changed.
   Those changes were undone." Those two files were changed by the server's own allowed install of
   `@testing-library/svelte`, not by the worker.
2. 22:10:07 - "src/routes/+page.test.ts reads +page.svelte, which this task may not create. Test only this task's
   files: src/routes/+page.svelte." The message contradicts itself: the file it forbids is the task's own file.
   The test was good: it imported `./+page.svelte` and checked the confirmation text after a click.
3. 22:10:29 - after two wrong rejections the worker gave up and removed the import, writing
   `expect(false).toBe(true)` tests, which were rightly turned down ("does not use src/routes/+page.svelte").

After that the task-split replies were invalid and the job asked a task question ("How should you proceed?"),
which the runner does not answer, so the run stopped there (job state waiting_for_you / task_question).

## Why

The cause is in the server's code. The model's last red attempt and its split replies were poor, but they came
after two wrong rejections that pushed the worker away from a correct test.

- Rejection 1 (`server/src/jobs/jobs.ts` around line 3505): the red check gets only `redSetup.files` (the files
  set up by the screen-test preload step just before red) as `serverFiles`. The task's `manifestFiles` list, which
  already holds `package.json` and `bun.lock` from the owner-allowed install (line 3453) and the preload files from
  the Testing Library setup (line 3471), is never passed. So `checkRedStage`
  (`server/src/jobs/taskRedGreen.ts:69`) counts the server's own install as the worker changing other files,
  rejects the attempt, and resets the worktree. The reset also throws the allowed install away.
- Rejection 2 (`server/src/jobs/redTestShape.ts`, `literalCandidate` used by `outOfTaskPaths`): every
  non-import string literal that looks like a file name is treated as a project-root path. The test's
  `describe('+page.svelte', ...)` title became the path `+page.svelte` at the project root. That path is not in
  the task's file list (`src/routes/+page.svelte`) and does not exist, so it was flagged as "a file this task may
  not create". The real import (`./+page.svelte`, which resolves to the task's own file) was fine. Only the test's
  title tripped it.

## Proposed fix

Code fixes only. No prompt change is needed.

1. In `server/src/jobs/jobs.ts`, pass every file the server changed in this task to the red check, not only the
   latest preload files: `this.checkRed(job, index, worktree, [...new Set(manifestFiles)])` (after
   `manifestFiles.push(...redSetup.files)`). Do the same for any green-stage file check that uses only
   `greenSetup.files`. Test: an allowed npm install in task 1 followed by a red finish that changed only the test
   file plus `package.json`/`bun.lock` must pass the "only the test file may change" check and must not reset the
   install.
2. In `server/src/jobs/redTestShape.ts`, stop bare string literals that only name the file of one of the task's
   files from being flagged by FR182 (1)(B). Two ways that work together:
   - in `literalCandidate`, skip a literal that has no `/` when its base name equals the base name of a task
     file, or when resolving it next to the test file (`resolveSpecifier(testFile, "./" + literal)`) gives a task
     file or an existing file;
   - skip literals that are the first argument of `describe(`/`it(`/`test(` (test titles are never file reads).
   Test: run 44zbdm-style fixture `describe('+page.svelte', ...)` plus `import Page from './+page.svelte'` with task
   file `src/routes/+page.svelte` gives no out-of-task paths, while a real read of a missing, non-task
   `src/lib/other.ts` is still flagged.
3. Fix the rejection text in `outOfTaskReason` so it never lists a path that is one of the task files as
   forbidden (if that ever happens it is a checker fault and should be logged, not sent to the worker).

Note for later (not this run's cause): `bun test` cannot import a `.svelte` file without a Svelte compile
plugin in the preload, so even with fixes 1 and 2 the green stage may stop on "cannot load .svelte". The
screen-test setup (FR184) could add a Svelte loader to the bun test preload when the test imports
`@testing-library/svelte` or a `.svelte` file. That is a separate milestone.
