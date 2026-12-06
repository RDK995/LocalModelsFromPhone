# Diagnosis: run 2026-11-11T19-07-04-960Z-rr9vcm

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Jobs 1 to 3 (header, input and button, success message) were all approved. Job 4, "Add E2E test"
(1db307f8-0287-452b-983b-0d22762be565), got stuck in its second task. In the end the job asked a
task question, "How should we handle the e2e.spec.ts file that is conflicting with the current test
runner?" (delete it, rename it to `.disabled`, or move it), and the runner does not answer task
questions, so the run stopped with the feature still in state "running".

Timeline of job 4:
- The frozen scenarios fix the file name: "the file `tests/e2e.spec.ts` exists / contains data-testid,
  input, button, success". The other scenario, "Verify Playwright E2E test execution" (`bun run test`
  succeeds), was relabelled keeps_working because it passed before the work.
- Task 1 (unit test in `src/App.test.tsx`) went red, green and refactor without trouble.
- Task 2 wrote `tests/e2e.spec.ts` with `import { test } from "@playwright/test"`. The server allowed
  `@playwright/test@1.51.0` to be installed.
- After that, every unit check (`bun test`, exit 1) failed in the same way, through one retry, one fresh
  retry and a split into two smaller tasks:
  `tests/e2e.spec.ts: # Unhandled error between tests ... Playwright Test did not expect test.describe() to be called here.`
  (7 pass, 1 fail, 1 error, 3 files.)

## Why

`bun test` collects every `*.spec.ts` file as well as every `*.test.ts` file. So it picked up the
Playwright spec `tests/e2e.spec.ts` and ran it inside bun's own test runner. Playwright's `test` and
`test.describe` throw when they run outside the Playwright runner, so the project's unit check can
never pass while that file is there. The frozen scenario also requires that exact file to exist, so
the model could not get out of this by renaming or deleting the file. No edit to the file's content
could fix it either. The model's code was not wrong as a Playwright test. The fault is in how the
server sets up the job: it installs Playwright and accepts a Playwright `*.spec.ts` file, but then
runs every test file in the project under `bun test`. The same clash also breaks the keeps_working
scenario `bun run test`, because the starter kit's `test` script is the unit test runner.

The model's question was reasonable, but none of its three options could work: each one removes or
hides `tests/e2e.spec.ts`, and the frozen scenarios need that file.

## Proposed fix

A code fix, in the same place where the server already writes `bunfig.toml` `[test]` settings for
TypeScript jobs (`server/src/jobs/domTestPreload.ts`, called from `server/src/jobs/jobs.ts` before the
unit check):

1. Find Playwright specs. Before each unit check (and after any allowed package install), scan the
   worktree's test files for a real import of `@playwright/test`, using the same import parsing that
   `needsDomTestPreload` uses, so comments and strings do not count.
2. Keep them out of `bun test`. When any such file exists, the server writes a `[test]` ignore entry
   for those paths into `bunfig.toml` (bun's test path ignore setting). That way plain `bun test` and
   `bun run test` both skip the Playwright specs. Record an event, and add a line to the worker's
   feedback ("the server kept tests/e2e.spec.ts out of bun test; it is a Playwright spec"), the same
   way the happy-dom and jest-dom preloads do. If the installed bun version does not support an
   ignore setting, the fallback is for the server's own unit check to run `bun test` with an explicit
   list of the project's test files minus the Playwright specs. A `bunfig.toml` shape the code does
   not handle is reported as not set and never blocks the job, as with the existing preloads.
3. Add a guard for the question step. When a task question's options all delete, rename or move a
   file that a frozen scenario requires, the server should not wait on the owner. It should treat
   the question as a failed attempt and give the feedback above, because none of those choices could
   ever be accepted.

Tests to add: a worktree with `tests/e2e.spec.ts` that imports `@playwright/test`, plus one ordinary
`src/*.test.tsx`. After setup, `bun test` runs only the ordinary file and exits 0, and `bunfig.toml`
keeps any existing preload entries.
