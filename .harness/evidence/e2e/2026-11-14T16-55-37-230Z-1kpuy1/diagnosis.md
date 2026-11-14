# Diagnosis: e2e-front-end-screen run 2026-11-14T16-55-37-230Z-1kpuy1

## Where it went wrong

Job 2 ("Implement text input", job c7a8f625) got stuck on its only real task: add a text input under the header in `src/App.tsx`. It used all 5 attempts and the feature paused. Job 1 had been approved. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

Two locked checks wanted two different shapes for the same file, and nothing in the job noticed:

- The unit test (`src/App.test.tsx`, locked at red) calls `new App().render()` and expects a string. That is a plain class with a `render()` method, carried over from job 1.
- The frozen scenario "Text Input Field" uses the menu step `I render the component in "src/App.tsx"`. That step draws the file's **default export, which must be a React component function**.

The job record shows the model going back and forth between the two shapes:

- Attempts 1 and 3 (server green checks): the unit test passed, the scenario failed. In attempt 1 React was missing. In attempt 3 the error was `"src/App.tsx" has no default export that is a component function`.
- Attempt 2, 17:40:08–17:40:22 (commands the worker ran itself, logged as `worker_command`): after a switch to a React component, the scenario **passed** (`4 steps (4 passed)`), but the locked unit test failed with `new App().render is not a function`. The model then switched back to the class.
- Attempts 4 and 5 (after the task was split, the red test was re-locked, and a stand-in answer said "try again"): the same pattern in the worker's own runs. Unit test passes, scenario fails with "no default export". Each attempt ran out of 12 turns without finishing.

## Why

This is a code gap, not just a weak model answer. The server already has a guard for exactly this case: FR200, `scenariosClash` in `server/src/jobs/jobs.ts`. When a locked red test and the frozen scenarios cannot both pass, it unlocks the test and sends the task back to red so the test can be rewritten. That guard never fired, for these reasons:

1. `scenariosClash` only learns from the server's own green checks, which run when the worker says it has finished. It needs both halves for the same locked test: one run where the unit test passed and the scenarios failed, and one where the unit test failed and the scenarios passed.
2. The server's green checks only ever saw the first half. The second half (scenario passes, unit test fails) appeared only in commands the worker ran itself mid-attempt (`check: "worker_command"`, pushed at `jobs.ts:3910`). Those records are never fed into `clashMemory`. The worker saw the unit test fail and undid the React change before finishing, so the server never saw that state.
3. The memory is also keyed by the locked test's hash. After the split at 17:42:32 a new red test was locked, so even the half that had been seen was dropped.

The model's choices made it worse: it kept the old class-and-string test design and never found the shape that satisfies both checks (a named `App` class plus a default-exported component). But the run stalled because the server had proof of a clash in its own job record and did not act on it.

Upstream factor (not the stopper): job 1 was meant to build a React page, but its approved scenario ended up as a file-text check ("`src/App.tsx` contains `header`") instead of the render check from the first checks proposal. So nothing forced job 1 to use React. It shipped a string-rendering class and a test built on it, and job 2's render check then disagreed with that.

## Proposed fix

A code fix: make the existing FR200 clash detector use the worker's own check runs.

1. Where a `worker_command` record is pushed (`jobs.ts:3910` and `:4284`), if the task has a locked red test (`job.protected_tests`), match the command against the task's unit test command and its scenarios command (`bun run scenarios --name ^<scenario>$`). Then update `ctx.clashMemory` for the task, keyed by the locked test's current hash, the same way `scenariosClash` does now:
   - unit test ran and failed while a scenarios run passed → set `unitFailScenariosPass`;
   - scenarios ran and failed while a unit test run passed → set `unitPassScenariosFail`.
   Only pair two runs if no file in the task's files changed between them. Otherwise leave each run as its own evidence, as now.
2. Once both halves are known, run the same scenarios-clash send-back on the worker's next turn, without waiting for it to finish: unlock the test, reset the worktree, remove the test file, set stage to red, and send the `scenarios-clash` feedback. Then the test gets rewritten to the React shape the scenario needs.
3. When a test is re-locked after a split, compare its content with the old locked test (or the shared import and call shape). If it still has the same clash, keep the clash memory instead of starting from nothing.
4. Add a regression test that replays this run: worker runs where the scenario passes and the unit test fails, then worker runs where the unit test passes and the scenario fails, all under one locked test. The task must go back to red inside the attempt, not use up the turn cap.

A second, smaller code fix for the upstream factor: if the feature's answers say a UI framework (React here) and a job's planned checks swap a render step for a file-text check, keep at least one render-step scenario for the first job that builds the screen. Then job 1 has to produce the component shape that later jobs rely on.
