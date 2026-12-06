# M51-T38 run-7 diagnosis A: step-definition review cap on 01 and 02

Read-only diagnosis, 2026-10-17. No model call, no server API call, nothing written outside this file and a scratch dir
(`.../scratchpad/t38.w6s0`: four copies of the m51-ts fixture made with `git archive 41adcdb` + `cp -Rc node_modules`; nothing in
`~/Projects/ken-code` or `~/.phone-models` was touched). Records are `.harness/evidence/M51/run7/records/<job>.json`.

## Failure

Both jobs ended `state: stuck`, `stage: checking`, 0 commits, with `stuck.reason` = "The step definitions failed their checks 4 times; the last failure was the step-definition review." and `stuck.failing_check` = `step_definition_review`.

Short answer. In both jobs the writer CANNOT produce definitions that satisfy the approved feature under the rules, so the reviewer's objections were (in substance) correct and the retries were doomed. The cause sits in what was approved at the scenario stage plus the library code being frozen:

- 01 (`When I call farewell`, a new step with no value in its words): the value `"Ken"` is set by the library `Given the name {string}`, which stores it in a module-private `let name` in the frozen `greet.steps.ts`. A new file cannot read it, may not redefine the Given (the server strips that), and there is no World/shared-state mechanism. The only code that passes is a hard-coded `"Ken"`, which the reviewer rejects (rule 1).
- 02 (`When I greet them`, a library step reused for a scenario that needs a title): the frozen library When calls `greet(name)` and can never pass the title. Same dead end as run 6's 02.

Per attempt (question 1):

| job | attempt | what failed | step file the writer produced |
|---|---|---|---|
| 01 | 1 | `step_definition_review` | `model_calls[5]`: When and Then only, `result = mod.farewell("Ken")` |
| 01 | 2 | `step_definition_review` | `model_calls[7]`: adds `let name = ""` and its own `Given("the name {string}", ...)`; server removed the Given |
| 01 | 3 | typecheck TS2304 | `model_calls[9]`: `mod.farewell?.(name)` with `name` undeclared |
| 01 | 4 | `step_definition_review` | `model_calls[10]`: `declare let name: string;` |
| 02 | 1 | typecheck TS2305 | `model_calls[5]`: `import { And } from "@cucumber/cucumber"` |
| 02 | 2 | `step_definition_review` | `model_calls[6]`: only `Given("the title {string}", ...)` |
| 02 | 3 | reply rejected (existing file rewritten) | `model_calls[8]` (outcome `invalid`): new file plus a rewrite of `features/steps/greet.steps.ts` |
| 02 | 4 | `step_definition_review` | `model_calls[9]`: byte-identical to attempt 2's files |

## Evidence

### The approved features (frozen)

`records/01-ts-farewell.json approved_scenarios.feature`:

```
Feature: Add farewell function

  Scenario: new
    Given the name "Ken"
    When I call farewell
    Then farewell returns "Goodbye, Ken!"
```

`records/02-ts-greet-title.json approved_scenarios.feature` (the new scenario): `Given the name "Ada"\n    And the title "Dr"\n    When I greet them\n    Then the greeting is "Hello, Dr Ada!"`, followed by a `@keeps_working` scenario `keeps_working_without_title`.

`records/01-ts-farewell.json approved_scenarios.plain_text.steps[0]` = `{"keyword": "Given", "text": "the name \"Ken\"", "new": true}`. The proposer used `new_step` for `the name "Ken"` (`approved_scenarios.proposal.scenarios[0].given[0]` = `{"new_step": "the name \"Ken\""}`) although the library already has `the name {string}`; the writer prompt still marks it `[already defined - do not define again]` because the library decides (`server/src/jobs/stepDefinitions.ts:368` `markedSteps`: `stepIsDefined(s.text, patterns) || !s.new`).

### The frozen library code (base commit 41adcdb of `~/Projects/ken-code/m51-ts`, read with `git show`)

```
     5	let name = "";
     6	let greeting = "";
     8	Given("the name {string}", (value: string) => {
     9	  name = value;
    12	When("I greet them", () => {
    13	  greeting = greet(name);
```

(`features/steps/greet.steps.ts`.) `name` and `greeting` are module-private, not exported, and there is no Cucumber World use (`this`). The kit's `cucumber.json` is `"import": ["features/steps/**/*.ts"]`.

### 01-ts-farewell, the four attempts verbatim

Attempt 1, `records/01-ts-farewell.json events[10].detail`: "attempt 1: review: failed\nI call farewell: The step definition hardcodes the argument \"Ken\" instead of using the name provided by the preceding Given step." File (`model_calls[5].reply`): `result = mod.farewell(\"Ken\");`. `events[9].detail` = "attempt 1: passed; safe fixes changed features/steps/farewell.steps.ts".

Attempt 2, `events[11].detail` = "attempt 2: removed \"the name {string}\" (already defined in features/steps/greet.steps.ts)". File (`model_calls[7].reply`): `let name = \"\";` ... `Given(\"the name {string}\", (value: string) => {\n  name = value;\n});` ... `result = mod.farewell(name);`. After the server removed the Given the file's `name` is never assigned. `events[13].detail` = "attempt 2: review: failed\nGiven the name \"Ken\": The step definition for 'Given the name {string}' is missing from the new step definition file." and it concludes "This means the `When` step uses an empty string, not the name provided in the Given step." The same text calls the variable "`const name = \"\"` which is immutable" - the file says `let name`, so that detail is a reviewer misreading.

Attempt 3, `events[14].detail` = "attempt 3: failed (typecheck)\nThe typecheck check failed (bun run typecheck, exit 2).\nfeatures/steps/farewell.steps.ts(14,27): error TS2304: Cannot find name 'name'." File (`model_calls[9].reply`): `// Reuse the existing `name` variable from greet.steps.ts (already defined globally)` and `result = mod.farewell?.(name);`.

Attempt 4, `events[16].detail` = "attempt 4: review: failed\nGiven the name \"Ken\": The step definition file does not define a handler for the step 'Given the name {string}'." ... "'declare let' does not link to the variable in another module; it just tells the compiler a variable exists in the global scope, which it does not." File (`model_calls[10].reply`): `// and declare `name` as a global-like variable shared with greet.steps.ts` / `declare let name: string;`.

### 02-ts-greet-title, the four attempts verbatim

Attempt 1, `records/02-ts-greet-title.json events[9].detail` = "attempt 1: failed (typecheck)\nThe typecheck check failed (bun run typecheck, exit 2).\nfeatures/steps/job-62dac582-5d58-4329-9013-d7ad7d9501f4.steps.ts(2,10): error TS2305: Module '\"@cucumber/cucumber\"' has no exported member 'And'." File: `model_calls[5].reply` has `import { And } from \"@cucumber/cucumber\";`. A genuine model error; the model fixed it in attempt 2.

Attempt 2, `events[11].detail` = "attempt 2: review: failed\nWhen I greet them: The existing step definition for 'When I greet them' calls greet(name) without the title." File (`model_calls[6].reply`): `Given(\"the title {string}\", (value: string) => {\n  title = value;\n});` only.

Attempt 3, `events[12].detail` = "attempt 3: The file \"features/steps/greet.steps.ts\" already exists. Only new step-definition files may be written; do not rewrite existing ones." The rejected reply (`model_calls[8].reply`) contained the only change that would make the feature passable: a rewritten `greet.steps.ts` with `greeting = mod.greet(name, title);`. Rule at `server/src/jobs/stepDefinitions.ts:85`: `if (preJob.has(path)) {`.

Attempt 4, `events[14].detail` = "attempt 4: review: failed\nWhen I greet them: The existing step definition for 'When I greet them' calls greet(name) without the title." Files identical to attempt 2 (checked: `model_calls[6]` files == `model_calls[9]` files, True), so the identical verdict is just temperature 0 plus identical input.

### Question 2: was each objection correct?

- 01 attempt 1: correct in substance. The When has no value in its words, so reading the name requires the library state, which is private (`greet.steps.ts:5`). Hard-coding passes the scenario but not rule (1) "a step definition does not do what its step's words say" (`server/src/jobs/jobs.ts:2268`, system prompt of `stepDefinitionReviewRequest`). The reviewer's own wording "ignores the shared state" assumes a shared-state mechanism that does not exist.
- 01 attempt 2: right conclusion (the When uses `""`), wrong details ("const", "Given missing": the Given is in the library and the server itself removed the redefinition). The reviewer sees only the post-strip file, so it could not know.
- 01 attempt 4: right conclusion (`name` is not linked), partly wrong argument (the Given is in the library). Demonstrated below: runtime is `ReferenceError: name is not defined`.
- 02 attempts 2 and 4: correct. Demonstrated below: with a `greet` that supports the title, the scenario still reads `Hello, Ada!`.

Is there a shared-state mechanism the writer is told about? No. The writer prompt (`stepDefinitions.ts:558-560`) says: "Write definitions for the NEW steps only, in NEW files under features/steps/ (never change existing files, never write outside features/steps/)." It shows the pattern file in full (so the private `let name` is visible) and the example `TYPESCRIPT_EXAMPLE` has the value in the step's words: `When("I say farewell to {string}", async (name: string) => {`. Nothing says how to read a library Given's value, because there is no way to.

### Question 3: consistency, and what the writer sees on retry

Reviewer consistency: in 02 the same objection twice (identical text); in 01 the root is the same (the When does not get the name from the Given) but every attempt's wording differs and attempts 2 and 4 add wrong secondary arguments. The writer does see the previous review reason and its own previous reply: `server/src/jobs/stepDefinitions.ts:549` `const retry = previous ? \`Your previous attempt was rejected. What went wrong:\n${previous}\n\nFix it and answer again.\` : null;` and `jobs.ts:1114` `previousReply = replyText;`, sent as an assistant message then the reason (`stepDefinitions.ts:565`). `previous` after a review failure is "A reviewer read your step definitions and sent them back. Fix every point and answer again:" plus the reasons (`jobs.ts:1165`). So the writer saw the feedback; it just had no passing move. Note the 01 attempt-3/4 reactions (undeclared `name`, `declare let name`) show the model trying to find the shared state the reviewer's wording ("shared state") implied.

### Question 4: M51za (unmatched new step named before the red gate)

No part. Neither record has a `step_match_check` event (`grep -c step_match_check` on both records: 0 and 0). The event is only pushed when `match.unmatched.length > 0` (`jobs.ts` M51za block after `step_file_checks`). All new steps (`I call farewell`, `farewell returns {string}`, `the title {string}`) were matched by the written expressions, and the run-6 01 failure (`{string}` placeholder text in the feature) did not recur: the M51zb example led the proposer to write concrete quoted values. The jobs never reached the red gate.

### Question 5: is 02 a repeat of run 6's 02?

Yes. `run6-diagnosis/b-step-definitions.md`: "the approved scenarios use the existing library step `When I greet them`, whose frozen code calls `greet(name)` and keeps `name` in a module-private variable. The new `title` step can never influence it". Run 7 02 = same library When, same objection ("calls greet(name) without the title"), same stripped/forbidden fix (attempt 3 rewrite rejected, as run 6 attempt 3 was stripped). The latent run-6 second problem (unquoted `the title is Dr`) is gone: run 7's step is `the title "Dr"`.

## Reproduction

All in scratch copies of the fixture at base commit 41adcdb (`git -C ~/Projects/ken-code/m51-ts archive 41adcdb | tar -x`; `cp -Rc node_modules`), the feature written from the record, the step file from the record's `model_calls[i].reply`, plus a correct implementation (`src/farewell.ts` returning `Goodbye, ${name}!`; or a `greet(name, title?)` supporting the title) so the scenario is judged as if the later coding step had succeeded. Command in each copy: `bun --bun cucumber-js features/x.feature`. No model, no server. (My shell lost the numeric exit codes through a pipe; cucumber-js printed `error: "cucumber-js" exited with code 1` for each failing copy, and printed no such line for the passing copy f1, i.e. exit 0.)

1. f1, 01 attempt 1 file (`model_calls[5]`, hard-coded `"Ken"`): `1 scenario (1 passed)`, `3 steps (3 passed)`, exit 0. Demonstrated: a hard-coded name is the only kind of definition that passes; the reviewer's rule (1) is what stops it.
2. f2, 01 attempt 2 file with the Given removed as the server did: `Then farewell returns "Goodbye, Ken!"` ... `+ 'Goodbye, !'` / `- 'Goodbye, Ken!'`, `1 scenario (1 failed)`, exit 1. Demonstrated: it can never pass.
3. f3, 01 attempt 4 file (`declare let name`): `+ ReferenceError: name is not defined`, `1 scenario (1 failed)`, exit 1. Demonstrated: even with a correct `farewell`, it can never pass, and the reviewer's prediction "name will be undefined or cause a runtime error" is right.
4. f4, 02 attempt 4 file with a `greet(name, title?)` that handles the title: `+ 'Hello, Ada!'` / `- 'Hello, Dr Ada!'`, `2 scenarios (1 passed, 1 failed)`, exit 1. Demonstrated: the library When ignores the title, so the scenario cannot pass even after correct implementation. This is the reviewer's objection, exactly.
5. Not reproduced: the reviewer verdicts themselves (need a model call); the review-A request for 02 (not in the record; the code at `jobs.ts:2300-2303` shows it receives only library phrases).

## Cause and category

### 01-ts-farewell: primary PROMPT_CONFIG, secondary HARNESS_DEFECT; confidence medium-high

Demonstrated: the writer cannot pass under the rules (repro 1-3, library code, `stepDefinitions.ts:85,93`, prompt at `:558`). Not a plain MODEL_LIMIT: the model's four attempts were each a reasonable try.

The step that makes it impossible is the proposal itself: a bare `When I call farewell` that depends on a value held privately inside a frozen library step. The proposer prompt and the scenario review (A) do not stop that. Review A is shown only library phrases (`jobs.ts:2300-2303`: "The project's existing step library:" with phrases only), and its rule (2) "correct code could not pass them (for example a When that never passes the new value the Then depends on)" is the exact case here but cannot be applied because the reviewer cannot see that the Given's value is private. Review A did not object: `events[4].detail` = "review 2: passed". So it is a prompt/config (information) gap, not a code bug: PROMPT_CONFIG. Secondary HARNESS_DEFECT: the kit/library keeps step state in module variables with no shared mechanism, and the harness forbids the writer from touching it, so a gate can never pass for this proposal shape; plus `tidy`/strip flow hides the Given removal from the reviewer (inferred as a source of the wrong "Given missing" argument). MODEL_LIMIT contributes only a little (writer undeclared `name`; reviewer misread `let` as `const`).

Inferred, not demonstrated: that a proposal with `When I call farewell with "Ken"` (value in the words, matched by `{string}`) would have passed the step-definition review; the writer's M51d example (`TYPESCRIPT_EXAMPLE`) is exactly that shape, and run 6's 01 shows the writer copies step text exactly.

### 02-ts-greet-title: primary HARNESS_DEFECT (dead-end gate), secondary PROMPT_CONFIG; confidence high

Demonstrated: the approved scenario reuses the frozen library `When I greet them`, whose code is `greeting = greet(name);` (`greet.steps.ts:13`), and the only fix (rewrite that file) is refused by `stepDefinitions.ts:85` while redefinitions are stripped by `:93`. Repro 4 shows no allowed file can make the scenario pass. The writer even found the right fix in attempt 3 and was told it may not. The attempt-1 `And` import was a genuine model error but not what stopped the job.

Secondary PROMPT_CONFIG (inferred): scenario review (A) passed it (`events[4].detail` = "review 2: passed") because it sees only phrases. The FR78(A) example "a `When` that never passes the new argument the `Then` depends on" (`.harness/requirements.md:703-704`, quoted across a line break) is exactly this case. Review (B), which has FR83's library code, caught it, but too late (the scenario was already approved).

## Repeat of an earlier run?

- 02: yes, a direct repeat of run 6's 02 (see question 5 above). No fix has been built for it; M51za, M51zb, M51zc do not address it. It is the same failure moved to the same stage (run 6 also ended in `step_definition_review`).
- 01: a new variant of the same family. Run 6's 01 failed at the red gate on `{string}` placeholders (fixed by M51za/M51zb, which held). Run 7's 01 fails because the library Given's value is unreachable from a value-less new When. Same root family as 02: a new step must reach state that is private to a frozen library step.
- Do not re-propose: M51za (brace rule and unmatched-step naming) and M51zb (literal example): built, worked (no `{string}` in the feature, no `step_match_check`), and are not the cause.

## Fix options

Evidence on the deferred options: F-libcode (show review A the library step code, FR78(A)) is MORE compelling: both jobs pass review A because it cannot see that the reused Given/When keeps state privately or ignores the new value; review B already has that view (FR83) and catches both, so extending the same view to A moves the catch from attempt 2-4 of the step stage to the proposal stage. F-values is LESS compelling for 01: the proposer already put values into the new Then (`farewell returns "Goodbye, Ken!"`) and the M51zb example carried them; the gap is a When that does not carry its input. F-cap (more step-definition attempts) is not compelling: 02's attempts 2 and 4 are byte-identical and give a byte-identical verdict, 01's four attempts are blocked by the same private state; more tries cannot pass. F-allowreuse (plans with no new step) is irrelevant here.

| option | change | build cost | Mac time to prove | risk | changes agreed requirement? |
|---|---|---|---|---|---|
| A1 (F-libcode) | Scenario review (A) request also shows the library step code at the base commit (reuse `readPreJobStepFiles`, as FR83 does for review B), and its system prompt gains one sentence: a library Given/When keeps its state to itself; fail a proposal whose new When or Then needs a value only a library step holds, or that reuses a library step whose code does not use the new value. Files: `server/src/jobs/jobs.ts` (`scenarioReviewRequest`, caller), `server/src/jobs/reviewExamples.ts` (one fail example), tests. | small (1 worker task) | one TS job per case (01 and 02 re-run), about 10-15 min each, to see the proposer rewrite (the rewrite is the unproven part) | low-medium: review A gets a longer prompt and may over-reject; the proposer must then write a new When carrying the value | NEEDS REQUIREMENTS STEP: FR78(A) inputs (FR83 covers only review B) |
| A2 (prompt) | Proposal request (`proposalRequest`) says: a new When/Then must carry every value it needs in its own words (e.g. `I call farewell with "Ken"`), because a library step's values cannot be read by new steps; and the same for a library When that ignores the new value: write a new When instead. Files: `server/src/jobs/jobs.ts`, `scenarios.ts` (a `NEW_STEP_PLACE`-style constant), test. | small (1 task) | one TS job per case, about 10 min each | low; relies on a small model following a prompt sentence (M51j's single sentence was not enough in run 6, see M51zb) | no: wording inside FR66's proposer instructions; owner may still want to confirm |
| A3 (kit) | Make the TS (and Python) kit's library step state reachable: library steps store `name`, `title`, `greeting` on the Cucumber World (`this.name`), and the writer prompt shows how to read it, so a value-less new When can work (02 would still need a new When or a library When that reads `this.title`). Files: `~/Projects/ken-code/m51-ts` (and m51-py) `features/steps/greet.steps.ts`, writer prompt; the prepared M51 fixtures change. | medium (kit work outside this repo, two kits, plus prompt) | full six-job run (about 1 h) | medium: changes fixtures that earlier runs used (comparability), and a 02-style "ignored title" still needs a new When | no requirement; changes the prepared inputs the owner approved - flag to owner |
| A4 (allow rewriting a library step for the job) | Let the writer replace a library step when the approved scenario needs it (supersede `I greet them` with a title-aware When), with the old steps staying frozen for `@keeps_working`. Files: `stepDefinitions.ts` (validate/redefinition removal), step library/freeze logic, prompt. | large (3+ tasks) | full TS + PY runs | high: reopens the frozen-library rule | NEEDS REQUIREMENTS STEP: FR67, FR72, M51d |

Suggested order (recommendation, not a decision): A2 (cheap, no requirement change) together with A1 (the proper fix, needs the requirements step); A3 only if the owner wants the fixtures to support value-less new steps; A4 not recommended. One thing to keep in mind when proving any of them: 02's expected passing path needs a NEW When (for example `I greet them with the title`), so the proposer must stop reusing `I greet them`; none of the options guarantees the job model will, which needs Mac time.

## Unresolved

- The review-A request text for 01/02 is not in the records (only the model replies); that review A sees phrases only is read from `jobs.ts:2300-2303`, not from a request capture.
- Whether the reviewer (`qwen3.8:27b`) would accept a hard-coded value under any prompt wording is untested (needs a model call).
