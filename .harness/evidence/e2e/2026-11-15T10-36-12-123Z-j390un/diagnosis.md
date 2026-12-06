# Diagnosis: run j390un (e2e-front-end-screen), job 3 stuck

## Where it went wrong

Job 3 ("Add submit button and success message") got stuck on its second task after 5 attempts. But the fault is earlier, in the scenarios stage, before any code was written.

The feature plan gave job 3 a good check: open `src/App.tsx` in the simulated page, click the button "Submit", and look for the text "success message". The scenario reviewer said three times that this "requires a browser", which is wrong: those menu steps run in a simulated page, not a real browser. The server sets that objection aside for a job's *own* menu-only open/type/click scenarios (FR172 (5), `server/src/jobs/jobs.ts` ~5621-5638), and it did so for the job's `keeps_working` scenario. It did not do so for the job 3 check, because that check is a put-in *feature check*. The set-aside filter skips feature checks on purpose (`!featureCheckNames.has(s.name)`). So the objection went to the FR130/FR131 untestable send-back instead (`jobs.ts` ~5702-5716, event `checks_sent_back_untestable` at 11:08:43).

The rewrite then replaced the good check with one that can never pass:

```
When I run the project command "bun run test"
Then the command succeeded
And the command output contains "success message"
```

`bun test` does not print the names of tests that pass. A run that passes prints only the totals, as the logged output shows: `stdout: "bun test v1.4.0\n"; stderr: "$ bun test\n\n 4 pass\n 0 fail ..."`. The words "success message" show up only when the test named "shows a success message..." *fails*, and then "the command succeeded" fails instead. Review 5 objected ("tests the test tooling"), but that objection was set aside as unanswerable, and the check was approved and frozen.

Task 1 did the real work and passed (commit 6e1dab7: button, message and unit test all green). Task 2 then failed the frozen scenario every time: `ken-menu.steps.ts:160`, "the command output contains", false. That check could not be met. The worker then tried other things: it edited the protected `src/App.test.tsx`, which the file guard restored. After the split it wrote a new `package.test.ts` with JSX in a `.ts` file, and later with `AppType` undefined. Each attempt was a dead end until the attempt cap.

## Why

There are two causes, and both are in code. The model answers set them off, but code let them through.

1. **A feature check is not covered by the browser-objection set-aside.** The scenario reviewer (model) was wrong to say an open/click/read-text check needs a browser. The server already knows how to dismiss that objection, but only for a job's own scenarios. When a feature check uses only menu steps that run in the simulated page, the same objection goes to the rewrite path, and the rewrite throws away a check that worked.
2. **Nothing rejects a check that cannot pass.** The check menu accepts "run the unit-test command, then the output contains <any text>". With bun's test runner, passing output never holds test names. So "succeeded" plus "output contains <a test's words>" can't both be true. The red gate only proves that the check fails before the work. It does not prove the check *can* pass after the work. The rewrite was a bad model answer, but a code check could have caught this whole kind of check.

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Proposed fix

These are code fixes, not prompt wording.

1. **Use the browser-objection set-aside for feature checks too** (`server/src/jobs/jobs.ts`, FR172 (5) block). If a failed reason names a feature check where `isMenuInteractionScenario(check, menuPhrases)` (or `isRenderStepScenario`) is true, and the reason is untestable or cites only rule 7, set it aside the same way, before the FR130 untestable send-back. The menu's open/click/page-text steps run in the simulated page, so the objection is always wrong for them. This keeps the feature plan's good check for job 3.
2. **Reject an output-contains check after a unit-test command when the text can only appear on failure** (`server/src/jobs/checkMenu.ts`, proposal validation). Reject a scenario that runs the project's unit command, or a `bun run <script>` whose package script is `bun test`, and then uses "the command output contains {string}" with text other than the runner's summary words ("pass", "fail", "expect() calls", "Ran N tests"). The reason can say: "a passing test run does not print test names; check the page or a file instead". The proposer then gets a rejection it can fix, instead of an approved check that no task can ever meet.

Add a replay test for each: the job 3 feature check from this run, with the reviewer's "requires a browser" reason, gets set aside (1). The rewritten `bun run test` / output contains "success message" scenario gets rejected at validation (2).
