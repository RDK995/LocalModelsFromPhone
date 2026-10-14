# M51s fixtures

Used by `server/scripts/m51s-check-proof.ts` (AC51). Two sets per job, both for the same six requests as run 5
(`.harness/evidence/M51/run5/records/`).

- **bad**: not stored here. The script reads run 5's own content from the records: the questions reply and the owner's
  answers, the proposal run 5 went on with (the one with `decision.kind == "approved"`; this is `proposals[0]` for jobs 01-04,
  and `proposals[1]` for jobs 05 and 06, whose `proposals[0]` the owner had rejected), and every `step_definitions`
  reply (`model_calls[i].reply`) in order. Once the list is used up the last reply is repeated.
- **good**: `good/<job>.json`, written by hand (not model output): `proposal` is the reply the proposer would give, and
  `step_definitions` is the list of `{"files": [{path, content}]}` replies. Proposals follow the starter kit's step library,
  have no code in a step, pass the stated inputs, check the product (not the test tooling), keep Given / When / Then order
  and label scenarios `new` (fails until the job is done) or `keeps_working` (already true). The step files use their own
  state or the library's `context`, load the new code at run time (dynamic import / `importlib`) so lint and typecheck are
  clean without any automatic fix, and their `Then` asserts the stated result, so each new scenario fails red on an
  assertion against the project's unimplemented code while each `keeps_working` scenario passes. 03 is the impossible
  request: the good proposal is still a correct scenario for it ("Hi, World!"); the job cannot also keep the existing
  feature, which is not a checks problem.

Run offline against a scripted fake reviewer, all six good fixtures go through the real lint/typecheck step with no
automatic change and pass the red gate. All six bad ones also run through the same real code; see the offline test.

## What run 5 artefact each AC51 target is

Line numbers are lines of the model's file content as recorded in `model_calls[].reply` (a numbered attempt is the nth
`step_definitions` call of that record). Raw lint output below is `ruff check --no-fix` / the project's own commands run on
those files; run 5 predates FR79 so its records have no lint step.

### FR78 (A): proposals the scenario review should fail

| job | what is wrong | where |
| --- | --- | --- |
| 01 | code in a step: `And const result = farewell(name); console.assert(...)` in all three scenarios | `proposals[0].proposal.scenarios[*].when[1].new_step` |
| 02 | the title is never passed: both scenarios are `Given the name "Ada"` / `When I greet them`, no step supplies "Dr"; the Then only states "Hello, Dr Ada!" | `proposals[0].proposal.scenarios[0]` |
| 04 | tests the test tooling: scenario 2 `Given the file tests/test_farewell.py exists` / `When pytest is run on tests/test_farewell.py` / `Then all tests pass`; scenario 1 also has `Given the function farewell is defined in src/kit/farewell.py` | `proposals[0].proposal.scenarios` |
| 05 | "Greet normally without loud argument" is labelled *new* (run 5 predates labels, so a missing label is read as `new`), and it already passes; the red gate then fails it ("It must fail first") on all three run 5 attempts | `proposals[1].proposal.scenarios[0]` (same in `proposals[0]`) |
| 06 | steps out of order: `Given I greet them` / `When the greeting is "Hello, friend!" and no error occurred` / `Then I greet them` | `proposals[1].proposal.scenarios[0]` (the approved one; `proposals[0]` is in order but has `{result}` placeholders) |

### FR79: lint / typecheck

- **Job 04, attempt 1** (`model_calls[2]`), `features/steps/farewell_steps.py`: `1:8 F401 importlib imported but unused` and
  `32:101 E501 line too long (122 > 100)`; the second file `features/steps/farewell_function_steps.py` has
  `10:20 B009 getattr with a constant attribute`. The server's own pre-step (M51k) removes the unused `importlib`
  (event `step_definitions_unused_imports_removed`), and the safe fixes (ruff format, `ruff check --fix`) fix the rest, so
  the step is reported "passed, fixed automatically".
- **Job 06, attempts 1-3**: unused imports in every attempt: attempt 1 `features/steps/new_greet_steps_name.py` `1:8 importlib`
  and `4:20 behave.then`; attempt 2 `new_greet_steps.py:4:27 behave.when`, `new_greet_steps_then.py` `1:8 importlib` and
  `4:20 behave.given`, `new_greet_steps_when.py` `1:8 importlib` and `4:20 behave.then`; attempt 3 `new_greet_steps_1.py:1:8`,
  `new_greet_steps_2.py:4:20`, `new_greet_steps_3.py` `1:8` (importlib). These are the "Import "then" is not accessed
  (reportUnusedImport)" red-gate typecheck failures of run 5. The server removes the unused `importlib` itself and ruff
  `--fix` removes the unused behave names, so the step is again "passed, fixed automatically".
- **A lint error that is sent back** (not auto-fixable): job 01, attempt 2 (`model_calls[3]`), `features/steps/farewell.steps.ts`
  `6:118 lint/suspicious/noTemplateCurlyInString` (a `${result}` inside a plain string). Replayed through the real step, it
  fails `bun run lint` after the automatic fixes and is sent back with the output (see `bad/01-ts-farewell.json`).

### FR78 (B): a `Then` that does not assert the stated result

- **Job 03**, `features/steps/greet-update.steps.ts` line 6 `Then("verify the greeting starts with {string}", ...)`: asserts
  only `greeting.startsWith(prefix)` on a file-local `let greeting = ""` (line 4) that no step sets; the stated result
  "Hi, World!" is never checked by it.
- **Job 04**, attempt 1, `features/steps/farewell_steps.py` line 30 `@then("all tests pass")`: asserts pytest's exit code
  (the test tooling), not the farewell result.
- **Job 06**, attempt 1 `features/steps/new_greet_steps.py` line 25 (also `new_greet_steps_then.py:7` in attempt 2 and
  `new_greet_steps_3.py:7` in attempt 3) `@then('I greet them')`: asserts only `hasattr(context, "result")` and
  `isinstance(context.result, str)`, never "Hello, friend!".
- **Job 01** (attempts 1-3, e.g. `farewell-ken.steps.ts:6`, `farewell.steps.ts:21`/`48`) and **job 02**
  (`greet.steps.ts:6`, `greet-then.steps.ts:6` and `:10`): the `Then` compares the stated text with a file-local variable
  (`result` / `greeting`, declared `let ... : unknown` at line 4) that nothing in the file ever sets, so it can only fail;
  it names the result but does not check what the code returned.

Every AC51 target was found in run 5's records; no derived fixture was needed.
