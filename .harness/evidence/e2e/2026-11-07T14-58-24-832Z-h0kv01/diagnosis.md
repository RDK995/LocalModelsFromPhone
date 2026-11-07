# Diagnosis: run 2026-11-07T14-58-24-832Z-h0kv01 (e2e-front-end-screen)

## Where it went wrong

The run got further than before. The questions, the plan, the checks and their step definitions all went through, the checks were frozen, and the first job (e2738316-fbeb-47f7-838b-d616f3ede1ae) started work on task 0. The worker wrote `src/main.tsx`. Its own unit-test command passed (0 tests), but `bun run typecheck` failed with `TS2307: Cannot find module 'react'` and `'react-dom/client'`. The worker then asked for a package, the way the app is designed to work: npm `react` 18.2.0, "Required for React components and hooks". The job went to `waiting_for_you` / `waiting_for: "package"`. The end-to-end runner only answers `waiting_for: "approval"`. It failed the run straight away with "job … is waiting for package, which the runner does not answer" (`server/scripts/e2e-runner.ts`, `tendJob`, line ~369).

The owner's real server stayed idle for the whole run (report.md, runner.log), so this was not a busy-server stall.

## Why

This is a gap in the test runner, not a fault in the app and not a bad model answer.

- The runner answered the setup question with "React (with Vite)". The TypeScript starter kit has no React installed. So the work cannot pass the typecheck until React is installed, and asking for the package was the correct and expected move (FR70 package requests).
- The app handled it correctly. It recorded the package request, paused the job, and offered `POST /v1/jobs/{id}/package/allow` and `/package/refuse` (`server/src/http/jobRoutes.ts`), exactly as it does for the owner.
- The runner is meant to "do what the owner would". But `tendJob` treats any wait other than `approval` as fatal. An owner would allow a well-known package like `react` here. The runner cannot, so any feature that needs a dependency will stop at this point.

Smaller note, not the cause: the worker asked for `react` but not `react-dom` (or the `@types/*` packages). Typecheck also complains about `react-dom/client`, so a second package request will probably follow once the first is allowed. The runner fix has to handle repeated requests, not just one.

## Proposed fix

Change the runner (`server/scripts/e2e-runner.ts`, `tendJob`) so it answers package requests the way the owner would:

1. When `job.state === "waiting_for_you"` and `job.waiting_for === "package"`, find the newest entry in `job.package_requests` that has no `decision` yet. Call `POST /v1/jobs/{id}/package/allow` once for it (with whatever `confirm` body the route expects), tracked by a key like `${id}:package:${n}` so it is not sent twice. Write the package name, version and reason to the runner log.
2. Keep failing fast on any other wait the runner does not handle (`library_step`, `task_question`), with the same message as now.
3. Add a runner test (next to `e2e-runner-failures.test.ts` / `e2e-runner.test.ts`). In it, a job waits for a package. The runner calls `/package/allow` exactly once per request and the run carries on. A job waiting for `library_step` still fails the run with the current reason.

Optional, safer variant: allow only when the registry is `npm` (or the project language's own registry), and refuse otherwise, so the runner never installs from an unexpected source.
