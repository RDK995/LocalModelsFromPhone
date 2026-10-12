# M51 run 3 - T18: why 01-ts-farewell's scenario proposals were rejected, and why it has no branch

Research only. Code citations are at HEAD a77b41c. `git diff 6b36c3f HEAD -- server/` is empty, so every
`server/` line cited here is also the code run 3 ran on (6b36c3f). Re-checked by
`repro/T18/proposal-path-diffs.sh`. OBSERVED = shown by code, record or repro. INFERRED = my reading,
not demonstrated.

## Short answer

- **The packet's premise is wrong.** No rule forbids a Then step that reuses a When phrase, either in the
  validator or in the requirements. The run-1 proposal for this same job had `Then I greet them` with
  `args: []`. The server accepted it, and the owner approved it. Run 3's reply was rejected by the
  **argument-count rule** at `server/src/jobs/scenarios.ts:124`. All three Then steps were
  `{"phrase": "I greet them", "args": ["Goodbye, <name>!"]}`. That phrase has 0 `{…}` placeholders but was
  given 1 arg. (OBSERVED, repro claims 4-7.)
- **The rule is sound but invisible to the model.** The JSON schema sent to Ollama as `format` does not limit
  `args` per phrase, so the rejected reply **fits the schema** (OBSERVED, repro claim 3). The prompt never
  mentions args, placeholders or the phrase list (OBSERVED). The retry sends the **identical request**, with
  no reason and no earlier reply (OBSERVED). The reason the server records is the generic
  "The reply was not a valid scenario proposal." (OBSERVED).
- **No branch is intended.** A worktree and branch are created only after the owner approves (FR66:
  "Nothing in the project changes before approval"). (OBSERVED.)
- **Classification: mainly a server/harness defect.** There are three parts: the schema and the validator
  disagree, the retry is blind, and the prompt is silent on args. Picking the wrong phrase is a model mistake,
  but the server gave the model neither the information nor the feedback to correct it.

## (d) The three proposal replies and the outcome

**Only the third reply was saved.** `proposeScenarios` keeps only `lastOutput`
(`server/src/jobs/jobs.ts:1783,1793,1837`). Proposal calls go through `chat`, not `chatLogged`
(`jobs.ts:1792` vs `2032`), and the log line stores no content anyway. So the replies for attempts 1 and 2
cannot be recovered. They survive only as generic lines (OBSERVED):

- `$.model_calls[1..3].detail` = `"The reply was not a valid scenario proposal."` (all three; outcome `"invalid"`)
- `$.stuck.steps_tried` = `["attempt 1: reply rejected - The reply was not a valid scenario proposal.", "attempt 2: reply rejected - …", "attempt 3: reply rejected - …"]`
- `$.stuck.reason` = `"The model gave no usable scenario proposal in 3 attempts."`, `$.stuck.failing_check` = `"scenario_proposal"`
- `$.events[3]` = `{"kind": "stuck", "detail": "The model gave no usable scenario proposal in 3 attempts."}`
- `$.worktree` = `null`, `$.proposals` = `[]`

Attempt 3's reply, verbatim from `$.stuck.output` (977 chars, under the 4000-char cut at `jobs.ts:1837`, so it
is complete):

```json
{
  "feature": "Farewell Function",
  "scenarios": [
    { "name": "returns greeting with provided name",
      "given": [ { "phrase": "the name {string}", "args": ["Alice"] } ],
      "when":  [ { "phrase": "I greet them", "args": [] } ],
      "then":  [ { "phrase": "I greet them", "args": ["Goodbye, Alice!"] } ] },
    { "name": "handles names with spaces",
      "given": [ { "phrase": "the name {string}", "args": ["John Doe"] } ],
      "when":  [ { "phrase": "I greet them", "args": [] } ],
      "then":  [ { "phrase": "I greet them", "args": ["Goodbye, John Doe!"] } ] },
    { "name": "handles empty name",
      "given": [ { "phrase": "the name {string}", "args": [""] } ],
      "when":  [ { "phrase": "I greet them", "args": [] } ],
      "then":  [ { "phrase": "I greet them", "args": ["Goodbye, !"] } ] }
  ]
}
```

(Whitespace compacted. The scenarios, steps and values are exactly as recorded.)

The run-3 job also asked one question and got an answer: `$.questions[0].text` = "Which testing framework should be
used for the unit test?", answered `Jest` (`$.answers[0].option` = 0). That question and answer went into the
proposal prompt (`jobs.ts:1847-1851,1857`).

### Which rule rejected it (OBSERVED, `repro/T18/replay-proposal.ts`)

The library offered was `["the name {string}", "I greet them", "the greeting is {string}"]`. It was read by the
server's own `readStepLibrary` (`scenarios.ts:43-51`) from a copy of the fixture's step file at base commit
41adcdb (`git show 41adcdb:features/steps/greet.steps.ts`). There was no server-held library: `~/.phone-models/jobs/step-library/`
does not exist, so `readServerStepLibrary` returns `[]` (`stepLibrary.ts:21-23`). The library is assembled at
`jobs.ts:1780`.

Validation path: `jobs.ts:1801` `validateProposal(parsed, library)` → `scenarios.ts:154-179` → `validateSteps`
(`:131-140`) → `validateStep` (`:120-129`). The deciding line is:

```ts
if (v.args.length !== placeholders(v.phrase).length) return null;   // scenarios.ts:124
```

`placeholders("I greet them")` is `[]` (`scenarios.ts:113-114`), and `args.length` is 1, so the result is null.
The repro shows:
- the reply parses as JSON, and `validateProposal` returns null (claim "validateProposal(reply) is null").
- each step was placed alone into a known-good scenario. The only failures were `scenarios[0].then[0]`, `scenarios[1].then[0]` and
  `scenarios[2].then[0]`. Every Given and When step is valid. (`the name {string}` with `""` is fine because `isStrings` allows an empty string.)
- **with the Then `args` emptied, the same reply validates.** So a Then step that reuses the When phrase is
  accepted. The arg count alone caused the rejection.
- the same reply validates if the Then phrase is changed to `the greeting is {string}` and the args are kept. That is the
  phrase the model most likely meant (INFERRED).
- the rule is already covered by a unit test: `server/src/jobs/scenarios.test.ts:154-165` ("rejects an args count that differs
  from the placeholder count", including `when[0].args = ["x"]` on a no-placeholder phrase).

For attempts 1 and 2 the rule is **not known**. Their replies were not saved (see above). The same request
was sent each time, so the same kind of mistake is plausible, but that is INFERRED.

### Is the rule correct?

- **No requirement forbids a Then step that reuses a When phrase, and no code does either.** FR66
  (`.harness/requirements.md:593-602`) requires 1–3 scenarios that fill a JSON schema, with library phrases "offered to the
  model as allowed values" and other phrases allowed "only as a new step". FR66 says nothing about arg
  counts or about which keyword a phrase may appear under. AC46 (`requirements.md:928-932`) asks only that
  "scenarios are rendered from the schema and library steps are offered". (OBSERVED)
- The arg-count rule is not written in the requirements, but it follows from them. FR66 says "server code renders the
  `.feature` file, so it is always well-formed". `stepText` (`scenarios.ts:196-203`) fills placeholders in order and
  **silently drops surplus args**. The repro renders the rejected reply and gets `Then I greet them`, and the expected value
  `"Goodbye, Alice!"` is gone. Such a Then has no expected value to assert. FR67 (`requirements.md:603-612`)
  would then fail it at the red gate ("fails on a `Then` step's assertion", and the "every `Then` step definition contains an
  assertion" lint). So the validator is **not stricter than the requirements in effect**. Rejecting the reply is right. What
  is wrong is that the rule is enforced only after generation, without saying why, and that the schema allows the reply. (OBSERVED for the rendering; the
  red-gate consequence is INFERRED.)
- The run-1 approved proposal (`.harness/evidence/M51/records/01-ts-farewell.json` `$.proposals[0].proposal`, Then
  `{"phrase":"I greet them","args":[]}`) shows the opposite gap. A Then reusing the When phrase passes validation and
  then fails later: run 1's `$.events[6]` = `red_gate attempt 1: failed - dry_run: Step "I greet them" is ambiguous.`.
  Nothing in the proposal step checks that a Then step can assert anything. That is a separate gap and outside this task.

### Does the prompt tell the model about the rule?

No (OBSERVED; `proposalRequest`, `jobs.ts:1846-1877`, re-checked by repro claim 9). The whole system message is
(`jobs.ts:1866-1869`):

```ts
"You propose 1 to 3 behaviour scenarios (Given/When/Then) for a coding job. Reuse the existing step phrases " +
"wherever possible; only when none fits, give a step as new_step. Fill every quoted value in a step with " +
"concrete example values taken from the owner's request and answers (for example \"Ken\" or \"Goodbye, Ken!\"), " +
"Do not use parameter names such as \"name\", \"expected\" or \"value\". Reply with JSON only.",
```

The user message holds only the project, language, request, Q&A and owner rejection notes (`jobs.ts:1847-1859`).
The library phrases appear **only** in `format: proposalSchema(library)` (`jobs.ts:1873`). There they are an
`enum` on `phrase`, and `args` is a plain `string[]` with no length bound (`scenarios.ts:69-74`). Nothing tells
the model that `args` must hold one value per `{…}` placeholder. Nothing tells it which phrase is the assertion (`the greeting is {string}`)
and which is the action (`I greet them`). The phrases are not even listed in the prompt text. Whether
Ollama shows the `format` schema to the model as text, rather than only constraining sampling with it, cannot be seen from this repository
(INFERRED: it most likely constrains sampling only).

The rejected reply **conforms to `proposalSchema(library)`** (repro claim 3, checked with a small validator for
the keywords that schema uses). So even perfect schema-constrained decoding would allow it.

### Was the rejection reason fed back on the retry?

No (OBSERVED). Each attempt calls `this.proposalRequest(job, language, library)` (`jobs.ts:1792`). That request is built only from
`job.request`, `job.questions`/`job.answers` and the **owner's** rejection notes (`p.decision.note`, `jobs.ts:1852-1854`). None of these change
between attempts inside the loop (`jobs.ts:1784-1844`). The validator's failure is not passed on: the attempt's
`detail`, `lastOutput` and `stepsTried` are never read by `proposalRequest`. The validator itself returns only `null`, with no reason
(`scenarios.ts:153-179`). So attempts 2 and 3 were identical requests, sent with `think: false`
(`jobs.ts:1875`). This differs from what FR71 (`requirements.md:646`) asks for failing tasks ("retry with the real
failure output"). FR71 is worded for tasks, and the proposal step has no requirement of its own for retries.

## Why no branch

OBSERVED from code:
- A proposal failure ends at `jobs.ts:1835-1841`. It sets `state = "stuck"` and `stuck`, and saves. Nothing else runs.
- Only `approve` (`jobs.ts:689-703`) puts a job on the scheduler (`this.scheduler.add(job)`, `:699`). The scheduler
  then calls `startJob` (`:748`, `:767`), which calls `createWorktree` for a fresh job (`:807-813`). `createWorktree`
  (`:876-901`) is the only place that sets `job.worktree` and logs `worktree_created`.
- 01 never had a proposal to approve (`$.proposals` = `[]`), so `$.worktree` = `null`. The live log agrees: `live-run.log:8`
  "ended stuck in 24.1s, 4 model calls, branch null".

**Intended.** FR66: "Nothing in the project changes before approval". The test is
`server/src/http/jobsProposals.test.ts:233` ("AC4: the project folder is untouched from asking through approval",
comparing HEAD, status, branches and worktrees before and after). FR71's "the branch, commits and worktree are kept" applies to
stuck *tasks* that already have a branch. It does not apply here.

## Comparison: run 1, rerun and run 3

| run | server | proposal calls | invalid |
|---|---|---|---|
| run 1 | 4090970 (`.harness/evidence/M51/readiness.log:3`) | 6 | **0** |
| rerun | 6cdaa80 (`rerun/readiness.log:3`) | 16 | 9 |
| run 3 | 6b36c3f (`run3/readiness.log:3`) | 12 | 6 |

(OBSERVED, `repro/T18/tally-proposals.ts`. All three runs used the same model, `qwen3.6:35b-a3b`, with num_ctx 32768
(`readiness.log:6` in each), and 01's request text was identical in all three runs.)

What changed in the proposal path (OBSERVED, `repro/T18/proposal-path-diffs.sh`):
- **run 1 → rerun:** M51b T1 (4705e46) added the system-prompt sentence "Fill every quoted value in a step with concrete
  example values taken from the owner's request and answers (for example "Ken" or "Goodbye, Ken!"), Do not use parameter
  names …". In `scenarios.ts` only `extractStepPatterns` was split out (a refactor, with no change to validation).
- **rerun → run 3:** `scenarios.ts` is unchanged, and so are the prompt and the schema. The only proposal-path change is M51d T2 (d9ca831),
  which fills in `job.stuck` on give-up (`jobs.ts:1781-1783,1793,1803,1834-1837`). That reporting change is why run 3
  has the saved reply and the rerun has none. M51c touched no proposal code. M51d T1 (d1832c2) changed only step definitions.
- **01 in the rerun** (`rerun/records/01-ts-farewell.json`): attempt 1 was `invalid` (reply not saved; that server
  predates the stuck fill-in), and attempt 2 was accepted: Given `I greet them`, When/Then `new_step` (`$.proposals[0].proposal`).
  The accepted reply validates against the same library (repro).
- **05 in the rerun** (`rerun/records/05-py-greet-shout.json`): proposals 1 and 2 were valid but rejected by the driver for
  placeholder values (`$.proposals[0..1].decision.note`). Then three `invalid` calls ended the job stuck. None of those replies was saved
  (`$.stuck` is null in that record), so the rule that rejected them **cannot be determined**.

INFERRED, not demonstrated: invalid proposals started when the M51b sentence arrived (0/6 → 9/16 → 6/12). Run 3's 01 reply has exactly the run-1 shape
(`Then I greet them`) plus the concrete expected value `"Goodbye, …!"` the new sentence asks for, attached as an
arg to a phrase that cannot take one. The sentence's own example ("Goodbye, Ken!") is this job's expected value. With
one saved reply and a sampling model, this is a strong hint but not proof.

## Classification

**Server/harness defect (primary), with a model mistake on top.** OBSERVED parts: (1) the schema sent as `format`
allows replies the validator rejects; (2) the prompt never states the arg rule or lists the phrases; (3) retries are
blind repeats; (4) the rejection reason and the earlier replies are thrown away, so neither the model nor the owner can see
them. The model's part: it chose the action phrase where the assertion phrase belonged. INFERRED: the M51b prompt
sentence encourages this.

## Candidate fixes

| # | What changes | Failures it removes | Effort | Confidence |
|---|---|---|---|---|
| F1 | `proposalSchema` (`scenarios.ts:60-109`): one `anyOf` branch per library phrase, `phrase: {const/enum:[p]}`, `args: {minItems: n, maxItems: n}` where n = `placeholders(p).length` | Makes run 3's 01 reply impossible to produce if Ollama's grammar honours `minItems`/`maxItems` on arrays (not verified here). The validator still catches it otherwise | S | Medium (depends on Ollama's support for these keywords; easy to check with a unit test on the generated schema plus one manual call) |
| F2 | `validateProposal` returns a reason (scenario index, group, step, rule: "phrase 'I greet them' takes 0 values, got 1"), recorded in `model_calls[].detail` and `stuck.steps_tried`. Keep every rejected reply (e.g. `stuck.outputs[]`), not just the last | None directly. Makes every future proposal failure explainable (today the rerun 05 and run 3 attempts 1–2 are unknowable) | S | High |
| F3 | Retry with the failure: on an invalid attempt, add the previous reply (assistant) and the F2 reason (user) to the next request, as FR71 does for tasks | The blind repeat that used up all 3 attempts on 01. Likely turns most single-mistake replies into a valid attempt 2 | S–M | Medium-high (INFERRED: depends on the model following the note, as it did for the driver's placeholder notes in the rerun 05) |
| F4 | Prompt text: list the library phrases with their keyword and arg count (e.g. `Then: the greeting is {string} (1 value)`, `When: I greet them (no values)`), and say "args has exactly one value per {…}; put expected results in a Then phrase that has a placeholder". Reword the M51b example so it does not suggest attaching "Goodbye, Ken!" to any step | The wrong-phrase choice seen in 01 run 3. Possibly part of the post-M51b rise in invalid replies (INFERRED) | S | Medium |
| F5 | Record each library phrase's keyword (Given/When/Then from the step file; `TS_STEP`/`PY_STEP` already match it, `scenarios.ts:34-35`) and allow only Then-defined phrases or `new_step` in `then` (schema and validator) | The gap behind run 1's 01 (`Then I greet them` accepted, then failed the red gate as ambiguous). Also blocks run 3's mistake | M | Medium (needs a requirements note: FR66 does not currently restrict phrases by keyword) |

Not recommended: dropping surplus args, or turning such a step into `new_step` automatically. Rendering would then
produce a Then with no expected value (repro claim 6), which only moves the failure to the red gate.

Suggested order: F2 + F3 first (small, they make retries useful and every failure visible), then F1 + F4. F5 needs a
product decision.

## Reproduction commands

Each must exit 0. Outputs (with HEAD) are saved next to the scripts as `*.log`.

```sh
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T18/replay-proposal.ts   # -> ALL CLAIMS HOLD, exit 0
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T18/tally-proposals.ts   # -> ALL CLAIMS HOLD, exit 0
sh /Users/ryankenny/Projects/CodingHarnessv2/.harness/research/M51-run3/repro/T18/proposal-path-diffs.sh               # -> ALL CLAIMS HOLD, exit 0
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposals.test.ts   # -> 37 pass, 0 fail, exit 0
```

The fixture copy used by `replay-proposal.ts` is `repro/T18/fixture-m51-ts-41adcdb/features/steps/greet.steps.ts`
(from `git -C ~/Projects/ken-code/m51-ts show 41adcdb:features/steps/greet.steps.ts`). The scripts make no model calls,
make no HTTP calls, and write nothing.
