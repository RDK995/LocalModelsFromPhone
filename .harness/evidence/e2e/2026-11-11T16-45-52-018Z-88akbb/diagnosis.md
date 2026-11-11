# Diagnosis: run 2026-11-11T16-45-52-018Z-88akbb (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

The run stopped during the task stage of the first job ("Create a basic React page component that renders a header"),
with the job waiting on a task question that the runner does not answer.

What happened, in order:

1. Task 1, attempt 1: red passed (`src/App.test.tsx` failed as it should). Green then failed at the scenarios check
   because react and react-dom were not installed yet.
2. Attempts 2 and 3: the worker asked for react, react-dom and @types/react (all allowed), made `src/App.test.tsx`
   pass, then spent its 12 turns on a self-written `features/steps/header.steps.ts` that does not type-check.
   The menu step file already covers every step of the scenario, so that file was never needed.
3. 17:11:58: the planner split the task. The worktree went back to the last commit, so `src/App.test.tsx`
   was gone ("(new file, does not exist yet)" in the red prompt). Sub-task 1 inherited the parent's ladder, which had
   already used its split.
4. Sub-task 1, attempt 4, red stage: in five turns the worker ran one search, read `tsconfig.json`, `package.json`
   and part of `features/steps/ken-menu.steps.ts`, and then sent
   `{"action":"finish","summary":"Created the React App unit test file at src/App.test.tsx ..."}` without sending
   any edit. The summary was untrue.
5. `checkRedStage` (`server/src/jobs/taskRedGreen.ts:99-100`) turned it down: "there was no test change;
   src/App.test.tsx is the same as before". In `server/src/jobs/jobs.ts` (the `finished && stage === "red"` branch,
   around line 3624) a failed red check ends the attempt at once (`return failed(red.reason)`). The ladder was
   already past its split, so it went to its last rung, `askTaskQuestion`. The job became `waiting_for_you` /
   `task_question` at 17:12:43, and the runner stopped there.

## Why

The direct cause is the model's answer, not the code. In the red stage the worker said "finish" and claimed it had
written the test, but it never sent an edit to the test file.

The code turned a cheap slip into a fatal one. A red-stage finish with no change to the test file is caught before any
lint or test runs, so nothing was checked yet. Even so, it uses up a whole ladder attempt. Here it was the last attempt
before the owner question, so one bad turn ended the job. The worker still had turns left in that attempt (it used 5
of 12), and it could have written the test if it had been told in the same conversation that the file was still empty.

What made the split attempt fragile, for context only (not the stopping fault): the split threw away the red test
that had already passed in attempts 1-3. The new sub-task had to write the same test again from nothing.

## Proposed fix

Code fix, in the worker turn loop in `server/src/jobs/jobs.ts`.

When the worker sends `finish` in the red stage and the test file has not changed (or does not exist), do not end the
attempt. Treat it like any other rejected action inside the same attempt: no ladder attempt is used, and the reply
goes back to the worker as feedback. For example: "`src/App.test.tsx` has not been written yet (it is still the same /
does not exist). Send `{"action":"edit","path":"src/App.test.tsx","content":...}` with a failing test, then finish."
The conversation then goes on, within the normal turn cap and loop guard.

To do this, split the "no test change" case from the other red turn-downs. A small `RedResult` flag (like the existing
`passedAtOnce`) lets the caller tell it apart without matching on the reason text. Red failures that mean something
(other files changed, lint, the test passes at once, the content check) keep their current handling.

To avoid an endless finish loop, allow at most two such in-attempt bounces per attempt (or leave it to `detectLoop`).
After that, fail the attempt as today.

Tests to add: (a) a red-stage finish with no test edit, followed by a real edit and finish, passes red in the same
attempt, and `ladder.attempts` does not go up; (b) repeated finishes with no test edit still end the attempt after
the limit.

No prompt-only change is proposed, because the gap can be closed in code.
