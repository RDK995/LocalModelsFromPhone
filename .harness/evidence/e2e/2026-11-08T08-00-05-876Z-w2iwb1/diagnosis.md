# Diagnosis: run 2026-11-08T08-00-05-876Z-w2iwb1 (e2e-front-end-screen)

## Where it went wrong

The feature had one job (92eec110…). Its plan step went fine and task 1 (add React to `package.json` / `tsconfig.json`) was committed. Task 2 ("create `src/App.tsx` and `src/main.tsx`") then failed over and over:

1. Attempts 2 and 3 (green stage) failed the typecheck (`bun run typecheck`, exit 2). The errors were almost all `TS17004: Cannot use JSX unless the '--jsx' flag is provided`, `TS6142 … '--jsx' is not set`, `TS7026 … JSX.IntrinsicElements` and `TS2584: Cannot find name 'document' … include 'dom'`. In other words the project's `tsconfig.json` has no `jsx` setting and no `dom` library, so no React code can ever pass the typecheck.
2. Between those attempts the worker tried to look at `tsconfig.json` seven times and was refused every time: three times as `check` with `cat tsconfig.json` (not on the allow-list) and four times as `{"action":"read","path":"tsconfig.json"}`, which `workerTurn.ts:74` rejects because `start_line` / `end_line` are missing. Both attempts tripped the loop guard ("no action for 3 turns in a row").
3. At 08:19:32 the task was split into "App.tsx" and "main.tsx" sub-tasks. The first sub-task's red stage then failed at once: "only the test file src/__tests__/app.test.ts may change, but kit-placeholder.test.ts, src/App.tsx, src/main.tsx also changed". The worker had only edited `src/__tests__/app.test.ts` in that attempt; the other three files were left over from attempt 3.
4. The ladder then asked the owner a task question (08:19:53). The e2e runner has no handler for `waiting_for: "task_question"` (`server/scripts/e2e-runner.ts:388`), so it ended the run as FAIL: "job … is waiting for task_question, which the runner does not answer".

The owner's real server stayed idle for the whole run; this is not a busy-server stall.

## Why

There are four causes, from the deepest to the one that ended the run:

- **The starter project cannot typecheck React (the real blocker).** `tsconfig.json` has no `jsx` option and no `dom` lib. Task 1 owned `tsconfig.json` but finished after touching only `package.json` (its summary says the config "is now ready"). That part is the model's answer: it claimed done without changing the file. Task 2 could not fix it because `tsconfig.json` is not one of its files, and the split was refused when it tried to add a config file (`split invalid: names the file "package.json"…`).
- **The worker could not even read the config.** A `read` with no line range is refused outright instead of showing the file. This is a code choice: the server could fill in the missing range itself. The refusals used up the attempts through the loop guard.
- **The split does not clean the worktree (code bug).** In `runTask`'s ladder (`server/src/jobs/jobs.ts` ~2647–2660), `resetJobWorktree(worktree)` runs only at `n === 2`. After a split the sub-task starts on top of the failed attempt's uncommitted files. `checkRedStage` (`server/src/jobs/taskRedGreen.ts:52-56`) then blames the worker for files it never touched. That wasted the split, which was the ladder's last automatic rung, and sent the job to the owner question.
- **The test runner does not answer task questions (runner gap).** `tendJob` handles `package`, `answers` and `approval`, but not `task_question`. So any job that reaches the "ask the owner" rung ends the run, even though the server has a plain answer route (`POST /v1/jobs/:id/task-question {choice}`).

## Proposed fix

Code fixes, deterministic, in order of value:

1. **Reset the worktree when a task is split.** In the ladder in `server/src/jobs/jobs.ts`, call `await resetJobWorktree(worktree)` right after a successful `splitTask` (before `continue`), so each sub-task starts from the last commit. Test: a task that leaves stray uncommitted files, then splits; the first sub-task's red stage must not report those files.
2. **Accept a `read` with no line range.** In `parseWorkerTurn` (`server/src/jobs/workerTurn.ts:73-75`), when `path` is a string and `start_line` / `end_line` are missing, default to line 1 to the file's end (or the existing read cap), instead of returning the "missing a field" error. Keep the error for wrong types. Test: `{"action":"read","path":"x"}` parses to a read of the whole file.
3. **Let a task fix a config file the typecheck names.** When a task's typecheck output is only config-type errors (`TS17004`, `TS6142`, `TS2584`'s "change your target library") and the project has `tsconfig.json`, allow the worker (or the split) to edit `tsconfig.json` for that task, or have the server add `"jsx": "react-jsx"` and `"lib": [..., "dom"]` itself when the job adds `react` / `react-dom` as packages. The second option is fully mechanical: it can be triggered the moment the `react-dom` package request is allowed.
4. **Teach the e2e runner the task question.** In `server/scripts/e2e-runner.ts` `tendJob`, handle `waiting_for === "task_question"`: answer once per question with option 0 through `POST /v1/jobs/:id/task-question`, log it with `say(...)`, and list it under "Job questions" in `report.md`. This lets a run go on to the job's own end (done or stuck) instead of stopping at the question. It does not hide failures, because the question and its answer are reported.

No prompt-only fix is proposed. Task 1 finishing without editing `tsconfig.json` is the model's answer. Fix 3 removes that failure class in code instead of asking the model to remember the setting.
