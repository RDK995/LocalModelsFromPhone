# M51-T33 run-6 diagnosis B: step definitions (01 red gate, 02 review cap)

Read-only diagnosis, 2026-10-17. No model call, no server API call, nothing written outside this file
and a scratch dir (`$TMPDIR`-style scratchpad `.../scratchpad/t33.CmqO`, three copies of the m51-ts
fixture made with `git archive HEAD` + `cp -Rc node_modules`).

## Failure

- **01-ts-farewell** (project m51-ts): stuck at `red_gate` after 4 attempts. Every attempt's
  `step_file_checks` passed (with "safe fixes changed features/steps/farewell.steps.ts") and every
  `step_definition_review` passed, but the red gate's strict dry run reported both new steps undefined
  every time.
- **02-ts-greet-title** (project m51-ts): stuck at `step_definition_review` after 4 attempts
  (attempt 1 failed typecheck; attempts 2-4 failed the step-definition review). It never reached the
  red gate.

Short answer: both jobs were dead on arrival at the step-definition stage, because of what was
**approved at the scenario stage**, not because of the step-definition writer, the safe fixes or the
red-gate loader.

- 01: the approved feature contains the **literal text** `{string}` in two new steps
  (`When I call farewell with {string}`). A Cucumber expression `"I call farewell with {string}"`
  matches `I call farewell with "Ken"` but can never match the literal characters `{string}`. Each of
  the 4 step-definition attempts wrote the "obvious" definition, which can never match.
- 02: the approved scenarios use the existing library step `When I greet them`, whose frozen code
  calls `greet(name)` and keeps `name` in a module-private variable. The new `title` step can never
  influence it; the writer may not edit the library file and the server strips any redefinition of
  `I greet them`. The reviewer correctly and consistently rejected that. There is also a second,
  latent mismatch identical in kind to 01: the new step `the title is Dr` has no quotes, so a
  `the title is {string}` definition would not match it either.

## Evidence

### 01-ts-farewell

Red-gate output (verbatim), `records/01-ts-farewell.json stuck.output`:

```
- dry_run: Step "I call farewell with {string}" is undefined.
- dry_run: Step "farewell returns {string}" is undefined.

Runner output:
$ tsc --noEmit
-UU---

Undefined scenarios:
  1) farewell_returns_goodbye_with_name # features/job-f76f6020-3d9d-4164-a89e-054b42a61703.feature:3
       Given the name "Ken" # features/steps/greet.steps.ts:8
       When I call farewell with {string}
       Then farewell returns {string}
```

and cucumber's own suggested snippet in the same field (note the escaped brace):
`When('I call farewell with \\{string}', function () {`

Same per attempt: `records/01-ts-farewell.json events[14].detail` = "attempt 1: failed\n- dry_run: Step \"I call farewell with {string}\" is undefined.\n- dry_run: Step \"farewell returns {string}\" is undefined." (identical at events[17], events[20], events[23] for attempts 2-4).

Checks that passed each attempt: `events[12].detail` = "attempt 1: passed; safe fixes changed features/steps/farewell.steps.ts"; `events[13].detail` = "attempt 1: review: passed" (likewise events[15]/[16], [18]/[19], [21]/[22]).

The approved proposal: new steps carry no values. `records/01-ts-farewell.json approved_scenarios.proposal.scenarios[0].when[0]` = `{"new_step": "I call farewell with {string}"}`, `...then[0]` = `{"new_step": "farewell returns {string}"}`. The frozen feature, `approved_scenarios.feature`, contains `When I call farewell with {string}\n    Then farewell returns {string}`.

The step file the model wrote (attempt 1), `records/01-ts-farewell.json model_calls[10].reply` (content field, unescaped):

```ts
import assert from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";

let result: unknown;

When("I call farewell with {string}", async (name: string) => {
  const modulePath: string = "../../src/farewell.ts";
  ...
Then("farewell returns {string}", (expected: string) => {
  assert.equal(result, expected);
});
```

Attempts 2-4 (`model_calls[12]`, `[14]`, `[16]`) differ only in using `async function (name: string)` / `function (expected: string)`; same two patterns. The job branch `ken-code/f76f6020-...` has 0 commits (`run6/branch-checks.log`: "commit count: 0") and the worktree no longer holds the file (`~/.phone-models/worktrees/f76f6020-.../features/steps/` lists only `greet.steps.ts`), so the record reply is the only copy of the step file.

How the scenario got approved: the scenario reviewer itself pointed at the defect. `events[6].detail` = "review 3: failed\nfarewell_returns_goodbye_with_name: The Then step 'farewell returns {string}' is an implementation detail (checking the return value of a function) rather than a plain sentence describing observable behavior. Additionally, the step does not specify the expected value ('Goodbye, Ken!'), making it impossible to verify correctness against the owner's request." Review 4 (`events[7]`) said the same; then `events[9].detail` = "proposal 1; queued" (the scripted owner approved the last version after the review cap, per FR78(A) "If the third rewrite still fails, the owner sees the last version with the reviewer's objection shown and approves or rejects as usual"). That approval path is diagnosis A's subject (`a-proposals.md`); here it matters only because it froze an unmatchable feature.

Code - rendering a new step prints its text verbatim, placeholders included (`server/src/jobs/scenarios.ts:279-286`):

```ts
function stepText(step: Step): string {
  if ("new_step" in step) return line(step.new_step);
  let i = 0;
  return step.phrase.replace(PLACEHOLDER, (ph) => {
    const arg = step.args[i++] ?? "";
    return ph === "{string}" ? quote(arg) : arg.replace(/\s+/g, " ").trim();
  });
}
```

Code - validation fills placeholders only for library phrases; a `new_step` is accepted as any non-empty string (`server/src/jobs/scenarios.ts:176`):
`  if (nonEmpty(v.new_step)) return { ok: true, value: { new_step: v.new_step } };`
and the schema allows only that one field (`scenarios.ts:96-97`: `properties: { new_step: str },` / `required: ["new_step"],`). So the model has no way to give a new step a value, and nothing rejects `{...}` inside a `new_step`.

Code - the red gate (question 1, loader): `server/src/jobs/redGateTypescript.ts:159` runs
`["bun", "--bun", "cucumber-js", ...args, "--format", `message:${messages}`, ...input.featureFiles],`
and the strict dry run is `redGateTypescript.ts:203`: `const dry = await cucumber(input, ["--dry-run", "--strict"], timeoutMs);`. Step files are not passed on the command line; they come from the kit's `cucumber.json` (`/Users/ryankenny/Projects/ken-code/m51-ts/cucumber.json`): `"import": ["features/steps/**/*.ts"]`, which covers `features/steps/farewell.steps.ts`. Undefined steps are read from cucumber's messages (`redGateTypescript.ts:215`: `detail: `Step "${st.step}" is ${st.status.toLowerCase()}.``), not from the exit code.

Code - where the step file is written and safe-fixed (`server/src/jobs/jobs.ts:1121-1125`):
`writeFileSync(join(worktree, f.path), f.content);` then
`const tidy = await tidyAndCheckStepFiles({ folder: worktree, language, commands, stepFiles: written });`.
The safe fixes are (`server/src/jobs/stepFileChecks.ts:36`):
`: [["bunx", "biome", "format", "--write"], ["bunx", "biome", "lint", "--write"]];`
(no unsafe flag; kit `biome.json` = recommended rules). The red gate then runs on the same paths: `jobs.ts:1156` `const gate = await runRedGate({ folder: worktree, language, featureFiles: [featurePath], stepFiles: written });`.

### Question 2 - why the step-definition review passed it

- The review sees the file **after** safe fixes: `jobs.ts:1142` calls `reviewStepDefinitions` only after `tidyAndCheckStepFiles` returned ok, and the request reads the files back from disk (`jobs.ts:2230`): `const stepFiles = written.map((path) => ({ path, content: readFileSync(join(worktree, path), "utf8") }));`
- It **does** see the feature text: `jobs.ts:2229` `parts.push(`The approved feature (${featurePath}):\n${job.approved_scenarios?.feature ?? ""}`);`
- Its fail list (system prompt in `stepDefinitionReviewRequest`, `jobs.ts` from line 2227) is (1) does not do what its words say, (2) Then does not assert, (3) depends on something not provided, (4) redefines a library step. Nothing asks it to check that each definition's Cucumber expression actually **matches** the feature line. Here the feature line reads `I call farewell with {string}` and the definition reads `"I call farewell with {string}"` - character-for-character identical, so a human-like reader sees a match. Only Cucumber's expression semantics (`{string}` = a quoted value) make it a non-match. The pass (`model_calls[11].reply` = `{"verdict": "pass", "reasons": []}`) is therefore understandable, not a reviewer error; the review is the wrong tool to catch this.

### 02-ts-greet-title

The 4 failed attempts, verbatim:

1. `records/02-ts-greet-title.json events[11].detail`: "attempt 1: failed (typecheck)\nThe typecheck check failed (bun run typecheck, exit 2).\nfeatures/steps/job-a738d6bf-82d0-46ad-82c5-88b0c9ccd874.steps.ts(2,10): error TS2305: Module '\"@cucumber/cucumber\"' has no exported member 'And'." - a genuine model error (`model_calls[8].reply` has `import { And } from \"@cucumber/cucumber\";`); cucumber-js exports no `And`. The model fixed it next attempt.
2. `events[13].detail`: "attempt 2: review: failed\nWhen I greet them: The existing step definition for 'When I greet them' calls greet(name) without passing the title. The new scenarios require the title to be passed to the function (e.g., greet(name, title)), but the step definition under review does not modify this existing step, nor does it provide a new one that does."
3. `events[17].detail`: "attempt 3: review: failed\nthe title is {string}: The step definition sets a local variable `title`, but the existing `When I greet them` step (which is not redefined in the new file) calls `greet(name)` without passing the title." Before this review the server had stripped the model's redefinitions: `events[14].detail` = "attempt 3: removed \"the name {string}\" (already defined in features/steps/greet.steps.ts)", `events[15].detail` = "attempt 3: removed \"I greet them\" (already defined in features/steps/greet.steps.ts)". The model's reply (`model_calls[11].reply`) had tried exactly the right thing - a `When("I greet them", ...)` calling `mod.greet(name, title)`.
4. `events[20].detail`: "attempt 4: review: failed\nWhen I greet them: The existing step definition for 'When I greet them' calls greet(name) without passing the title." (identical to attempt 2), after `events[18].detail` = "attempt 4: removed \"I greet them\" (already defined in features/steps/greet.steps.ts)". The model's attempt-4 reply (`model_calls[13].reply`, content decoded from its JSON string) reasons it out in comments: "Since that's not possible without modifying the existing greet.steps.ts,\n    // and we're not allowed to modify that file,\n    // we must defer to when the implementation is added."

The reviewer was consistent (the same objection 3 times) and correct by FR78(A)'s own example of an unpassable scenario, "e.g. a `When` that never passes the new argument the" ... "`Then` depends on" (`.harness/requirements.md:703-704`, FR78; the quote spans a line break).

The frozen library code (`/Users/ryankenny/Projects/ken-code/m51-ts/features/steps/greet.steps.ts`, base commit 41adcdb):

```
     5	let name = "";
     6	let greeting = "";
    ...
    12	When("I greet them", () => {
    13	  greeting = greet(name);
    14	});
```

`name` and `greeting` are module-private (not exported, no Cucumber World), so a new file can neither read the name nor set the greeting that `the greeting is {string}` asserts on.

The approved scenarios (`approved_scenarios.feature`):
`    Given the name "Ada"\n    And the title is Dr\n    When I greet them\n    Then the greeting is "Hello, Dr Ada!"` - the When is the library step (`approved_scenarios.proposal.scenarios[0].when[0]`, decoded: phrase `I greet them`, args empty) and the new step is `{"new_step": "the title is Dr"}`.

Code - the writer is told it may not change existing files (`server/src/jobs/stepDefinitions.ts:493-494`): `Write definitions for the NEW steps only, in NEW files ` + `"under features/steps/ (never change existing files, never write outside features/steps/).` and the server removes redefinitions of library steps (`stepDefinitions.ts:93`): `const out = removeLibraryRedefinitions(f.content, language, library, keyed);` (M51d; the event is written at `jobs.ts:1108`).

So for 02 no permitted step-definition file can make the `greet with title` scenario fail **on its Then for the right reason and later pass** when greet gains a title: the only code that calls greet is frozen and ignores the title.

Code - the cap: `jobs.ts:1153` `lastFailure = { failing_check: "step_definition_review", name: "step-definition review" };`; stuck reason `records/02-ts-greet-title.json stuck.reason` = "The step definitions failed their checks 4 times; the last failure was the step-definition review."

## Reproduction

All in a scratch copy of the m51-ts fixture (`git -C ~/Projects/ken-code/m51-ts archive HEAD | tar -x`, `cp -Rc node_modules`), feature and step files written byte-for-byte from the run-6 records. No model, no server.

1. Safe fixes on 01's attempt-1 step file (`model_calls[10]`), copy `a`:
   - `bunx biome format --write features/steps/farewell.steps.ts` -> exit 0, "Formatted 1 file in 4ms. Fixed 1 file."
   - `bunx biome lint --write features/steps/farewell.steps.ts` -> exit 0, "Checked 1 file in 4ms. No fixes applied."
   - `diff farewell.before.ts features/steps/farewell.steps.ts` -> exit 1; the only differences are 2-space indentation turned into tabs on lines 7-13 and 17. The `When("I call farewell with {string}", ...)` and `Then("farewell returns {string}", ...)` registrations and the import line are unchanged. **Demonstrated: the safe fixes do not alter or remove the registrations** (they explain the "safe fixes changed" message only).
2. Red-gate dry run on copy `a`: `bun --bun cucumber-js --dry-run --strict features/job-f76f6020-3d9d-4164-a89e-054b42a61703.feature` -> exit 0 (cucumber's dry run exits 0; the gate reads messages), output reproduces the record exactly: "When I call farewell with {string}" / "Then farewell returns {string}" undefined, "2 scenarios (1 skipped, 1 undefined)", same `\\{string}` snippets. **Demonstrated: the failure is fully reproducible from the record's own feature + step file with no model.**
3. Control, copy `b`: same files but the two expressions escaped as `"I call farewell with \\{string}"` / `"farewell returns \\{string}"` -> exit 0, "2 scenarios (2 skipped)", "6 steps (6 skipped)" - no undefined steps. **Demonstrated: the step file is loaded (glob is fine); only the expression-vs-literal-text mismatch makes the steps undefined.**
4. 02 latent mismatch, copy `c`: feature from `records/02-ts-greet-title.json approved_scenarios.feature` + step file from `model_calls[9]` (the attempt that passed typecheck): `bunx tsc --noEmit` -> exit 0; `bun --bun cucumber-js --dry-run --strict features/job-a738d6bf-82d0-46ad-82c5-88b0c9ccd874.feature` -> exit 0, "And the title is Dr" undefined, "3 scenarios (2 skipped, 1 undefined)", snippet `Given('the title is Dr', function () {`. **Demonstrated: had the review passed, 02 would have hit the same red-gate "undefined" wall as 01.**
5. Not reproduced: the reviewer's verdicts themselves (needs a model call). Not needed - their content is in the record and is consistent.

Sizes of the `cp -Rc` copies are clones on APFS; scratch dir left in the session scratchpad.

## Cause and category

### 01-ts-farewell - primary HARNESS_DEFECT, confidence high

Answer to question 1: **(c)**, the step expression does not match the frozen `.feature` step - but the root is that the frozen feature contains un-filled placeholder text. (a) ruled out: `cucumber.json` imports `features/steps/**/*.ts` and repro 3 shows the file loads. (b) ruled out: repro 1 shows the safe fixes only re-indent.

Mechanism (demonstrated): the proposal schema lets a `new_step` be free text with no values (`scenarios.ts:96-97,176`); `stepText` writes it verbatim (`scenarios.ts:280`), so `{string}` lands literally in the frozen feature; the only Cucumber expressions that can match a literal `{string}` are escaped (`\\{string}`) or regexes, which no writer will produce from the prompt it gets, and the feature is frozen, so every retry fails identically. The gate was unpassable for any reasonable step file: a "gate that can never pass" - HARNESS_DEFECT.

Secondary: PROMPT_CONFIG (the scenario-review cap let the owner step approve a proposal the reviewer had flagged for exactly this: "the step does not specify the expected value ('Goodbye, Ken!')"); and the step-definition review prompt does not ask for an expression-match check (question 2 above). MODEL_LIMIT contributes only in that the job model wrote placeholders in `new_step`; the harness gives it no way to attach values to a new step, so this is a predictable output, not a model failure.

Inferred, not demonstrated: that the writer would have produced matchable definitions had the feature said `When I call farewell with "Ken"` (very likely; it copied the step text exactly).

### 02-ts-greet-title - primary HARNESS_DEFECT, confidence medium-high

Answer to question 3: the cap was reached by **one genuine model error (attempt 1, `And` import) followed by three correct, consistent reviewer rejections of a step set that cannot be made correct within the rules**. Not a reviewer that is too strict or inconsistent; not typecheck failing on something the model cannot change (the typecheck error was the model's own and was fixed).

Mechanism (demonstrated from code + records): the approved scenario relies on library step `When I greet them`, whose frozen code ignores any title (`greet.steps.ts:12-14`), with state in module-private variables (`greet.steps.ts:5-6`). The writer is forbidden to change existing files (`stepDefinitions.ts:493-494`) and the server strips any redefinition (`stepDefinitions.ts:93`; `events[15]`, `events[18]`). So no allowed step file satisfies FR78(B) or later lets the implementation pass. The defect is a cross-component mismatch: FR66/FR78(A) allow approving scenarios that reuse a library step whose code cannot carry the new argument, and FR67/M51d then forbid touching that code. Categorised HARNESS_DEFECT (dead-end gate) rather than PROMPT_CONFIG because no prompt wording would let the model through.

Secondary: PROMPT_CONFIG - the scenario review (A) passed (`events[6]` "review 3: passed") although FR78(A) names this very case; inferred cause: the scenario review is given library **phrases**, not their code (FR83 adds the code only to review B), so it cannot see that `I greet them` calls `greet(name)`. Inference, not demonstrated (would need the review-A request text). Also latent HARNESS_DEFECT identical to 01: `new_step` "the title is Dr" is unquoted, so `the title is {string}` never matches (repro 4). MODEL_LIMIT minor: the `And` import in attempt 1.

## Repeat of an earlier run?

Yes, the 01 failure class is a repeat; no earlier fix targeted it.

- run5 `records/01-ts-farewell.json`: the new step text was code (`And const result = farewell(name); console.assert(...)`), red gate "Step ... is undefined", then a Cucumber expression compile error (`createOptionalMayNotBeEmpty`, from the `(` in the step text). Same root: free-text `new_step` frozen into the feature with no check that it is a matchable, concrete step.
- run4 `records/02-ts-greet-title.json`: red gate "Step \"src/greet.ts has been modified and tests/greet.test.ts exists with Jest tests for the scenarios above\" is undefined." - again a free-text new step.
- The 02 dead end (library step whose code cannot carry the new argument) is related to run3 02, whose stuck output begins "The step \"I greet them\" is already defined in features/steps/greet.steps.ts. Do not define it again" - the redefinition rule (M51a/M51d) was added after that; in run 6 the same need resurfaces as a review failure instead of a red-gate failure. So the M51a/M51d fix moved this failure, it did not remove it.
- No diagnosis/research `.md` files exist under `.harness/evidence/M51/run3..run5` (only `results.md`); a grep of them and the requirements for `new_step` + placeholder/quote found no earlier proposal of fixes F1/F2 below, so they are not re-proposals.

## Fix options

01 (literal placeholders in new steps):

| option | change | build cost | Mac time to prove | risk | changes agreed requirement? |
|---|---|---|---|---|---|
| F1 | Give new steps values: schema `{new_step, args}` where `new_step` may contain `{string}`/`{int}` placeholders and `args` fill them exactly like library phrases; `validateStep` enforces the count; `stepText` renders via the same quote path; writer prompt shows the pattern (with placeholders) plus the rendered line. Files: `server/src/jobs/scenarios.ts` (+ tests), `stepDefinitions.ts` marked-step list, scenario/proposal prompt in `jobs.ts`. | medium (2-3 worker tasks) | one TS job (01) end to end, about 10 min; ideally full 6-job run | low-medium: changes the proposal JSON shape the job model must produce; phone display of new steps must still read naturally | NEEDS REQUIREMENTS STEP - FR66 (how a new step is expressed) and the step-library freeze in FR67/FR72 (the frozen phrase becomes the placeholder form) |
| F2 | Code check only: reject a proposal whose `new_step` contains `{`/`}` (or any Cucumber-expression special: `(`, `)`, `/`), sending it back with "write the actual value in quotes, e.g. I call farewell with \"Ken\"". Files: `scenarios.ts` `validateStep` + test. | small (1 task) | one TS job, about 10 min | low; but each rejection costs a proposal attempt and the model must still learn to write concrete values | no (a validation inside FR66's "refused by code and proposed again" mechanism) - owner may still want to confirm |
| F3 | Pre-red-gate code check that each new feature step is matched by exactly one definition (run `cucumber-js --dry-run` right after the step file checks and report "the feature line X has no definition; your expression Y does not match it because ..."), and for a frozen literal `{...}` tell the writer to escape it. Files: `jobs.ts`, `redGateTypescript.ts`/`redGatePython.ts`, `stepDefinitions.ts` prompt. | small-medium (1-2 tasks) | one TS job | medium: escaping makes a working but ugly frozen step (`\{string}`) enter the library; treats symptom, F1/F2 treat cause | no for the feedback; escaping placeholders into the library arguably bends FR72's step library - flag to owner |

02 (library step whose code cannot carry the new argument):

| option | change | build cost | Mac time to prove | risk | changes agreed requirement? |
|---|---|---|---|---|---|
| G1 | Give scenario review (A) the library's step **code** (as FR83 does for review B), and say explicitly: fail a scenario whose reused library When/Given cannot pass the new value to the code (FR78(A)'s own example). Files: scenario-review request in `server/src/jobs/jobs.ts` (reuse `readPreJobStepFiles`), test. | small (1 task) | one TS job (02), about 10-15 min | low-medium: review A gets stricter; the proposer must then invent a new When (e.g. "I greet them with the title") - which also needs F1/F2 to be matchable | NEEDS REQUIREMENTS STEP - FR78(A) inputs (FR83 currently covers only review B) |
| G2 | Allow the step-definition writer to supersede a library step for this job when the approved scenario needs it (e.g. move shared state to a Cucumber World/exported state in the kit, or permit editing the library step file with the edit counted as part of the frozen checks). Files: kits (`greet.steps.ts` pattern), `stepDefinitions.ts` (redefinition removal), FR72 freeze logic. | large (3+ tasks) | full TS + PY runs | high: reopens the protected/frozen library rule and the M51a/M51d redefinition guard | NEEDS REQUIREMENTS STEP - FR67 ("step definitions for the new steps only"), FR72 (frozen library), M51d |
| G3 | Kit-only: make the kit's library steps share state via a Cucumber World (`this.name`, `this.greeting`) so new steps in new files can set extra state (`this.title`) and a new When can be written. Files: m51-ts / m51-py kit step files and the kit pattern shown to the writer. Does not by itself fix 02 (library When still ignores title) unless combined with G1 so the proposer writes a new When. | small-medium (1-2 tasks) | one TS job | low for code; changes the fixture kits that earlier runs used, so run-to-run comparability drops | no for requirements; changes prepared M51 fixtures - owner should agree |

Recommended pairing (inference): F2 (cheap, stops the 01 class immediately) or F1 (proper), plus G1 (+G3) for 02. 02 would also need F1/F2, because its new step `the title is Dr` is the same unquoted-value problem.
