# Diagnosis: run 2026-11-07T18-03-48-040Z-ye4s3b

## Where it went wrong

The run stopped on the feature's first job (4a11af9c, "Add Vite + React dependencies and scripts to package.json").
The questions and the plan went fine. The job got stuck while it was writing the test code (the step definitions)
for its checks, before any app code was written. The owner's real server stayed idle the whole run, so this is not
a busy-server stall.

There were two rounds of step-writing, each with 4 tries:

- Round 1 (checks from proposal 1, 18:22 to 18:29). Tries 1 and 2 failed the typecheck (`packageJsonContent` possibly
  undefined). Try 3 failed the step review (`bun.lockb` instead of `bun.lock`). Try 4 passed the typecheck, lint and
  review, but the red gate's dry run said every step was undefined. The checks were sent back as untestable and
  rewritten (proposal 2).
- Round 2 (checks from proposal 2, 18:37 to 18:42). Tries swung between lint failures (1 and 3) and typecheck failures
  (2 and 4). The last try still had 24 typecheck errors. The job was marked stuck: "The step definitions failed their
  checks 4 times; the last failure was the typecheck."

## Why

Mostly the model's answers (qwen3-coder-next), but one thing in our own prompt pushed it the wrong way.

1. **Our prompt shows TypeScript steps as "And ...", and cucumber-js has no `And`.** In `markedSteps`
   (`server/src/jobs/stepDefinitions.ts`, around line 396) only Python new steps are shown with their real keyword
   (Given/When/Then). TypeScript steps keep the word written in the feature, so the round-2 request listed
   `- [new] And I delete the dist folder if it exists` and 11 more `And` lines. The project had no step file yet, so
   there was no pattern file to copy from. The model wrote `And("...", ...)` for all of them, every try. Each try then
   failed with `TS2304: Cannot find name 'And'` (9 of the 24 errors on the last try). In try 2 it also left `Given` out
   of its import line.
2. **The model made up things that do not exist.** It imported the `glob` package, which the project does not have
   (`TS2307`). It called world helpers that do not exist (`this.loadJsonFile`, `this.readFileSync`), typed parsed JSON
   as `Record<string, unknown>` and then read `.dependencies.vite` from it (`TS2339 ... on type '{}'`), and left `this`
   with no type (`TS2683`). The prompt already says "never use require" and "give every callback parameter a type", but
   it does not say "use only Node's built-in modules and packages the project already has", or "cucumber-js has only
   Given, When and Then".
3. **Round 1's last try matched no step because the model dropped the quote marks.** The feature says
   `Given "package.json" exists at the project root`. The model registered `Given("package.json exists at the project
   root", ...)` with no quotes, and did the same for every step that had quoted words. So cucumber found none of them.
   The typecheck, lint and step review cannot see this; only the red gate's dry run caught it, after the try had
   already been used up. This one is the model's mistake.
4. **Each retry only shows the latest failure.** A retry sends back the last reply plus the newest rejection. When a try
   failed lint, the model never saw the typecheck errors from the try before. It fixed lint, and the same typecheck
   errors came back (round 2: lint, typecheck, lint, typecheck).

Side note, not the cause of this failure: proposal 2 was approved with the "dev script starts Vite" scenario still
in it (run the dev server, wait 15 seconds, expect exit code 0), even though the fourth scenario review flagged it as
untestable. Had the step file got through, that scenario would probably have caused the next failure.

## Proposed fix

A small prompt change in `server/src/jobs/stepDefinitions.ts`, plus one cheap early check:

1. In `markedSteps`, show TypeScript new steps with their real keyword too: an `And`/`But` step takes the keyword of
   the Given/When/Then line before it (the TypeScript plain steps in this run carry no `kind`, so work it out from the
   step order). Add one line to the TypeScript text in `notWrittenYet`: "cucumber-js has only Given, When and Then (no
   And or But): define an And/But step with the keyword of the step before it, and import every name you use from
   @cucumber/cucumber."
2. Add to the TypeScript text: "Import only Node's built-in modules (node:fs, node:path, node:child_process, ...) and
   packages already listed in package.json; do not use `this` world helpers. Parse JSON into an explicit type, for
   example `{ dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> }`."
3. Add: "Each step string must match the step text exactly, quote marks included; for a quoted word use `{string}`
   (for example `Given('{string} exists at the project root', (name: string) => ...)`)." Then, before using up a try on
   the step review, run a quick local check that every new step text matches one of the new file's step strings, and
   send back "these steps match no definition: ..." as that try's reason.
4. When a retry follows an earlier rejection for a different check (for example lint after typecheck), include the
   earlier rejection's reason too, so fixing one does not bring the other back.

A regression test should check that a TypeScript request built from a feature with `And` steps lists them as
Given/When/Then and contains the "no And or But" line.
