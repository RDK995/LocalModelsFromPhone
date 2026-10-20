# M51zy diagnosis: why jobs 01, 02 and 05 ended stuck

Read-only diagnosis, 2026-10-20. Nothing was restarted, launched or edited; no model was called. Sources:
`.harness/evidence/M51zy/records/*.json`, `.harness/evidence/M51zs/records/*.json`,
`.harness/evidence/M51zx/try1/records/01-ts-farewell.json`, `.harness/evidence/M51zn/try1/records/02-ts-greet-title.json`,
`server/src/jobs/jobs.ts`, `server/src/jobs/taskPlan.ts`, `server/scripts/m51-live-jobs.ts`, and
`git diff 587a3eeb ab5e686 -- server/`.

## Code each run used

- M51zs server HEAD: `587a3eebb5982cc098d567238f0ba2809649a5bf` (`.harness/evidence/M51zs/pre-restart.log`).
- M51zy server HEAD: `ab5e686f3a53a4f95c52a48240fe641d816ab570` (`.harness/evidence/M51zy/pre-restart.log`, `readiness.log`).
- Models identical in both: job model `qwen3-coder-next:latest` num_ctx 32768, review model `qwen3.8:27b`.
- `git log --oneline 587a3eeb..ab5e686 -- server/` shows only the five M51zw commits (3bfc5e8, 5987703, 83e8f85, 3ba001a, 8050ff7).
  Non-test changes are confined to:
  - `server/src/jobs/scenarios.ts` `validateStep`: a new step containing any of `( ) { } / \` is refused (was `{ }` only),
    plus the new constants `NEW_STEP_SPECIAL_CHARACTERS`, `NEW_STEP_PLAIN_WORDS_RULE`, `newStepPlainWordsReason`.
  - `server/src/jobs/jobs.ts` ~line 2629: the proposal system prompt now includes `NEW_STEP_PLAIN_WORDS_RULE`.
- Nothing in planning (`taskPlan.ts`, `planTasks`), the red gate (`redGate*.ts`), the step-definition loop, or the reviewers changed.
- The new refusal never fired in this run: `grep -c "contains the character" records/*.json` is 0 for all six records. Every
  `proposal_rejected` event in 01/02/05 is the older "matches the library step" refusal.

## Job 01 (01-ts-farewell): stuck at planning

### What happened

Approved scenarios (`records/01-ts-farewell.json` `approved_scenarios.feature`):

```
  Scenario: new
    Given I store the name "Alice" for farewell
    When I call the farewell function with "Alice"
    Then farewell returns "Goodbye, Alice!"

  @keeps_working
  Scenario: keeps_working
    Given the name "Bob"
    When I greet them
    Then the greeting is "Hello, Bob!"
```

Scenario names from the proposal: `['new', 'keeps_working']`. Red gate passed on attempt 1, checks frozen (commit 1793fc0).

Plan attempt 1 (`model_calls[6]`, outcome `invalid`), reply:

```json
{"tasks": [
  {"goal": "Create src/farewell.ts with a farewell(name) function that returns 'Goodbye, <name>!'",
   "files": ["src/farewell.ts"], "unit_test_command": "bun test src/farewell.test.ts", "scenarios": ["new"]},
  {"goal": "Create src/farewell.test.ts with unit tests for the farewell function",
   "files": ["src/farewell.test.ts"], "unit_test_command": "bun test src/farewell.test.ts", "scenarios": ["new"]}]}
```

Rejection (three reasons): test file not in task 1; "Task 2 only adds the new test file(s) ... a test added after its code
cannot fail first"; and `The approved scenario "keeps_working" is not covered by any task. Add "keeps_working" to the scenarios of the task that delivers it.`

Plan attempt 2 (`model_calls[7]`, outcome `invalid`). The retry prompt quoted all three reasons verbatim under
"Your previous plan was rejected for these reasons; plan again and fix every one:". Reply:

```json
{"tasks": [{"goal": "Add farewell(name) function in src/farewell.ts and its unit test in src/farewell.test.ts",
  "files": ["src/farewell.ts", "src/farewell.test.ts"],
  "unit_test_command": "bun test src/farewell.test.ts", "scenarios": ["new"]}]}
```

Rejection: `The approved scenario "keeps_working" is not covered by any task. Add "keeps_working" to the scenarios of the task that delivers it.`
`MAX_PLAN_ATTEMPTS = 2` (`server/src/jobs/jobs.ts:88`), so the job went stuck: "The plan was rejected 2 times: ...".

### Is the coverage check mis-matching?

No. `server/src/jobs/taskPlan.ts:158-164` does an exact `includes` against `approved_scenarios.proposal.scenarios[].name`.
The approved name is literally `keeps_working`; neither plan reply contains the string `keeps_working` anywhere in
`scenarios`. No slug, case, or normalisation issue is involved, and the scenario has no brackets/slashes, so the M51zw rule
played no part (job 01's new steps were accepted first time on that rule).

### Contributing factors (not defects in the check)

- The plan system prompt (`jobs.ts` ~1529) describes `scenarios` as "the names of the approved scenarios it delivers". A
  keeps_working scenario is not "delivered" by any task, which plausibly nudges the model to leave it out even though the
  next sentence says "Every approved scenario must be named by at least one task".
- Only one retry is allowed. In both job 01 runs with a plan step (M51zx try 1 and this one) the first plan made the same
  "test file in a later task" mistake (M51zx attempt 1 had `[['new farewell returns correct string'], ['new farewell returns correct string']]`, invalid);
  job 04 shows the same first-attempt split in both M51zs and M51zy. So the single retry is routinely spent fixing that, and any
  second mistake is fatal.
- In earlier job 01 runs the proposer wrote a single `new` scenario (M51zs, M51zx), so there was no keeps_working scenario to
  forget. This run's proposer added one; the planner then forgot it twice.

### Verdict

(a) Model variance: the planner model genuinely omitted the scenario in both attempts, after being told by name to add it.
The harness check behaved correctly. Confidence: high.
Secondary design weakness (not a bug): 2 plan attempts + "delivers" wording make this failure easy to hit.

## Job 02 (02-ts-greet-title): stuck at the red gate

### The "4 failures"

They are the 4 step-definition attempts (`MAX_STEP_DEFINITION_ATTEMPTS = 4`, `jobs.ts:81`), each failing the red gate for the
same reason. `stuck.steps_tried`:

```
attempt 1: red gate failed - passed: Scenario "new without title" passed. It must fail first.
attempt 2: red gate failed - passed: Scenario "new without title" passed. It must fail first.
attempt 3: red gate failed - passed: Scenario "new without title" passed. It must fail first.
attempt 4: red gate failed - passed: Scenario "new without title" passed. It must fail first.
```

Not a compile error, missing step definition, or environment fault: `tsc --noEmit` ran clean, lint/typecheck ("step_file_checks")
passed all 4 times, the step-definition reviewer passed all 4 times, and the runner output shows the expected failure for the
truly new scenario:

```
  1) new with title ...
       Then greet returns "Hello, Dr Ada!" # features/steps/greet-optional-title.steps.ts:36
           + 'Hello, Ada!'
           - 'Hello, Dr Ada!'
3 scenarios (2 passed, 1 failed)
```

### Why

The approved feature labels existing behaviour as new:

```
  Scenario: new without title          <- label "new"
    Given the name is "Ada"
    When I call greet with "Ada" alone
    Then greet returns "Hello, Ada!"
```

Proposal labels: `[('new with title','new'), ('new without title','new'), ('existing greet with one argument still works','keeps_working')]`.
`greet("Ada")` already returns "Hello, Ada!", so a correctly written step definition must pass this scenario; the red gate
(`server/src/jobs/redGateTypescript.ts:269`) correctly refuses a "new" scenario that already passes. Rewriting step definitions
can never fix that honestly, so the 4 attempts (about 8 minutes) were spent on an unwinnable loop.

The scenario reviewer failed the proposal 4 times, but its final objections were about wording ("holds implementation detail",
"not in the step library"); it never flagged the "new without title" label. After the review cap the proposal was shown for
approval with `review_objection` attached (`jobs.ts` ~2333-2349), and the driver approves any proposal without placeholder
values (`server/scripts/m51-live-jobs.ts:234-244`); it does not read `review_objection`.

### Compared with M51zs

M51zs job 02 labelled the same pair correctly: `[('greet with title argument','new'), ('greet without title still works','keeps_working')]`;
its red gate passed on attempt 1 and it reached ready_for_sign_off. M51zn try 1 also labelled correctly (`'keeps working without title'`).
Same code in every path that matters; the difference is what the proposer wrote.

### Verdict

(a) Model variance (the proposer mislabelled a scenario; the red gate was right to refuse it). Confidence: high.
Harness design gap that turned it into a stuck job: a red-gate failure of kind `passed` (new scenario already passes) is
retried only by rewriting step definitions (`jobs.ts:1168-1419` loop), which cannot fix a wrong label in the frozen feature.
There is no route back to the proposer or the owner. That is a design gap, not a coding bug.

## Job 05 (05-py-greet-shout): stuck at the red gate

### The "4 failures"

`stuck.steps_tried`: attempts 1, 2 and 4 failed the red gate; attempt 3 failed the step-definition review.

```
attempt 1: red gate failed - keeps_working_failed: Scenario "keeps_working_without_loud" is labelled keeps_working, so it must pass now,
  but step "greet returns "Hello, Ken!"" failed: ASSERT FAILED: expected 'Hello, Ken!', got TypeError("greet() got an unexpected keyword argument 'loud'").
  Fix the step definitions so this existing behaviour passes.
attempt 2: (same)
attempt 3: step-definition review failed - When I call greet with Ken and loud set to {flag}: The step definition does not do what its words say. ...
  the code calls `greet(context.name)` without the `loud` argument if the function doesn't support it yet ...
attempt 4: (same as 1)
```

Not a compile error, missing step, or environment fault: pyright reported `0 errors`, ruff/pyright step-file checks passed all
4 times, behave ran all 6 steps. The truly new scenario failed as expected (`TypeError ... 'loud'`).

### Why

The approved "keeps working" scenario requires the new feature:

```
  @keeps_working
  Scenario: keeps_working_without_loud
    Given I set up to greet a person named Ken with loud mode off
    When I call greet with Ken and loud set to False
    Then greet returns "Hello, Ken!"
```

"loud set to False" means calling `greet("Ken", loud=False)`, which the current code rejects. So a "must already pass" scenario
cannot pass before the work is done. The only way to make it pass is a step definition that silently drops `loud` - which is
exactly what attempt 3 tried and the step-definition reviewer rightly refused. The loop was unwinnable.

The scenario reviewer caught this precisely on review 4 (recorded as `proposals[0].review_objection`):

> "keeps_working_without_loud: The label is wrong. ... The scenario, however, explicitly sets `loud` to `False` in the When step.
> Since the `loud` argument is new behavior added by this job, a scenario testing the new argument (even with the default value)
> should be labeled "new". A "keeps working" scenario should test the existing call signature `greet("Ken")` without the new argument"

Review 4 was the last allowed rewrite round, so the proposal went to approval carrying that objection, and the driver approved it
(`m51-live-jobs.ts:242`).

### Compared with M51zs

M51zs job 05's keeps_working scenario used library steps with no `loud` at all:

```
  @keeps_working
  Scenario: keeps_existing_normal_greeting
    Given the name "Ken"
    When I greet them
    Then the greeting is "Hello, Ken!"
```

It passed scenario review on review 3, the red gate on attempt 1, and reached ready_for_sign_off. Same code paths; different proposal.

### Verdict

(a) Model variance (the proposer wrote a keeps_working scenario that uses the new argument). The red gate and the step-definition
reviewer both behaved correctly. Confidence: high.
Same design gap as job 02, plus: the reviewer's correct objection had no effect because (i) the review cap was reached and (ii) the
stand-in owner (driver) approves regardless of `review_objection`. In a real run, the owner would see the objection.

## Did M51zw cause any of this?

Very unlikely. The only behaviour change reachable in this run is one extra sentence in the proposal prompt
(`NEW_STEP_PLAIN_WORDS_RULE`); its refusal never fired. Planning, red gate, step-definition and review code are byte-identical
between the two runs. A prompt change shifts what the model writes, so an indirect influence on wording cannot be ruled out, but
there is no mechanism linking "no brackets" to mislabelling a scenario or forgetting a scenario name in the plan, and the same
mislabelling pattern is visible in reviewer complaints in earlier runs (e.g. M51zs job 05 review 2:
"new_normal_greeting: The label is wrong ..."). Confidence that M51zw is not the cause: medium-high.

## Shared across 02 and 05

1. Both failed because the proposer gave a scenario the wrong label ("new" for old behaviour in 02; "keeps working" for a scenario
   that uses the new argument in 05). Not a test-harness, compile, or environment problem.
2. Both went through 4 failed scenario reviews (the cap) and reached approval with an unresolved `review_objection`.
3. Both then spent all 4 step-definition attempts (about 8-9 minutes each) on a red-gate failure that no step-definition rewrite
   could fix, because the cause is in the frozen, approved feature file. The harness has no "the scenarios themselves are wrong,
   go back to the proposal" exit from that loop.
4. Neither left a commit (`commit count: 0`) because checks are only frozen and committed after the red gate passes.

## History (results.md per run)

| run | 01 | 02 | 05 |
| --- | --- | --- | --- |
| M51 run9 | ready | ready | ready |
| M51zs | stuck (brackets, fixed by M51zw) | ready | ready |
| M51zn try 1 (02 alone) | - | ready | - |
| M51zx try 1 (01 alone) | ready | - | - |
| M51zy | stuck (plan) | stuck (red gate) | stuck (red gate) |

## Overall

All three are (a) model variance; the harness's checks were each correct. None is a code defect in the sense of a check
mis-firing. Two design weaknesses make variance turn into "stuck" more often than necessary:

- A red-gate failure that means "the scenario's label is wrong" (`passed` on a new scenario, or `keeps_working_failed` where the
  keeps-working scenario exercises new behaviour) is retried only by rewriting step definitions (`server/src/jobs/jobs.ts:1168-1419`),
  which cannot succeed. Routing it back to the proposer (or to the owner) would be the fix.
- Planning gets only 2 attempts (`server/src/jobs/jobs.ts:88`) and the first is routinely spent on the "test in a later task"
  mistake; the plan prompt's "scenarios it delivers" wording may encourage dropping keeps-working scenarios.

Also of note for test runs: the driver approves proposals that carry a reviewer objection, so it is a more lenient owner than a
real one would be (`server/scripts/m51-live-jobs.ts:234-244`).
