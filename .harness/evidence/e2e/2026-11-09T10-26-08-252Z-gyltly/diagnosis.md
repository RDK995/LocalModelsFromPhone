# Diagnosis: run 2026-11-09T10-26-08-252Z-gyltly (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is an app failure, not a busy-server stall.

## Where it went wrong

Job 1 of 3 (f6aeb2e7, "add the React component at src/App.tsx") finished and was ready for sign-off.

Job 2 of 3 (ebf09be7, "add src/App.module.css and use it in App.tsx") never got past its first task:

1. The plan had one task with files `src/App.module.css` and `src/App.tsx`. The unit test and lint passed, but
   `bun run typecheck` failed on every attempt (5 times, 10:45:49 to 10:47:32) with
   `src/App.tsx(2,20): error TS2307: Cannot find module './App.module.css' or its corresponding type declarations.`
   The model tried to fix it by writing `declare module '*.module.css'` inside `src/App.tsx`, which TypeScript
   rejects there (`TS2664: Invalid module name in augmentation`), because App.tsx is a module, not a declaration file.
   It could not add a separate `.d.ts` file, because the task's file list did not allow one.
2. The ladder then split the task (10:47:45). Sub-task 1 got only `src/App.module.css`, but it also got the scenario
   "new CSS module file exists and is imported in App.tsx", whose step is
   `the file "src/App.tsx" contains "import styles from './App.module.css'"`. Sub-task 1 cannot edit `src/App.tsx`
   (that file went to sub-task 2), so to make the typecheck pass the worker removed the import, and the scenario check
   then failed (10:48:15). That scenario can never pass inside sub-task 1.
3. The last ladder rung asked a task question ("How should the failed task be handled?", 10:48:51). The job went to
   `waiting_for: task_question`, which the test runner does not answer, and the run stopped there.

## Why

Two code gaps, not just a weak model answer:

- **No type declaration for CSS files.** The TypeScript starter project has no ambient declaration for `*.css` /
  `*.module.css` imports (tsconfig `types: ["bun"]`, includes `src/**/*`, no `.d.ts`). Any task that imports a
  stylesheet from a `.tsx` file therefore fails `tsc --noEmit` with TS2307, no matter how good the code is. The only
  correct fix is a new `.d.ts` file, which the task was not allowed to write, so the model's attempts (augmentation
  inside App.tsx) were bound to fail. This is the same kind of set-up gap the server already closes for React
  (`server/src/jobs/reactTsconfig.ts`, the tsconfig jsx/DOM set-up after a `react-dom` install).
- **The split hands a scenario to a task that cannot edit the file the scenario reads.** `splitTask`
  (`server/src/jobs/jobs.ts` ~3113) checks that each sub-task's files and scenarios are among the parent's, and
  `gateSharedScenariosLate` (`server/src/jobs/taskPlan.ts:239`) only moves a scenario that is *named in a later task
  too*. Here the two near-duplicate scenarios ("CSS module file exists and is imported in App.tsx" and "new CSS module
  file exists and is imported in App.tsx") were spread one per sub-task, so nothing noticed that the first sub-task's
  scenario asserts the content of `src/App.tsx`, a file only sub-task 2 owns.

The model's choices (where to put the scenario, trying an in-file `declare module`) made it worse, but both
failures come from things the code can decide mechanically.

## Proposed fix

Code fixes, both deterministic:

1. **Stylesheet type declarations (removes the failure class).** In a TypeScript project, when a planned task's files
   include a `.css` file (or a task's changed `.ts`/`.tsx` file imports one), the server writes and commits a small
   declaration file such as `src/css-modules.d.ts` if no declaration for `*.css` / `*.module.css` exists yet:
   `declare module "*.module.css" { const classes: { readonly [key: string]: string }; export default classes; }`
   and `declare module "*.css";`. Do it at the same point the React tsconfig set-up runs, record a job event, and
   leave an existing declaration untouched. Unit tests: a TS worktree with a `.css` task gets the file and
   `tsc --noEmit` passes for `import styles from './App.module.css'`; a Python project and a project that already
   declares `*.css` are left unchanged.
2. **Scenario placement by file (plan and split).** Extend the scenario gate in `server/src/jobs/taskPlan.ts` (used by
   both the plan check and `splitTask`): for each scenario, collect the files its menu steps read
   (`the file {string} exists` / `contains` / `does not contain`, etc.). If a task holds a scenario that reads a file
   that task does not own but a later task does, move the scenario to the last such later task (record it in the
   existing `plan_normalised` event). If no task can own the file, reject the plan/split with a reason naming the file,
   so the model gets one more try. Unit test: this run's split (sub-task 1 = `src/App.module.css` with the
   "imported in App.tsx" scenario, sub-task 2 = `src/App.tsx`) ends with that scenario on sub-task 2.

No prompt change is proposed.
