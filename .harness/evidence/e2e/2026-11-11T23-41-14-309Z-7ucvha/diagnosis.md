# Diagnosis: run 2026-11-11T23-41-14-309Z-7ucvha (e2e-word-count)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

Job 2 of 3 ("Define word count scenarios", job eefe21e4) stopped in its task stage. Task 2 was "Create Cucumber feature file
for word count scenarios" (files `features/word_count.feature`, `package.json`; test file `features/word_count.test.ts`).
The coder model asked a task question at 01:18:00Z ("How should I handle the failing task for the Cucumber feature file?").
The runner does not answer task questions, so the run ended there.

What happened before that:

- Job 1 was approved. It built `src/word-counter.ts`, which exports `countWords`.
- In the red stage (the test written before the code), task 2's test `features/word_count.test.ts` had four tests. Two read
  `features/word_count.feature`, which is fine. Two (lines 17 and 26) import `./word_count`, which would be
  `features/word_count.ts`. No such module exists, and no task may create one. The real module is `src/word-counter.ts`.
- The red stage passed the test anyway ("features/word_count.test.ts fails as expected", 01:14:44Z). It failed because the
  feature file did not exist yet. After that the test was protected, so the worker could not change it.
- Every green attempt then failed the same way. `bun run typecheck` gave TS2307 "Cannot find module './word_count'" at
  (17,30) and (26,30), and `bun test` gave "Cannot find module './word_count'". The worker could not fix the import, could
  not create the module (it is outside the task's files), and so asked the question.
- Task 1 of this job had already shown the same kind of fault before it was split: its red test imported
  `../src/word_count.ts`. That was recorded only as a warning: "reads src/word_count.ts, which no task owns; let through".

## Why

The model wrote a test that imports a module under the wrong name: `word_count` instead of the existing `word-counter`.
That mistake is the model's. But the red-stage code is there to catch exactly this, and it failed to, for two reasons:

1. **A wrong match on the file ending.** `matchesCandidate` in `server/src/jobs/redTestShape.ts` (used by
   `importCandidate`/`outOfTaskPaths`) strips the ending from every task file before comparing. So the import
   `./word_count` (which resolves to `features/word_count`) is treated as the task file `features/word_count.feature`.
   A `.feature` file is Gherkin text and can never be imported as a module. Because of this, the out-of-task check did not
   even list `./word_count`. The same wrong match is used in `testUsesTaskFiles`.
2. **A missing module counts as only a warning.** Under `outOfTask: "certain_only"` (`outOfTaskVerdict`), a test that
   imports a module that does not exist, that no task owns and that no later job owns is only warned about and let
   through. Task 1's `../src/word_count.ts` went that way. But a relative import of a missing module is certain to break.
   The worker may not create the file (the guard stops out-of-task files), and the test is protected after red. So once
   such a test passes red, the task can never go green. This is how the job got stuck.

## Proposed fix

Code fix, deterministic, in the red-stage content check (`server/src/jobs/redTestShape.ts` and `redContent.ts`):

1. **Compare import paths only with code files.** When the string is an import specifier (static `import`/`export ... from`,
   dynamic `import()`, `require()`), strip only importable endings (`IMPORT_EXTENSIONS`: .ts .tsx .js .jsx .mjs .cjs)
   before comparing it with a task file. Then `./word_count` no longer counts as `features/word_count.feature`. Do the same
   in `testUsesTaskFiles`.
2. **Auto-correct the import first.** Do this when a relative import of a missing module names something that an existing
   project file exports. Here the test pulls `countWords`, and the existing project file `src/word-counter.ts` exports
   `countWords`. Rewrite the specifier to the right relative path to that file (here `../src/word-counter`), and record it
   the way `pathsCorrected` is recorded now. Only do this when exactly one existing file matches.
3. **Otherwise, turn the test down at red.** Under "certain_only", class an import specifier as certain when it resolves to
   no existing file and to no code file of this task. Send the test back with the reason, naming the existing files that
   export the imported names, before the test is protected. This keeps the current warning-only path for plain file paths
   in strings (non-specifier literals), where being unsure still makes sense.

Tests to add: a red test with `import("./word_count")` and task files `features/word_count.feature` (should be turned down,
or corrected when `src/word-counter.ts` exports the imported name). Also a test where `./word_count` is a real task file
`features/word_count.ts` (should still pass).

No prompt change is needed. The fix removes this kind of failure in code.
