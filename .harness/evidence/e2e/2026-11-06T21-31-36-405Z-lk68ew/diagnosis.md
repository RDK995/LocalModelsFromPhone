# Diagnosis: a slash inside the step text made four step definitions invisible to Cucumber

## Where it went wrong

The job never got past writing its step definitions. It went through two rounds of four attempts each.

Round 1 (first set of checks, 21:16 to 21:22):
- Attempt 1 failed the typecheck: `Property 'exitCode' does not exist` [job events, 21:17:49.783Z, step_file_checks].
- Attempts 2 and 4 passed typecheck and review, then failed the red gate. A Given step threw `The "paths[0]" property must be of type string, got undefined` before any Then step ran [events 21:19:49.958Z and 21:22:54.622Z, red_gate]. The step file used `path.join(this.projectRoot, ...)`, and nothing ever sets `this.projectRoot` [model_calls[7].reply, the Given for package.json].
- Attempt 3 failed the typecheck: `Property 'stderr' does not exist on type 'Error'` [event 21:20:50.966Z].
- The app then sent the checks back once to be rewritten, as designed [event 21:22:54.623Z checks_sent_back_untestable; server/src/jobs/jobs.ts:2082-2084].

Round 2 (rewritten checks, 21:23 to 21:31). This is the round that got stuck:
- Attempt 1 failed the typecheck: `Property 'vite' does not exist on type '{}'` and a regex backreference error [event 21:25:14.998Z].
- Attempts 2, 3 and 4 all passed the file checks and the review. Then each failed the red gate's dry run with the same four messages. Four steps were "undefined", meaning no step definition matched them [events 21:27:16.857Z, 21:29:26.630Z, 21:31:36.339Z, kind red_gate; message built at server/src/jobs/redGateTypescript.ts:231].
- The four undefined steps are exactly the four feature lines that contain `"src/main.tsx"`. For example: `When I read the files index.html, vite.config.ts, and "src/main.tsx"` [job stuck.output; feature file features/job-f80c1dc1-....feature in the worktree].
- Every other step, none of which contains a slash, was matched [stuck.output: `---U--U-U--U`, 4 undefined, 8 skipped].
- After the fourth failure the job was marked stuck [event 21:31:36.339Z; jobs.ts:2087-2090].

What the red gate expected: every step in the new scenarios has a definition, so the dry run reports none undefined. What it saw on the last attempt: four undefined steps. The model's definitions for those lines were written as literal text, for example `When("I read the files index.html, vite.config.ts, and \"src/main.tsx\"", ...)` [model_calls[16].reply; the same in model_calls[12] and [14]].

## Why

In a Cucumber expression, `/` does not mean a slash. It means "or" between two words. So the model's expression `... and "src/main.tsx"` really says `... and "src` or `... and main.tsx"`. Neither one matches the feature line, which has the whole `"src/main.tsx"`. So Cucumber treats the step as having no definition. The same happens in all four lines with the path in them.

The model kept writing the same thing three times. But the feedback it got never told it why:
- The red gate only says `Step "..." is undefined.` [redGateTypescript.ts:231]. Cucumber's printed hints that follow show `{string}` in place of the path [model_calls[16].request, last user message]. They do not say that the slash is the problem. To the model, its expression looks like an exact copy of the feature line.
- The app already has a check made for this kind of mistake. It runs before the review and the red gate, and it lists feature steps that no definition matches [jobs.ts:1931-1957, M51za]. But that check deliberately skips any TypeScript expression that contains `/`, `(` or `\`. It treats such an expression as "matches everything" and leaves the decision to the red gate [server/src/jobs/scenarios.ts:110-112 patternUnmodelled; stepDefinitions.ts:409-414 and :441]. So it said nothing on all three attempts.
- The step-definition prompt never explains that `/`, `(` and `)` are special in a step expression [stepDefinitions.ts:443-584, system message and the "not written yet" text].
- The review model also passed all three attempts [events 21:27:15.825Z, 21:29:25.859Z, 21:31:35.584Z step_definition_review].

So the main cause is the app's code. The one check built to catch an unmatched step stands aside exactly when a slash is involved, and the red gate's message does not explain the cause. The model is partly to blame, because it ignored Cucumber's `{string}` hints three times. But it was never told what was wrong.

Round 1 had a separate problem, caused by the model's answer: `this.projectRoot` is never set. The gate's message showed the error, and the model repeated it. That round ended in the send-back as designed, so it did not cause the stuck job.

The test setup is not the cause. The owner's real server stayed idle [runner.log 21:01:58.049Z; report.md], and the feature file and project were as expected.

## Proposed fix

Recommended (app code, small): make the step-matching check catch a slash used as if it were literal, and say why.

- Where: `unmatchedNewSteps` in server/src/jobs/stepDefinitions.ts (around lines 415-447), plus one extra sentence in the "Unmatched feature steps" message in server/src/jobs/jobs.ts:1950-1955.
- What changes: for a TypeScript expression that `patternUnmodelled` would skip only because of `/`, test the new step against the expression with the slash taken literally. If that literal reading matches the feature line exactly, Cucumber will not match it, because neither side of the "or" can contain a slash. So report the step as unmatched instead of "matches everything". The message then adds: "In a step expression `/` means 'or' and `( )` mark optional text. For quoted text such as \"src/main.tsx\", write `{string}` and take it as a `string` parameter, or write the slash as `\/`."
- Why it is safe: it only fires when the slash is used as if it were a real slash. A real "or" (for example `cucumber/cukes`) does not match the feature text when read literally, so that case keeps working as it does today.
- Test that would show it works: a new unit test for `unmatchedNewSteps`. Give it a job whose new step is `When I read the files index.html, vite.config.ts, and "src/main.tsx"`. A written definition `When("I read the files index.html, vite.config.ts, and \"src/main.tsx\"", ...)` must come back as unmatched. The `{string}` version must come back as matched. A real "or" expression must still count as matched. Then re-run this e2e feature and expect the job to get past the red gate's dry run.
- Cost: about 20 lines of code plus one test file. It changes app code only. It would not need any existing test's assertions changed, because the behaviour of a real "or" expression stays the same.

Alternative (prompt only): add one sentence to the step-definition prompt in stepDefinitions.ts saying `/` and `( )` are special in an expression and quoted text should be written as `{string}`. It costs one line and changes no logic or test assertions. But it is less certain, because this model already ignored Cucumber's own `{string}` hints three times.
