# Diagnosis: e2e-front-end-screen, run 2026-11-08T00-02-22-848Z-yqctm8

## Where it went wrong

The questions, plan and checks (scenarios) all went through, and the owner's real server stayed idle the whole run. The job
(67170a4c, "Scaffold Vite + React entry point") then got stuck writing its step definitions: all
`MAX_STEP_DEFINITION_ATTEMPTS` = 4 tries (`server/src/jobs/jobs.ts:127`) were used up, and the feature was paused.

The four tries (model `qwen3-coder-next`, `model_calls` 15-19 in the job file):

1. **Lint failed.** The real error was a parse error at `features/steps/new_steps.ts:60:68`: the regex
   `/import\s+React\s+from\s+['"]react['"];?\n/gi` had its `\n` written as a real line break inside the JSON reply, which
   splits the regex literal across two lines. (The other lint lines were only warnings: `noNonNullAssertion`, unused `error`.)
2. **Typecheck failed.** `import { assert } from "node:assert/strict"` (TS2724: that module has no named export `assert`;
   it is the default export) and `Given` used three times but not in the `@cucumber/cucumber` import list (TS2304).
3. **Typecheck failed again.** `Given` was now imported, but the same wrong `import { assert, fail } from "node:assert/strict"` remained.
4. **Lint and typecheck passed** (the model switched to `import * as assertStrict`), but the **step-definition review**
   rejected six steps because their regexes are too narrow: attribute order fixed in the `<script>` check, a newline
   required after each `import ...;`, only `function App() => {` accepted, only `export default {` accepted (not
   `defineConfig({...})`).

So the run ran out of tries on try 4, the first and only try that reached the reviewer.

## Why

Two separate things, both from the model's answers, not from a bug in the code:

- Tries 2 and 3 were spent on two purely mechanical TypeScript import mistakes that the server could have corrected
  itself: a named `{ assert }` import from `node:assert/strict` (the prompt's own example uses the default import
  `import assert from "node:assert/strict"`, `server/src/jobs/stepDefinitions.ts:665`), and a Cucumber keyword
  (`Given`) used in the file but missing from the `@cucumber/cucumber` import. The server already tidies imports in
  other cases (it removes unused Python imports and drops Cucumber/behave names only a removed library step used,
  `dropUnusedImports`, `stepDefinitions.ts:213`), but it never adds a missing Cucumber keyword and never rewrites the
  wrong assert import. Try 1 was lost to a regex broken by a raw line break.
- The step-definition review's points on try 4 are fair: the model's regexes were genuinely too strict. That part is
  the model's answer. It would very likely have been fixable with one more try, but because three tries had already
  gone on mechanical errors, the reviewer's feedback arrived on the last try and was never acted on.

## Proposed fix

Code fix (deterministic), in the TypeScript branch of the reply normalisation in `server/src/jobs/stepDefinitions.ts`
(next to the Python unused-import removal, before the file is written and `tidyAndCheckStepFiles` runs):

1. **Rewrite the wrong assert import.** If a step file has `import { assert[, ...others] } from "node:assert/strict"`
   (or `"node:assert"`), rewrite it to `import assert from "node:assert/strict";` and, when other names were listed,
   a second line `import { <others> } from "node:assert/strict";`. Uses of `assert.ok(...)` then type-check unchanged.
2. **Add missing Cucumber keywords.** If the file calls `Given(`/`When(`/`Then(`/`Before(`/`After(` (matched like
   `TS_ANY_CALL`) and has an `import { ... } from "@cucumber/cucumber"` line that does not list that name, add it to
   that line (the mirror of `dropUnusedImports`). If there is no such line at all, insert one at the top.
3. Record each correction on the result (like `unusedImports`) so it shows in the job's history, and add unit tests in
   `stepDefinitions.test.ts` with this run's exact lines (`import { assert } from "node:assert/strict";`,
   `import { assert, fail } from ...`, `import { Before, Then, When } ...` with a `Given(` call).

With these two corrections, tries 2 and 3 of this run would have passed lint and typecheck, leaving two tries to act on
the reviewer's feedback.

Not proposed: a prompt change for the regex narrowness (the reviewer already catches it and gives exact feedback; the
problem was only that it came too late), and no automatic fix for the raw line break inside the regex (it cannot be
told apart safely from a real line break in general; it is a one-off here).
