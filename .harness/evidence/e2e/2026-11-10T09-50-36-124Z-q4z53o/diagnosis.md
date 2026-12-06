# Diagnosis: run 2026-11-10T09-50-36-124Z-q4z53o

## Where it went wrong

The first job (the Vite + React setup) was approved. The second job, 0005d750 ("Build the form screen layout and styles"), stopped on its first task. That task owns `src/App.css` and `src/App.tsx`, and its test file is `src/App.test.ts`. The red stage turned the test down three times:

1. Attempt 1 (10:15:15): "src/App.test.ts reads App.css, which this task may not create. Test only this task's files: src/App.css, src/App.tsx."
2. Attempt 2 (10:17:26, a retry with the failure output): the same rejection, word for word.
3. Attempt 3 (10:18:02, a fresh conversation): "every check in src/App.test.ts compares fixed values, so it can never pass."

After that, the split was skipped ("the planner gave no usable split in 2 tries"). At 10:18:15 the worker asked a task question ("How should I proceed with the failing unit tests?"). The runner does not answer questions, so the run failed. The owner's real server stayed idle for the whole run, so this was not a stall caused by a busy server.

## Why

This is a code fault in the red-stage check that looks for files outside the task (`outOfTaskPaths` / `literalCandidate` in `server/src/jobs/redTestShape.ts`). The model's tests were not at fault for the first two rejections.

- Attempt 1's test had `const cssPath = "./App.css";`. Attempt 2's test had `vi.mock('./App.css', () => ({...}))`. Both are string literals that do not come straight after `from`, `import` or `require(`, so `SPECIFIER_PREFIX` does not count them as import specifiers. They go to `literalCandidate` instead.
- `literalCandidate` resolves the literal from the project root: `withoutDotSlash(posix.normalize("./App.css"))` gives `App.css`, not `src/App.css`. `App.css` is not in the task's files and does not exist at the root, so it is flagged.
- The fallback that resolves a name next to the test file (FR185 (2): matching the base name, or checking `resolveSpecifier(testFile, "./" + literal)`) only runs when the literal has no `/`. `./App.css` contains `/`, so the fallback is skipped. The FR185 (3) safety net (`splitOutOfTaskPaths`) also misses it, because it compares `App.css` with `src/App.css` exactly.
- So a `./`-relative reference to the task's own file, sitting next to the test, is reported as "outside the task". The same rejection was sent back twice, and it told the worker to test a file it was already testing. That gave the worker no way forward.

The third rejection ("compares fixed values") was about the model's answer. After two impossible rejections, the fresh conversation wrote a test that no longer used the task's code. But this follows from the false rejections. It is not a separate root cause. The worker's question at the end was also a reaction to those rejections.

## Proposed fix

A code fix in `server/src/jobs/redTestShape.ts`:

1. In `literalCandidate`, resolve any literal that starts with `./` or `../` against the test file's folder with `resolveSpecifier(testFile, literal)`, the same way `importCandidate` does. Then check that resolved path against the task's files and `exists`. Keep the root-relative reading only for literals without a leading `./` or `../` (for example `src/App.css`). It is also safest to accept the literal when either reading matches a task file or an existing file.
2. As a backstop in `outOfTaskDecision` / `splitOutOfTaskPaths`, also drop a flagged path when its version resolved next to the test file is one of the task's files. A wrongly flagged own file is then recorded as a checker fault and never sent to the worker.
3. Add red/green unit cases in `server/src/jobs/redTestShape.test.ts`. Use test file `src/App.test.ts` and task files `src/App.css`, `src/App.tsx`. Each of these sources must give no out-of-task paths:
   - `const cssPath = "./App.css";`
   - `vi.mock('./App.css', () => ({}))`
   - `mock.module("./App.css", ...)`

   Also keep one case where `./Other.css`, which is not a task file and does not exist, is still flagged as `src/Other.css`.

This is mechanical: it removes the whole class of false "outside the task" rejections for `./`-relative literals. No prompt change is needed.
