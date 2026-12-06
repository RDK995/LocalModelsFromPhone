# Diagnosis: run 2026-11-09T01-27-32-233Z-1oypql (e2e-front-end-screen, job 1 "Add Vite entry point")

The owner's real server stayed idle for the whole run (report.md, runner.log). This is not a busy-server stall.

## Where it went wrong

The first job (job 80e9e0f0-66ba-4cca-b9af-db0fd1b86bcf) stopped in its only task, waiting on an owner question
(`waiting_for: "task_question"`). The runner does not answer those, so the run failed at 01:48:40Z.

How it got there (job events, `task_stages`, `model_calls`):

1. The plan had one task: write `index.html` and `src/main.tsx`, with `test_file: "kit-placeholder.test.ts"` (the
   starter kit's empty placeholder, which holds no tests).
2. Attempt 2: the red stage passed. The worker had written real tests into `kit-placeholder.test.ts`.
   The green stage then failed the typecheck (`bun run typecheck`, exit 2). `tsc --noEmit` reports
   `TS17004: Cannot use JSX unless the '--jsx' flag is provided` and `TS2584: Cannot find name 'document'`
   (no `dom` lib). The project's TypeScript settings cannot compile a `.tsx` file that uses the browser.
   `tsconfig.json` was not one of the task's files, so the worker could not change those settings. It spent its turns
   adding packages instead: react twice, @types/react, @types/react-dom, three versions of typescript (two of them
   don't exist), and @types/bun. None of those can turn JSX on. Attempt 3 ran out of its 12 turns.
3. The ladder split the task in two (index.html, then src/main.tsx). Both halves kept
   `test_file: "kit-placeholder.test.ts"`. Then `resetJobWorktree` put back the last commit, which deleted the real
   tests from attempt 2, so the placeholder was empty again.
4. The first sub-task ran as attempt 4. The sub-tasks inherit the ladder (`attempts: 3, split: true`). In the red
   stage the worker was shown the placeholder text: "Kit placeholder, not a test ... It holds no tests. Real tests
   go beside the code they test." It wrote the same text back unchanged and sent `finish`. In its finish summary it
   says the placeholder "cannot contain tests" and points to that comment.
   `checkRedStage` (server/src/jobs/taskRedGreen.ts:58-59) failed it with "there was no test change".
5. That was the first sub-task's first try. Because it inherited attempts 1-3 and `split: true`, `climbLadder`
   (server/src/jobs/jobs.ts, the `!ladder.asked` branch) went straight to `askTaskQuestion`. The job stopped.

## Why

Two code causes, one after the other, plus one model mistake:

- **Root cause (code: project settings).** The TypeScript starter kit's settings have no JSX setting and no browser
  (`dom`) types, and the plan gives no task permission to change `tsconfig.json`. A job that adds the first `.tsx`
  file (here a React entry point, which the owner asked for) cannot pass the typecheck. The worker cannot fix this
  from inside the task. Asking for packages doesn't help, because the problem is a compiler setting, not a missing
  package.
- **Why the retry fell into a question (code: plan/test-file choice).** The planner and the split are allowed to
  name the starter kit's placeholder as a task's test file. The placeholder's own comment says it is not a test and
  that real tests go elsewhere. Once a reset clears earlier tests out of it, the worker gets mixed messages: "write
  the test in this file" and "this file holds no tests". The ladder copies the parent task's used attempts onto
  each sub-task, so that single confused red stage was enough to bring up the owner question.
- **Model answer.** At attempt 4 the model chose to follow the placeholder's comment over the stage instruction. It
  wrote no test and finished. That was the model's answer, but the code set up the conflict, and the code can
  remove it.

## Proposed fix

Code fixes, deterministic. No prompt wording changes:

1. **Never use the kit placeholder as a task's test file (plan validation / auto-correct).** In `validatePlan` (used by
   both the plan step and `splitTask` in server/src/jobs/jobs.ts), when a source task's `test_file` is
   `kit-placeholder.test.ts` (the starter kit's placeholder), rewrite it to a new test file next to the task's first
   code file. For example, `index.html` becomes `index.test.ts` and `src/main.tsx` becomes `src/main.test.tsx`. Rewrite
   the task's `unit_test_command` to match (`bun test <new file>`) and record a `plan_normalised` event. A new file
   is allowed under the existing rule ("the test file must already exist or be one of that task's own files"). With
   this, the red stage never shows the worker a file that says "not a test", and the reset can no longer leave a
   sub-task pointed at an empty placeholder.
   Test: a plan/split reply naming `kit-placeholder.test.ts` for a source task comes out of validation with the
   derived test file and the matching command.
2. **Let a task that adds the first `.tsx` file change the TypeScript settings (plan auto-correct).** When a planned
   TypeScript task's files include a `.tsx` file and the project's `tsconfig.json` has no `compilerOptions.jsx`,
   add `tsconfig.json` to that task's files. It is a config file, so it does not count toward the two-file limit.
   (The other way to fix it: give the TypeScript starter kit's `tsconfig.json` `"jsx": "react-jsx"` and `"dom"` in
   `lib`. The kit folder is outside the paths given to this diagnosis, so I inferred its current settings from the
   `tsc` errors above.) Either way, the root typecheck failure goes away.
   Test: a plan with a task creating `src/main.tsx`, in a project whose tsconfig has no `jsx`, comes out of
   validation with `tsconfig.json` in that task's files.
3. (Smaller, optional) In `climbLadder`, a sub-task created by a split should get at least one ordinary retry with the
   failure output before the owner question. For example, start the sub-task ladders with `attempts` set back to the
   split point but `asked` unchanged, so the question comes only after a sub-task has failed twice. This stops one
   bad red stage right after a split from ending an unattended run.

Fixes 1 and 2 are the main ones. Fix 1 removes the failure that stopped this run. Fix 2 removes the failure that
started the ladder.
