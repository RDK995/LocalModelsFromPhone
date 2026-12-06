# Diagnosis: e2e-front-end-screen run 2026-11-07T20-44-47-033Z-1ouptl

The owner's real server stayed idle the whole run, so this is not a busy-server stall.

## Where it went wrong

The job had to create one small page, src/index.html. Questions, scenarios, step definitions and the plan all went through. The single task uses the "red then green" rule: first write a test that fails because the page does not exist yet, then write the page.

The worker wrote a correct failing test at once (the second fresh attempt, model call 39). Running it failed with "no such file", which is exactly what the red stage wants. But the worker never sent the `finish` action, and in the red stage only `finish` starts the red check and the move to green. So for the rest of that 12-turn attempt (calls 40-50) it ran `bun test kit-placeholder.test.ts` eleven times and got the same failure each time. The attempt ran out of turns, the task was split, and in the split task (calls 52-63) the worker tried twice to write `src/index.html`. Both times it was rejected as "not one of this task's files" because red-stage edits are limited to the test file. It then asked for a package (`fs-extra`) "to create src/index.html", which was allowed and installed twice for nothing. It ran out of turns again. The server then raised a task_question for the owner, and the test runner does not answer those. The run stopped there with the job in `waiting_for_you`.

## Why

Mostly the code. The model did write the right test. What it lacked was a clear signal that a failing test means it is done.

1. **The red stage never tells the worker that a failing test is success, or that it should now finish.** In `server/src/jobs/jobs.ts` (task attempt loop, around lines 2847-3016), the red-stage opening message says "The test must fail because the code is not written yet". When the worker then runs the unit check, the result comes back as a plain failure: "exited 1", marked as an error turn, with no red-stage note. The model reads that as "fix it". It is not allowed to fix it in this stage, so it keeps re-running the check. The red stage only moves on after a `finish`, and nothing reminds the model to send one. In calls 54/58 the model shows this confusion directly: it tries to write the page during the red stage.

2. **The loop guards cannot catch this repeat.** `detectLoop` in `server/src/jobs/loopGuards.ts` stops an attempt after 4 identical action+result pairs, or 3 identical errors. Each `bun test` output includes a changing timing figure (`[0.41ms]`, `[0.44ms]`, `[18.00ms]`, `[25.00ms]` ...). So no two results match, and 11 identical commands in a row went unnoticed. The attempt burned its whole turn budget instead of ending early with a clear reason.

3. Smaller model mistakes, not the main cause: the test reads `join(import.meta.dir, '..', 'src', 'index.html')`. That path points outside the project, because the test file sits at the project root. The test would have failed even after a correct green stage. The model also asked for a pointless package, and the runner allowed it.

## Proposed fix

1. **Red-stage nudge (main fix, `server/src/jobs/jobs.ts`).** While `stage === "red"`, if a unit check (`check: "unit"`, or a `command` that runs the task's unit test command) exits non-zero, do not treat it as an error turn. Add to the feedback: "This is the red stage: the test failing now is what is wanted. Send {\"action\":\"finish\",\"summary\"} to have the red stage checked and move on to the green stage, where you write the code." Also add one line to the red-stage opening message: "When your test fails because the code is missing, send finish." Optionally, after one such failing run, end the red stage automatically by running `checkRed` the same way `finish` does.

2. **Loop guard ignores timings (`server/src/jobs/loopGuards.ts`).** Before comparing results in `samePair` / the same-error check, remove run timings such as `[0.41ms]`, `[25.00ms]` and `0m 0.010s`. Then the same command with the same failure counts as a repeat, and the attempt stops after 4 turns, not 12.

3. (Optional, prompt) Tell the red-stage worker that the test file sits at the project root, and that paths to project files must be built from the test file's folder without going up a level.

A focused test for (1): a red-stage attempt where the worker writes a failing test and then runs the unit check should get feedback telling it to finish. For (2): four identical `bun test` results that differ only in timing should trigger the repeat guard.
