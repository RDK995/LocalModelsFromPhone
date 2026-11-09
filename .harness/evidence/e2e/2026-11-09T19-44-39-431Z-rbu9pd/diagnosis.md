# Diagnosis: run 2026-11-09T19-44-39-431Z-rbu9pd

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

The feature's first job (30a7f91b, "get a basic Vite + React app booting") got through tasks 1 and 2. On task 3 (create `src/main.tsx`) it stopped. The worker failed the green stage over and over. The loop guard fired ("same error 3 times"), a fresh retry failed, the split was skipped, and the job asked a `task_question`. The runner does not answer those, so the run failed at 20:00:11Z with the feature still "running".

## Why

The red test the model wrote for task 3, `src/main.test.tsx`, could never pass. Its test body is:

```ts
it("should import the App component and render it into #root", async () => {
  const mod = await import("./main");
  // If we reach here, main.tsx exists. We expect it to not exist yet for this red stage.
  throw new Error("src/main.tsx should not exist yet in the red stage");
});
```

It has no `expect(...)` at all, and it ends in a `throw` that always runs. The model wrote a test that checks "the file is missing" instead of a test that checks what the code does. That part is the model's answer.

The code still let it through, and that is the real defect. The red gate in `server/src/jobs/taskRedGreen.ts` (lines 86-96) has three shape checks:
- `testUsesTaskFiles`: passed, because the test imports `./main`.
- `onlyFixedValueChecks` (`server/src/jobs/redTestShape.ts:183`): this returns true only when there is **at least one** `expect(` call (`args.length > 0`). A test with no `expect` at all gets `false`, so it passes the check.
- `outOfTaskPaths`: passed, because nothing outside the task is read.

The unit run then failed with "Cannot find module './main'", which counted as a good red. The task logged "src/main.test.tsx fails as expected" and the file was saved as a protected test. From then on, every green attempt hit the unconditional throw ("src/main.tsx should not exist yet in the red stage"). The worker cannot edit a protected test, so it could never get out. Its later tries (deleting `main.tsx`, inlining `App`) also hit "document is not defined" and typecheck TS2307, but those were side effects of trying to get around a test that cannot pass.

A smaller issue seen along the way, not the cause: plan derivation added `@types/react` and `@types/react-dom` (package names) and `/src/main.tsx` (a check argument with a leading slash) to task file lists (`plan_files_added` event). They did no harm here.

## Proposed fix

A code fix in the red gate. Widen the "can never pass" shape check in `server/src/jobs/redTestShape.ts` so it also turns down:
1. a red test with **no assertion at all**: no `expect(`, `assert`, `.toBe`, `.toThrow`, or similar matcher anywhere in the file. Today `onlyFixedValueChecks` lets this through because of its `args.length > 0` guard.
2. a red test whose test callback (`it(` / `test(` body) has a `throw` statement at the callback's top level, not inside an `if`/`catch`/arrow function, so it always runs once the imports load.

Either case should return a red-stage rejection in the same style as `fixedValuesReason`, for example: "Red stage: src/main.test.tsx always throws (or has no checks), so it can never pass. Check what the task's code does with expect(...)." That reason goes back to the worker as an ordinary red retry, before the test is frozen as protected. Add unit tests in the red-shape test file with this run's exact test body (it must be rejected) and a normal `expect(await import("./main")).toBeDefined()`-style test (it must be accepted).

Optionally, as a second code change: when the green stage keeps failing on a protected test, have the loop guard look for this same "always throws" pattern in the protected test. If it finds it, send the job back to the red stage instead of asking a task question.
