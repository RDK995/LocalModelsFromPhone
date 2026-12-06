# Diagnosis: run 2026-11-10T10-31-13-818Z-9hursh

## Where it went wrong

The feature's first job ("Scaffold Vite + React project", job f88d18c6) finished task 1 (package.json and install) and then got stuck on task 2 (vite.config.ts, index.html). The red-stage check rejected the task's test three times in a row with the same reason:

> Red stage: vite.config.test.ts reads src/main.tsx, which this task may not create. Test only this task's files: vite.config.ts, index.html, /src/main.tsx, tsconfig.json.

The rejection names `src/main.tsx` as out of task while the task's own file list, in the same message, holds `/src/main.tsx`. After three failed attempts the split planner gave no usable split, and the job asked a task question ("How should the test scope be adjusted?"). The runner does not answer task questions, so the run failed. The owner's real server stayed idle, so this is not a busy-server stall.

## Why

This is a code fault, not the model's answer.

1. At plan acceptance, `placeScenariosWhereTheirFilesAre` (`server/src/jobs/taskPlanScenarioFiles.ts`) adds the files a scenario checks to the task carrying it. It gets those paths from `scenarioFilePaths` (`server/src/jobs/settledCommandScenarios.ts`), which takes every step argument with a "/" or a file extension. The approved check `the file "index.html" contains "/src/main.tsx"` gave the argument `/src/main.tsx` (text inside index.html: a web-root URL). It was added to task 2's files as written, with its leading "/" (event `plan_files_added: /src/main.tsx added to task 2`).
2. Every path normaliser on this route removes only a leading "./" (`stripDotSlash` in taskPlanScenarioFiles.ts, planAccept.ts, taskPlanDerive.ts, taskPlan.ts; `withoutDotSlash` in `server/src/jobs/redTestShape.ts`). None removes a leading "/". So the task file stays `/src/main.tsx`.
3. The worker's test read `./src/main.tsx` (and in another attempt used the text "src/main.tsx" in a `toContain`). `outOfTaskPaths` resolved that to `src/main.tsx`; `outOfTaskDecision` compared it with the task files without "./" only, found no `src/main.tsx`, and rejected the test. The FR195 backstop (read the path from the test's folder) does not help either, because it too compares against `/src/main.tsx`.

So the task was told it may create `/src/main.tsx` and then punished for testing `src/main.tsx`: the same file, spelled two ways. No retry by the model could pass, since the worker cannot change the plan's file list.

## Proposed fix

A code fix: treat a leading "/" in a planned task file as the project root, the same as "./".

1. At plan acceptance (`acceptPlanReply` in `server/src/jobs/planAccept.ts`, after all the file-adding steps), normalise every task's `files` entry: remove leading "/" and "./" so `/src/main.tsx` is stored as `src/main.tsx`. Do the same where `placeScenariosWhereTheirFilesAre` and `carryCheckedFilesWithMovedScenarios` push a new path, so the `plan_files_added` event names the root-relative path. (One shared helper, for example a `projectRelative` path function, can replace the four copies of `stripDotSlash`.)
2. As a backstop for jobs whose plan was already stored, make `withoutDotSlash` in `server/src/jobs/redTestShape.ts` (used by `outOfTaskPaths`, `splitOutOfTaskPaths` and `outOfTaskDecision`) also remove a leading "/", so a flagged `src/main.tsx` is dropped as a task file when the task lists `/src/main.tsx`.
3. Add replay tests from this run: a plan whose task 2 gains `/src/main.tsx` from the "contains" check stores `src/main.tsx`; and `outOfTaskDecision("vite.config.test.ts", ["src/main.tsx"], ["vite.config.ts", "index.html", "/src/main.tsx", "tsconfig.json"])` returns `reason: null` with `src/main.tsx` in `dropped`.

This removes the failure class in code. No prompt change is needed.
