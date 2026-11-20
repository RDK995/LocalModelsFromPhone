# Diagnosis: run 2026-11-20T08-09-54-946Z-h2jqf4 (e2e-front-end-screen)

Two traps: (1) the failure that ended the run, job 2 (00d3735b) task 1 stuck at its 5-attempt cap; (2) the one helped answer, task 1's question "The task failed after 12 turns. How should we proceed?". The real server stayed idle the whole run, so this is not a busy-server stall.

## Where it went wrong

Job 1 (8bc3cb31) finished. Job 2 (00d3735b, "Implement submit logic") was approved with this check scenario:

    Scenario: Submitting the form logs the typed value to the console
      Given the project folder has a package.json
      When I type "Test Value 123" into "input[type=text]"
      And I click the button with the text "Submit"
      And I open the component in "src/App.tsx"
      Then the command output contains "Test Value 123"

That check can never pass. "the command output contains" reads the output of an earlier "I run the project command" step, and this scenario runs no command. Every scenarios check failed the same way (features/steps/ken-menu.steps.ts:165): `the command output contains "Test Value 123": no project command was run before this step`. The steps are also in the wrong order: it types and clicks before it opens the component. And the menu has no step that checks what the page logs to the console, so the job's goal could not be written as a working check anyway.

The worker's own code and test were fine. Its unit test caught `console.log("hello world")` and passed; lint, typecheck and the full unit run all passed. Only the locked scenario failed. The task kept hitting it for 12 turns per attempt until the 5-attempt cap. Then the job became stuck and the feature paused.

Trap 2, the helped answer: after attempt 3, the planner gave no usable split, so the task asked "The task failed after 12 turns. How should we proceed?" The stand-in chose "Check the test file and fix any issues before retrying". Its reason was right (the check never runs a project command), but no option could help. The check file is frozen, so attempts 4 and 5 failed in the same way. The question only came up because nothing upstream had refused the impossible check.

## Why

The cause is the model's answer, which the code let through. The scenario writer (stage: scenarios) put "the command output contains" in a scenario that runs no command. It also typed and clicked before opening the component. It was trying to say "the typed value is logged to the console", and the menu has no step for that.

The code gaps:
- `checkMenuProposal` (server/src/jobs/checkMenu.ts) has an FR236 rule for an output check after a test-runner run. It has no rule for an output check with no "I run the project command {string}" step before it in the same scenario. It also has no rule for a type, click, field or element step that comes before any "I open the component / I open the page" step. So the proposal passed validation.
- The scenario reviewer did object, but it objected for other reasons (needs a browser; tests an implementation detail), and both objections were set aside. Neither one was about the real problem.
- The red gate before freezing reported "menu checks: passed" without spotting a check that fails no matter what the code does. Nothing told the repeated "no project command was run before this step" failure apart from a normal code failure. So the task burned 5 attempts and asked a question that had no useful answer.

## Proposed fix

Code first. All of this is mechanical, with no prompt wording changes.

1. Scenarios stage (main fix): in `checkMenuProposal`, for the TypeScript menu and the Python menu alike, walk each scenario's steps in order and refuse the proposal with a clear reason when:
   (a) "the command output contains {string}", "the command succeeded" or "the command failed" appears with no earlier "I run the project command {string}" in the same scenario. Reason: "...checks a command's output, but this scenario runs no command; add 'When I run the project command ...' first, or check the page instead."
   (b) "I type {string} into {string}", "I click {string}", "I click the button with the text {string}", "the field ... has the value ...", "the element ... has the text ...", or an alert step appears before any "I open the component..." / "I open the page..." step. Where the only problem is order (the open step comes later in the same When group), auto-correct by moving the open step to the front of the When group and record it the way `checks_menu_steps_moved` does now.
   The refusal sends the writer back for a rewrite through the normal retry path. Add unit cases next to the FR236 cases in server/src/jobs/checkMenu.test.ts.
2. Add a menu step for console output, since "logs to the console" is a common front-end goal and the writer reached for the nearest step. Add a step "the console logged {string}" to the TypeScript menu and to features/steps/ken-menu.steps.ts. It records console.log/info/warn/error per scenario after an open step, the same way the M63zzzzzzv alert steps record window.alert.
3. Task stage (safety net for trap 2): when a scenarios check fails with a step-definition error that says the check itself is impossible ("no project command was run before this step", "no page was opened"), treat it as a locked, unwinnable check. Stop the task straight away with that reason, or send the job back to scenario writing. Don't retry, and don't ask the owner a question whose options can't change a frozen file. That way the helped question would never have come up.

Fix 1 alone would have stopped this run's fault before the job was approved.
