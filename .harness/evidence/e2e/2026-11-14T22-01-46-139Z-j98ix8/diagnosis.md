# Diagnosis: run 2026-11-14T22-01-46-139Z-j98ix8 (e2e-front-end-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

Job 1 ("Create basic screen structure") got stuck on its second task after the task was split, and the feature paused.

1. The plan had one task: write `src/App.tsx` (an `h1` "Welcome" and a text input) with its unit test `src/App.test.tsx`. Its first
   red stage held. Its green attempts 1-3 ran out of turns (the worker's test read `App.toString()`, then the scenario needed
   `react-dom` and a default export).
2. At 22:33:27 the task was split into: task 1 "Set up TypeScript configuration and project dependencies" (files `package.json`,
   `tsconfig.json`, no scenarios, no test file) and task 2 "Implement the App component" (file `src/App.tsx`, scenario
   "Verify basic screen structure", test `src/App.test.tsx`). The worktree was reset to the last commit.
3. In task 1 (the setup task) the worker's second action (model call 46) wrote the whole of `src/App.tsx`:
   `<input value={text} onChange=... />` with **no `type="text"`**. The file guard accepted this because every task may change
   any file its job may change (`jobFiles`, FR224), the setup task's checks were only lint, typecheck and `bun test` (it has no
   scenarios), and the change was committed as task 1 (`ca9b1e4`).
4. Task 2 started with its code already written. Its worker wrote a red test for the heading and the input; it passed at once.
   The already-done path (`checkRed`, `jobs.ts` ~5011-5030) correctly saw that the earlier commit had changed `src/App.tsx`
   and ran the task's checks (22:36:48): lint, typecheck and unit passed, but the frozen scenario failed with
   `the page has an element "input" with the attribute "type" set to "text": no "input" element has it (found: [null])`.
   Because the checks did not all pass, the run fell through to the plain "passed-at-once" turn-down: "Red stage: the new test
   passed before any code was written…".
5. The task question's answer and attempt 4 changed nothing. In attempt 5 the worker said so itself: "tests passed because App
   already exists … App.tsx is already implemented." Attempt 5 got the same turn-down and the task hit its 5-attempt cap.

## Why

Two things together, both in the code's handling rather than a one-off bad model answer:

- **The setup sub-task was allowed to build the next sub-task's work.** After a split, the first sub-task may still write files
  that only a later task of the job owns. Here it wrote `src/App.tsx`, untested and incomplete (no `type="text"`), and nothing
  stopped it because a task with no scenarios is never checked against the scenario that file exists for. (The worker writing
  the component during a "setup" task is the model's choice, but the code lets it through and commits it.)
- **The "half done by an earlier task" case has no way forward.** When the red test passes at once because an earlier task
  already wrote this task's file, the code only has two outcomes: "already done" (all checks pass) or "turn the red test down".
  When the code is there but a frozen scenario still fails, the only real failing check is that scenario. The red stage keeps
  demanding a new failing unit test, and the worker is never told which behaviour is missing (the turn-down text does not
  carry the failing scenario line). So the worker keeps testing what already exists, the test keeps passing, and every attempt
  is lost to the same turn-down. The task question ("write a test that fails until the code exists") could not help either,
  because the code already exists.

## Proposed fix

Code fixes, in the order I would build them:

1. **Partly-done red (main fix), in `checkRed` in `server/src/jobs/jobs.ts`.** In the passed-at-once branch, when `earlier` is
   true (an earlier task listed or committed one of this task's files) and `checkOnlyTaskPasses` fails only on the task's
   frozen scenarios (lint, typecheck and unit pass), do not turn the red test down. Accept the red stage as held: lock the
   test as usual, record a new event (for example `red_partly_done`, a new row in `redRules.ts`) and go straight to green with
   the failing scenario output as the failure the worker must fix. The failing frozen scenario is a genuine, server-owned red
   check, so test-first is still honoured. If the failure is anything other than the task's scenarios (lint, typecheck, unit),
   keep today's turn-down.
2. **Name the missing behaviour when turning down (smaller, also mechanical).** When the passed-at-once turn-down does happen
   after the already-done check ran, append the first failing scenario step line from that check run to the reason the worker
   sees (here: the `input` has no `type` attribute equal to `text`), so a red test aimed at what is actually missing is possible.
3. **Keep a split's setup sub-task out of later sub-tasks' files (prevention).** In the file guard for a task, treat a file that
   is listed only by a later task of the plan, and by no earlier or current task, as not this task's file: undo the change and
   send back "src/App.tsx belongs to task 2; leave it for that task". This keeps FR224's job-wide reading and editing for files
   already shared or committed, and only stops a task from pre-building a later task's own file before that task's checks
   exist to judge it.

Tests: replay this job's shape — a split where the setup task writes the later task's file without the scenario's attribute —
and expect (1) task 2 goes to green on the failing scenario rather than being turned down, and (3) the setup task's write
being undone with the send-back.
