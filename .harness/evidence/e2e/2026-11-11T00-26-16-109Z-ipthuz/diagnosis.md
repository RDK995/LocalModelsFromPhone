# Diagnosis: run 2026-11-11T00-26-16-109Z-ipthuz (e2e-front-end-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

The second job (962ab0f9, "send the input to /api/message, clear the field once the reply is OK") stopped in its second task, in the green stage.
That stage writes the app code that has to make the locked ("protected") test file `src/App.test.tsx` pass.
The unit check `bun test src/App.test.tsx` failed three times in a row with the same error. The loop guard fired (`same_error`).
The fresh retry also failed. The server then asked a `task_question` ("Retry / Debug / Cancel"), and the runner does not answer those, so the run ended FAIL at 01:04:14.

Timeline from the job record (`task_stages`, `events`):
- The planner first split task 1 into two tasks (00:57:29). The first one was "keep the input in state and wire up the click". Its red test (model call 35) asserts the field is empty **straight after** `fireEvent.click`, with no waiting. Its code (call 41) clears the field right away. It was committed as 20ad047.
- Task 2 is "POST to /api/message, clear on success". Its red stage (call 50) kept that earlier test and added a third test. It also added a fetch stub that records into one shared array, `const calls = []`, set once in `beforeAll` and **never reset between tests**. The new test asserts `calls.length` is exactly 1. The red gate passed (01:00:25) and the file was locked.
- In green, every version of `src/App.tsx` failed:
  - When the code clears after the reply (calls 56 and 60, which is what the task asks for), test 2 fails: `Expected "" Received "Hello"`. Test 3 also fails: `Expected 1 Received 2`.
  - When the code clears at once and fetches as well (call 70, a work-around), test 2 passes. Test 3 still fails with `Expected 1 Received 2`.
- The worker saw the test was at fault. It tried three times to rewrite the test (calls 55, 64, 67, two of them marked invalid). Each time it was refused: "src/App.test.tsx is not one of this task's files".

## Why

The locked test file contradicts itself, so no app code can pass it:
1. Test 3 counts fetch calls in an array that test 2 has already added to. Once the button sends a request (which is the whole task), test 2's click records one call. Test 3's click records a second, so "exactly 1" can never hold when the whole file runs. If test 3 ran on its own, it would pass with the call-70 code.
2. Test 2 was written by the previous task. It says "the field is empty right after the click". This task says "empty only after a successful reply". So the correct version of the code fails test 2 as well.

The faulty test was the **model's answer** in the red stage (it wrote a test that leaks state from one test to the next, and it kept an older test the new task overturns). The code part of the fault: the server has no way out when a protected red test cannot pass on its own terms. The existing way back to red (FR200 (2), `scenariosClash` in `server/src/jobs/jobs.ts` ~3578-3655) fires only when the unit test and the frozen *scenarios* disagree. Here the clash is *inside the unit test file*, so the server kept the test locked and spent the retries on code that could never pass. Then it asked a question.

Side note, not the cause: the plan step added `api/message` (a web address, not a file) to the task's file list (`plan_files_added`). The worker then wrote a CommonJS handler file at that path (call 61). This did no harm here, but the plan should not treat a URL path as a project file.

## Proposed fix

Code fix, in the green stage of `server/src/jobs/jobs.ts`, next to the FR200 (2) clash path: **find out mechanically when the protected test file is at fault, and send it back to red once per task.**

1. **Isolation check after a failed green unit check.** Take the failing test names from the bun output (the `(fail) <describe> > <name>` lines). Re-run each one alone (`bun test <file> -t "^<full name>$"`, at most a few, inside the same tree). Do this once per locked-file hash, the way `clashMemory` already works. If a test **passes alone but fails in the full file**, the test file leaks state between tests. That is a test defect no code change can fix. In this run, test 3 passes alone under the call-70 code.
2. When the check finds a leak, do what the scenarios-clash path does:
   - record an event (e.g. `red_test_isolation_clash`, naming the tests);
   - unlock the file and reset the tree to the last commit;
   - go back to red with plain feedback: "test X passes alone but fails after the other tests, because they share state (for example a list of calls that is never cleared). Reset shared mocks and recorded calls in `beforeEach`." Allow this once per task, like `ctx.scenarioClashes`.
3. **Backstop for the other half (an earlier task's test that the new task overturns).** If the loop guard fires or the fresh retry fails in green, and the worker tried to edit the protected test file during that attempt (refused edits to the test path are already detected at the "not one of this task's files" refusal), send the test back to red once per task, with the unit failure output, instead of going straight to `task_question`. Red may then rewrite the earlier task's assertion to match the new task's goal. The scenarios stay frozen, so they still guard the behaviour the owner approved.
4. Small, separate tidy-up: in the plan's `plan_files_added` step, do not add a path to `files` when it has no file ending and matches an endpoint named in the request (here `/api/message`).

Tests for the fix should replay this run's locked test file and the call-70 `App.tsx`. Expected result: the isolation check marks test 3 as leaking, and the job goes back to red instead of asking a question.
