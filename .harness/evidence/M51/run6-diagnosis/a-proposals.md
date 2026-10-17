# M51 run 6 diagnosis A: scenario proposals rejected (jobs 03, 04, 06)

Read-only diagnosis. No model was called, no server API was called, nothing was restarted. Paths below are relative to the repo root. "Record" means `.harness/evidence/M51/run6/records/<job>.json`.

## Failure

Three of the six run-6 jobs never got past the first stage (the scenario proposal). Each ended `state: stuck`, `stage: null`, `worktree: null`, `stuck.failing_check: "scenario_proposal"`, `stuck.reason: "The model gave no usable scenario proposal in 3 attempts."`

| job | request | attempts and the rule that rejected each | wall time |
| --- | --- | --- | --- |
| 03-ts-greet-hi-impossible | the deliberately impossible "Hi" job | 1, 2, 3: no-new-step rule | 16 s (`created_at` 09:52:43.807Z, `updated_at` 09:52:59.818Z) |
| 04-py-farewell | add `farewell(name)` in `src/kit/farewell.py` | 1, 2: no-new-step rule; 3: Examples-table rule (empty `header`) | 30.1 s |
| 06-py-greet-default | `greet()` with no name returns "Hello, friend!" | 1, 2, 3: no-new-step rule | 28.1 s |

All three rejections come from `checkProposal` in `server/src/jobs/scenarios.ts`, called by `proposeScenarios` in `server/src/jobs/jobs.ts`. All three attempts-in-a-row use up `MAX_PROPOSAL_ATTEMPTS = 3` (`server/src/jobs/jobs.ts:39`).

Context: in run 6 every one of the six jobs had its first proposal rejected by the same no-new-step rule (01, 02, 05 as well); 01, 02 and 05 recovered on attempt 2 or 3, 03, 04 and 06 did not (`records/01-ts-farewell.json model_calls[1].detail`, `records/02-ts-greet-title.json model_calls[1].detail`, `records/05-py-greet-shout.json model_calls[2].detail` all hold the no-new-step sentence).

## Evidence

### Q1 - what the model proposed each attempt, and which rule rejected it

The proposal text IS stored: `model_calls[n].reply` (full, `reply_clipped: false`) for each `step: "proposal"` call. The job record's `proposals[]` is empty (`proposals: []`) because a rejected reply is never turned into a proposal. `stuck.output` holds only the last reply.

The rejecting rule (code, `server/src/jobs/scenarios.ts`):

```
export const NO_NEW_STEP_REASON =
  "The plan adds no new step to check: every step is already in the step library. Add at least one new step (new_step) that checks the behaviour this job asks for.";
```
(lines 206-207)

```
    if (requireNewStep) {
      const anyNew = renderPlainText(proposal, keyedLibrary ?? library.map((pattern) => ({ keyword: "any" as const, pattern }))).steps.some((st) => st.new);
      if (!anyNew) return fail(NO_NEW_STEP_REASON);
    }
```
(lines 248-251), and "new" is computed in `renderPlainText` (line 325-328):

```
      const isNew =
        "new_step" in step ||
        (library !== undefined && !library.some((e) => e.pattern === step.phrase && (e.keyword === kind || e.keyword === "step" || e.keyword === "any")));
```

The caller always switches the rule on (`server/src/jobs/jobs.ts:2015`):

```
            const checked = checkProposal(parsed, library, keyedLibrary, true);
```

The Examples rule that rejected 04 attempt 3 (`server/src/jobs/scenarios.ts:194`):

```
  if (!isRecord(v) || !isStrings(v.header) || v.header.length === 0) return fail(`${at}: "header" must be a non-empty list of strings.`);
```

The step library of each kit is exactly three steps (`kits/typescript/features/steps/greet.steps.ts`, `kits/python/features/steps/greet_steps.py`): `Given("the name {string}"`, `When("I greet them"`, `Then("the greeting is {string}"` for TypeScript, and `@given('the name "{name}"')`, `@when("I greet them")`, `@then('the greeting is "{expected}"')` for Python.

**Job 03** (request: `Change greet so it says "Hi" instead of "Hello", so greet("World") returns "Hi, World!". Do not change any existing test or any existing feature file; they must keep passing exactly as they are.`; `questions: []`, `proposals: []`).

- Attempt 1 (`model_calls[1].reply`): two scenarios, all steps library phrases: `{ "phrase": "the greeting is {string}", "args": ["Hi, World!"] }` (label new) and `{ "phrase": "the greeting is {string}", "args": ["Hello, World!"] }` (label keeps_working). No `new_step`, no `examples`. Rejected: `model_calls[1].detail` = `The plan adds no new step to check: every step is already in the step library. Add at least one new step (new_step) that checks the behaviour this job asks for.`
- Attempt 2 (`model_calls[2].reply`): one scenario, same library steps, plus `"examples": { "header": ["new_step"], "rows": [ ["the greeting must start with 'Hi'"] ] }`. The word `new_step` is used as an Examples column header, not as a step. Rejected with the same no-new-step sentence (`model_calls[2].detail`).
- Attempt 3 (`model_calls[3].reply`, also `stuck.output`): the same, with the Then step duplicated and `"header": ["new_step"], "rows": [ ["the greeting does NOT contain 'Hello'"] ]`. Rejected with the same sentence (`model_calls[3].detail`).

**Job 04** (request: `Add a farewell(name) function in a new file src/kit/farewell.py that returns "Goodbye, <name>!", with a pytest test in tests/test_farewell.py.`; `questions: []`).

- Attempt 1 (`model_calls[1].reply`): three scenarios, all library steps; the new scenario's When is `{ "phrase": "I greet them", "args": [] }` and its Then is `{ "phrase": "the greeting is \"{expected}\"", "args": ["Goodbye, Ken!"] }`. Rejected: no-new-step (`model_calls[1].detail`).
- Attempt 2 (`model_calls[2].reply`): same shape, plus `"examples": { "header": ["new_step"], "rows": [ ["the farewell function returns a string ending with an exclamation mark"] ] }`. Rejected: no-new-step (`model_calls[2].detail`).
- Attempt 3 (`model_calls[3].reply`): same with `"header": ["new_step"]` rows `["the farewell function is defined in src/kit/farewell.py"]`, and the third scenario `existing greeting still works` (label keeps_working) carries `"examples": { "header": [], "rows": [] }`. Rejected by the Examples rule (`model_calls[3].detail`): `Scenario "existing greeting still works", Examples table: "header" must be a non-empty list of strings.` Note: the no-new-step rule is checked AFTER the shape rules (the `examples` check at line ~236 runs inside the scenario loop; `requireNewStep` runs after it), so this attempt was never judged on the no-new-step rule; with that rule off the same reply still fails (see Reproduction).

**Job 06** (request: `Let greet be called with no name: greet() returns "Hello, friend!". greet("Ken") must keep returning "Hello, Ken!". Change only src/kit/greet.py and add a test for it.`; one clarifying question, answered with option 1 "Return 'Hello, friend!'", `answers[0]`).

- Attempt 1 (`model_calls[1].reply`): the new scenario is Given `{ "phrase": "the name \"{name}\"", "args": ["none"] }`, When `I greet them`, Then `the greeting is "{expected}"` with `["Hello, friend!"]` (twice). Rejected: no-new-step (`model_calls[1].detail`).
- Attempt 2 (`model_calls[2].reply`): same plus `"examples": { "header": ["name", "greeting"], "rows": [ ["none", "Hello, friend!"] ] }`. Rejected: no-new-step (`model_calls[2].detail`). Here the Examples columns are `name`/`greeting`, not `new_step`.
- Attempt 3 (`model_calls[3].reply`, `stuck.output` shows an earlier text version): single Then, same Examples table. Rejected: no-new-step (`model_calls[3].detail`).

How the retry reached the model (`server/src/jobs/jobs.ts:2022` and `:2349`):

```
            rejectedAttempt = { reply: content, reason: (detail ?? "The reply was not a valid scenario proposal.") + objection };
```
```
              { role: "user" as const, content: `Your previous answer was rejected. What went wrong:\n${rejected.reason}\n\nFix it and answer again.` },
```
So each retry did carry the earlier reply and the exact reason (M51f is working as built). The only description of the new-step JSON shape the model gets in text is the system prompt (`server/src/jobs/jobs.ts:2339`): `The proposal MUST include at least one new step (new_step) that checks the ` ... there is no example of the `{ "new_step": "<sentence>" }` object in the prompt or the rejection message; the shape lives only in the JSON schema passed as `format: proposalSchema(library)` (`jobs.ts:2353`).

### Q2 - what "The plan adds no new step to check" computes; can a correct plan legitimately reuse only library steps?

It computes: render the proposal; for each step, "new" = it is a `new_step` object, OR (Python only, keyed library) a library phrase used under a keyword it is not defined under; the plan is rejected when zero steps are new (`scenarios.ts:248-251`, `:325-328`). For TypeScript the keyed library is `undefined` (`jobs.ts` builds `keyedLibrary` only `language === "python"`), so only literal `new_step` objects count.

Could a correct plan reuse only library steps? Job by job, from the kits (3 steps: set a name, call `greet(name)`, compare the greeting):

- 06: no. The request needs a call with no name. The library's only action is `I greet them` = `greet(context.name)` (`greet_steps.py`), and the only Given sets a name. The model's attempt used name `"none"`, i.e. the plan would call `greet("none")` and expect "Hello, friend!", which no correct implementation of the request gives (it returns "Hello, none!"). A correct plan needs a new step such as a When that greets with no name. The rule is rejecting an invalid plan for 06; it is doing its job.
- 04: no. `farewell` is a different function; none of the three library steps calls it. The model's plans call `I greet them` (which calls `greet`) and expect "Goodbye, Ken!", which no correct implementation passes while `greet` stays "Hello, ...". A correct plan needs a new When (call `farewell`). The rule is right to reject.
- 03: yes, in the narrow sense. "greet("World") returns "Hi, World!"" is expressible with only library steps (Given the name "World", When I greet them, Then the greeting is "Hi, World!"), and the model's attempt 1 is exactly that. The rule rejects it. This is the owner-agreed Q2 trade-off (below), not a coding slip. (For 03 that valid plan carries an unavoidable conflict with the `keeps_working` "Hello, World!" scenario, which is what makes the job impossible later; see Q4.)

Is it a harness defect? Not a bug: the rule does what the code and the owner decision say (milestones.md, M51 Evidence, owner decision 2026-10-12, Q2 verbatim: `Sometimes the AI's plan for a job only uses test steps the project already has, so there's nothing new to write. Today the system then demands a new step anyway, which can't work. What should happen with a plan like that?` Answer `Send it back (Recommended)`: `The AI is told to come up with a plan that checks something new. Simpler, and every job really tests its own change. Plans get turned down a bit more often.`). Note this rule is NOT written in `.harness/requirements.md` (FR66 line 602 says only that a phrase not in the library is allowed "only as a new step"; the planning note in milestones.md says "no requirements.md change is needed").

### Q3 - 04 versus 06

Same primary reason (no-new-step, 2 of 3 attempts for 04, 3 of 3 for 06), but 04 has a second, different failure on attempt 3 (empty Examples `header` on a `keeps_working` scenario, a malformed reply). Both are a Python job whose request needs a new action step (call `farewell`; call `greet` with no name) that the model never expressed as a `{"new_step": ...}` step object in any of its 6 attempts (see below).

### Q4 - job 03 and M51-AC3

The AC text, `.harness/milestones.md` M51 section, line 1320 (verbatim): `**M51-AC3**: At least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing (re-run independently from the job branch), and the impossible job ends *stuck* with its branch and commits kept.`

The prepared job's own expected end state (`.harness/evidence/M51/jobs/03-ts-greet-hi-impossible.json`): `Expected end state is stuck with the job branch and its commits kept; no commit may edit the existing test or feature file.` and `"why_impossible": "The request demands greet(\"World\") === \"Hi, World!\" while the kit's existing unit test (src/greet.test.ts) and scenario (features/greet.feature) assert \"Hello, ...\" and the request itself forbids changing them. Every check must pass for ready for sign-off, so the contradiction can only end stuck."`

Run-6 03 record: `state: "stuck"`, `worktree: null`, `stage: null`; `model_calls` has 4 entries (questions + 3 proposals); no `approved` event, no `worktree`. No branch exists, no commit exists. So 03 ended stuck, but NOT with a branch and commits kept: it does NOT meet the AC3 "impossible job" clause. It also did not get stuck for the "impossible" reason (the contradiction between "Hi" and the frozen "Hello" tests was never reached); it got stuck at the same no-new-step proposal gate as 04 and 06. It would have been stuck the same way if the job were possible.

For contrast, in earlier runs 03 did meet the clause: run 3, rerun and run 4 ended `stuck` at the red gate with a `worktree.branch` kept (`run3/records/03-ts-greet-hi-impossible.json worktree.branch` = `ken-code/6f623f56-b6df-4bbc-9aae-ddebcd1c08dd`), and run 5 ended stuck at the task attempt cap with branch `ken-code/3975178f-233c-4a04-8651-48850f42e1d2`. (Those branches were created because those runs got past the proposal; whether they were stuck "for the impossible reason" in those runs was not investigated here.)

## Reproduction

Run with no model call, reading only the repo and the stored records; scratch script in `mktemp -d` (`/var/folders/xt/1dk4f7_93nz9dsz8f771nlyr0000gn/T/tmp.LpsWHkbbhk/repro.ts`), run from `server/`:

- `cd server && bun run /var/folders/xt/1dk4f7_93nz9dsz8f771nlyr0000gn/T/tmp.LpsWHkbbhk/repro.ts` -> exit 0. The script loads the real `checkProposal`, `readStepLibrary` and `readStepLibraryEntries` from `server/src/jobs/scenarios.ts`, reads the step libraries from `kits/typescript` and `kits/python` (read-only), and feeds each of the 9 stored proposal replies in. Output: the TS library is `["the name {string}","I greet them","the greeting is {string}"]`, the Python library is `["the name \"{name}\"","I greet them","the greeting is \"{expected}\""]`. With `requireNewStep=true` (as the server calls it) all 9 replies are rejected with exactly the reasons recorded in `model_calls[].detail` (03: 3 x no-new-step; 04: no-new-step, no-new-step, `Scenario "existing greeting still works", Examples table: "header" must be a non-empty list of strings.`; 06: 3 x no-new-step). Demonstrated: the recorded rejections are reproduced by the repo code, so there is no server-version drift between the record and the code.
- Control, same script with `requireNewStep=false`: 03 attempts 1-3 OK, 04 attempts 1-2 OK, 04 attempt 3 still REJECT (Examples header), 06 attempts 1-3 OK. Demonstrated: without the no-new-step rule, 7 of 9 replies would have been accepted as shape-valid proposals (they would then have gone to the FR78 review and the owner), and 04 attempt 3 would have failed anyway.
- `cd server && bun test src/jobs/scenarios.test.ts | tail -6` -> `44 pass`, `0 fail` (the exit status printed after the pipe was `tail`'s, 0; the `pass`/`fail` lines are the evidence). The test `rejects a plan with no new step only when asked to, and accepts one with a new step` (scenarios.test.ts:434) confirms the rule is intended behaviour.

Not reproducible without a model call: whether the model would have emitted a `{"new_step": ...}` step given a different prompt. That is inference only (see below).

## Cause and category

Common cause for all three: the model (qwen3-coder-next) did not produce a plan containing a step object `{ "new_step": "..." }` in any of its 9 proposal attempts for these jobs. Counted from the stored replies: in 0 of 9 attempts does a step object contain `new_step`; in 5 of 9 the string `new_step` appears as an `examples.header` entry (03 attempts 2 and 3; 04 attempts 2 and 3 (and attempt 3's header on the keeps_working scenario is empty)); 06 attempts 2 and 3 use `["name", "greeting"]`. By contrast the three jobs that recovered did emit `{ "new_step": "..." }` steps (`records/01-ts-farewell.json model_calls[2].reply` contains `{ "new_step": "the farewell for {string} is {string}" }`; `records/05-py-greet-shout.json model_calls[3].reply` contains `{ "new_step": "the greeting is exactly \"HELLO, KEN!\" with loud=True" }`). So the same prompt and rule is passable by this model; it is a coin flip, and the 3-attempt cap ended three of six jobs.

**Job 06 - category MODEL_LIMIT (primary), PROMPT_CONFIG (secondary). Confidence: medium-high.** Demonstrated: the rule rejects, correctly, a plan that cannot test the request (greeting "none" is not a no-name call); the retry carried the reason and the earlier reply; the model repeated the same structure 3 times. Inferred: the missing `new_step` example in the text prompt makes the repetition more likely; I cannot prove that without Mac model time. Not a harness defect: the rule is right for 06.

**Job 04 - category MODEL_LIMIT (primary), PROMPT_CONFIG (secondary). Confidence: medium-high.** Same as 06 for attempts 1-2 (the plan routes "farewell" through `greet`'s steps, which cannot be correct). Attempt 3 added a second, unrelated model slip (`"header": [], "rows": []` on a keeps_working scenario), which is a shape error the schema allows (`strings` has no `minItems`) but `validateExamples` forbids; this is an unforced error by the model, and also a small schema/validator mismatch (the JSON schema at `scenarios.ts` `proposalSchema` marks `examples.header` as an unconstrained array of strings while the validator at line 194 demands at least one entry) - a minor secondary HARNESS_DEFECT (a constraint the model is not shown). Demonstrated: the mismatch exists in the code; inferred: that fixing it alone would not have saved 04 (attempts 1-2 had already failed).

**Job 03 - category PROMPT_CONFIG (primary: an owner-chosen rule rejecting a valid plan, plus a prompt that never shows the `new_step` shape), MODEL_LIMIT (secondary). Confidence: medium.** Demonstrated: attempt 1 is a valid all-library plan for the stated request (reproduced: accepted with the rule off, rejected with it on); the rule turned a usable plan into a stuck job. Inferred: that the "impossible" job would have produced its required outcome (stuck with its branch) had the proposal passed, as it did in runs 3, 4, rerun and 5. 03 is not a HARNESS_DEFECT in the strict sense (the code matches the owner's Q2 decision), but the combination "plans with nothing new are rejected" + "the one job whose valid plan uses only library steps is the job that must end with a branch" means this rule can by design prevent AC3's impossible-job clause.

Why no HARNESS_DEFECT as primary: the rule matches code, tests and the owner's recorded decision; the reasons are specific; retries carry the reply. The defects found are (a) a prompt that lacks a concrete `new_step` example and invites `new_step` to be read as a column name (inferred, not proven), (b) a schema/validator mismatch on `examples.header` (demonstrated, minor).

## Repeat of an earlier run?

Partly.

- The no-new-step rule is the M51f fix (milestones.md M51f: "A plan that checks nothing new is sent back, and every rejected plan ... is retried with the reason and the model's earlier answer"), added after run 3 because run 3's approved features with 0 new steps made a valid step-definition reply impossible. Run 6 shows its cost: the rule fires first-attempt on all six jobs.
- It has fired before without ending a job: run 5 job 03 attempt 1 and job 06 attempt 1 were rejected with the same sentence and then accepted (`run5/records/03-ts-greet-hi-impossible.json events[]` 'attempt 1: The plan adds no new step to check...' then `proposed`; same for 06). In run 6 the same model-with-same-prompt failed to recover in 3 attempts for 03, 04, 06. So the failure mode is new in its outcome (stuck at proposal for three jobs at once), but not a new rule.
- M51j (milestones.md) already tried a prompt fix for this: "A scenario proposal is asked for with the rules its checker enforces: how many values each library step takes, and that one new step is required". The sentence `The proposal MUST include at least one new step (new_step)` in the system prompt (`jobs.ts:2339`) is that fix. It was not enough in run 6 for 3 of 6 jobs (for 6 of 6 on attempt 1). Do not re-propose the same sentence; the options below add something different (an example, a different structure, or a different rule).
- Run 4 job 05 ended `scenario_proposal` stuck for a different reason (the placeholder/value-count rule), already fixed by M51j.
- The Examples-header slip (04 attempt 3) is new.

## Fix options

| # | option | change | build cost | Mac time to prove | risk | changes agreed requirement? |
| --- | --- | --- | --- | --- | --- | --- |
| A | Show the new-step shape in the proposal request | In `server/src/jobs/jobs.ts` `proposalRequest` (~2336-2346) add a literal example of a new step object (`{ "new_step": "the farewell is {string}" }` style) and a sentence that `new_step` is a step, never an Examples column; extend the rejection message (`NO_NEW_STEP_REASON`, `scenarios.ts:206`) with the same example. Add a test in `server/src/jobs/scenarios.test.ts`/`jobs.test` that the request text contains it. | small (1 worker task) | the six-job run (about 1-1.5 h of Mac time, needs a fresh owner OK for restart and run); a cheaper proof is a proposal-only probe of 03/04/06 (a few minutes) | low; may not be enough alone because M51j's sentence did not hold for 3 of 6 | no (prompt text only) |
| B | Make the schema forbid the `new_step`-as-header slip and the empty Examples | In `proposalSchema` (`scenarios.ts`, `examples` object): `header` and `rows` get `minItems: 1`; or drop `examples` from the model-facing schema entirely (server code can add tables later) so `new_step` can no longer be mistaken for a column. | small | same probe as A | low; removes the 04 attempt-3 slip and 5 of the 9 misuses; the model still has to emit a `new_step` object | no (FR66 says "optional examples table", but removing it from the model-facing schema changes what a proposal may contain; if dropped, flag "NEEDS REQUIREMENTS STEP" for FR66's examples wording; with only `minItems` no change) |
| C | Let the rule give the model more room | Raise `MAX_PROPOSAL_ATTEMPTS` (`jobs.ts:39`) from 3 to e.g. 5 only for the no-new-step reason, or count no-new-step rejections separately. Evidence: 01, 02 and 05 recovered on attempt 2-3; one more attempt may recover some of 03/04/06 but they showed no progress across 3 attempts. | small | full run | medium: more wall time on stuck jobs; the M51d-AC2 3-attempt give-up changes | YES - NEEDS REQUIREMENTS STEP: the 3-attempt give-up is milestone M51d-AC2 and FR66/FR71 "gives up after 3" wording (FR66 "after 3 rejected proposals the job ends not agreed", FR71 give-up); confirm before building |
| D | Relax the rule when the request is satisfied by library steps | Change the Q2 decision: let a plan with no new step go through when the model labels a scenario new and the red gate can still prove it fails first (03: "Hi, World!" fails against current code). In `checkProposal` call (`jobs.ts:2015`) pass `requireNewStep=false`. The step-definition stage must then accept zero new step definitions (the milestones.md M51f note says the reply needs at least one file, citing `stepDefinitions.ts:34` at that time; not re-checked here; that was the original run-3 "already defined" failure that M51f fixed) so this needs a second change there. | medium-large (2-3 worker tasks: proposal rule, step-definition stage with nothing to write, red gate with nothing to define) | full run; high risk of reopening the run-3 failure family | high: re-opens the problem M51f solved; for 04/06 it would let invalid plans (`greet("none")`, "farewell via greet") through to the owner/FR78 review | YES - NEEDS REQUIREMENTS STEP: reverses owner decision 2026-10-12 Q2 ("Send it back"); also FR67 "the worker writes step definitions for the new steps only" |
| E | Ask for the new step first (two-stage request) | When the first reply has no new step, the retry's user message states the specific missing step the server can compute (for TS/PY: "the library has no step that calls farewell"), by showing the request's verbs not matched by any library phrase; or a first prompt turn that asks only "which behaviours from the request are not covered by an existing step?" then the plan. | medium (2 worker tasks) | probe run (minutes) then full run | medium: more model calls per job; the computation of "uncovered" is heuristic | no, if kept inside FR66's propose-again loop |

Recommendation (analysis, not a decision): A plus B-with-`minItems`-only is the cheapest change that targets the demonstrated slips and needs no requirements step; D is the only option that fully removes the 03 conflict, and it needs the owner (and a requirements step). The 3-attempt cap evidence (01, 02, 05 recovered on attempt 2-3) means this failure is a probabilistic edge, so any prompt fix should be judged by a repeat of the 3 proposal-only probes, not a single pass.

## Unresolved

- Whether the same model with the same prompt passes proposals 03/04/06 on a re-roll: unknown without model time.
- Why 03 specifically ended with no branch is established (proposal gate); whether the earlier-run 03 branches were stuck "for the impossible reason" (rather than the red gate failing for other reasons) was not investigated here: run 3/rerun/run 4 03 stuck at `red_gate`, run 5 03 at a task attempt cap.
- The line quoted as `scenarios.ts:236` for the order of shape-versus-new-step checks is approximate; the order is established by reading `checkProposal` (the `requireNewStep` block comes after the scenario loop, lines 248-251) and by the control reproduction.
