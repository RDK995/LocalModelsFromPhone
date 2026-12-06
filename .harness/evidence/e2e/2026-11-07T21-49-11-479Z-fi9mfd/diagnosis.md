# Diagnosis: run 2026-11-07T21-49-11-479Z-fi9mfd

## Where it went wrong

The run stopped on the feature's first job ("Set up Vite and HTML entry point", job f356819d). That job was stuck after its step definitions failed their checks four times. The owner's real server stayed idle for the whole run, so this was not a stall caused by a busy server.

The approved checks contained two Then steps with double-quoted values. The server had quoted them on purpose because they contain a slash:

- `Then vite.config.ts imports "@vitejs/plugin-react" and passes it to the plugins array`
- `Then index.html contains a script type module tag with src referencing "/src/main.tsx"`

The step-writing model went wrong on these two lines in both rounds of the job:

- First round (proposal 1, attempts 1-4): the lint check failed on a parse error, then the step-matching check failed twice ("no definition matches Given the project source files are present", and then the "it imports ..." line). The step-definition review on attempt 4 found that the file had been cut off. The checks were sent back and rewritten as proposal 2.
- Second round (proposal 2), model calls 14-17:
  - Attempt 1: the model copied the sentence into a double-quoted string without changing it: `Then("vite.config.ts imports "@vitejs/plugin-react" and passes ...", ...)`. The inner quotes end the string early, so biome reported parse errors (lint exit 1).
  - Attempts 2 and 3: the model escaped the quotes on the first line (`\"@vitejs/plugin-react\"`). It left the second line broken both times, ending in `"/src/main.tsx""`, and lint failed again with the same error at 48:87.
  - Attempt 4: the model removed the quotes from both expressions (`... imports @vitejs/plugin-react and ...`, `... referencing /src/main.tsx`). Lint passed, but the step-matching check found that neither line matched the feature text, which still has the quotes. This was the fourth and last attempt, so the job became stuck and the feature was paused.

## Why

The main cause is the model's answer (qwen3-coder-next), not a fault in the server's checks. Every check worked as designed. Lint correctly rejected code that would not parse. The matching check correctly rejected expressions that do not fit the feature text, and its message even says "quotes included".

The model never used the one form that works: `{string}` for each quoted value, with a string parameter on the function. Escaping the quotes would not have been enough either. In a cucumber expression, `/` means "or", so `\"@vitejs/plugin-react\"` written literally still would not match.

The prompt and the retry feedback make this mistake easy:

1. The step-definitions request shows `{string}` only inside the farewell example. It never states the rule that every double-quoted value in a feature step must be written as `{string}` in the expression and never copied in with its quotes. The scenario stage adds those quotes automatically around words that contain `/` (quoteSpecialWords in server/src/jobs/scenarios.ts), so this situation will come up often.
2. When lint fails because a quoted step sentence was pasted into a double-quoted string, the feedback is only biome's raw parse error ("expected `,` but instead found `""`"). It gives the model no hint about the real fix. The model spent three of its four attempts on the parse error and fixed it in the worst way, by deleting the quotes.
3. The hint about `{string}` in LITERAL_SLASH_HINT (server/src/jobs/stepDefinitions.ts) is added only when a line fails to match because a slash was copied literally. Here the quotes had been removed, so that hint did not fire. The matching failure also came on the last attempt, so the model had no turn left to act on it.

## Proposed fix

This is a prompt and feedback change in the step-definition stage. The checks themselves should stay as they are.

1. Add an explicit rule to the step-definitions request (stepDefinitionsRequest in server/src/jobs/stepDefinitions.ts), for TypeScript and Python alike: "Each double-quoted value in a feature step, such as \"@vitejs/plugin-react\" or \"/src/main.tsx\", must be written as {string} in the expression, with one string parameter per {string}. Never copy the quotes or the quoted text into the expression, and never remove them." Add a one-line example built from a quoted value that contains a slash, for instance `Then("index.html references {string}", (src: string) => ...)` for `Then index.html references "/src/main.tsx"`.
2. When the step-file lint fails with a parse error on a line that opens a step definition (`Given(` / `When(` / `Then(` / `@given` ...), and that line's step sentence holds a double-quoted value from an approved step, add the same {string} hint to the "Your previous attempt was rejected" feedback, before the raw lint output.
3. In the step-matching failure (server/src/jobs/jobs.ts, the "Unmatched feature steps" message near line 1952), check each unmatched line against each expression with the quotes taken out of the feature line. If they then match, add a short hint: "Your expression dropped the quotes; write {string} for each quoted value." This helps a run where that check fails before the last attempt.

Tests should cover these cases: (a) the new rule appears in the request whenever an approved step holds quoted text, (b) a parse error on a step line with quoted text adds the hint, (c) an expression that matches only with quotes removed adds the dropped-quotes hint.
