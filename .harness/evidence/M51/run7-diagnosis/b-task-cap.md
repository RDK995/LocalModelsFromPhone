# M51-T39 b: task 1 attempt cap on 04-py-farewell and 06-py-greet-default (run 7, read-only)

Records: `.harness/evidence/M51/run7/records/04-py-farewell.json` ("rec04"), `06-py-greet-default.json` ("rec06"), `03-ts-greet-hi-impossible.json` ("rec03"). Code paths are under `server/src/jobs/`. No model call, no server API call, nothing changed outside this file; the only other writes were scratch clones under a mktemp dir.

## Failure

Both jobs passed check-writing (red gate passed, 4 files frozen, plan accepted) and then ended `stuck` at "reached its attempt cap (5 attempts)" on task 1.

- **04-py-farewell.** The plan has 2 tasks. Task 1 = create `src/kit/farewell.py`, with `unit_test_command` `pytest tests/test_farewell.py`; creating `tests/test_farewell.py` is task 2. Task 1's own unit check therefore runs a test file that cannot exist yet, and its only editable file is `src/kit/farewell.py`. The check failed 18 of 18 times (exit 4, file not found). The worker's source was correct from its first edit and the scenarios check passed whenever it was run.
- **06-py-greet-default.** Task 1 passed lint, typecheck and unit, then failed the `scenarios` check (`uv run behave --name ^new$ --name ^keeps_working$`, exit 1) every time. The frozen new step `no name is provided to greet` sets `context.name = None` and the frozen library step `I greet them` calls `greet(context.name)`. The worker's usual fix, `greet(name: str = 'friend')`, therefore returns "Hello, None!". The worker saw only "ASSERT FAILED:" and never the value.

## Evidence

### Q1. The five task-1 attempts

**04 plan** (rec04 `plan.tasks[0]` and `plan.tasks[1]`):

```
"files": ["src/kit/farewell.py"], "unit_test_command": "pytest tests/test_farewell.py"
"goal": "Create tests/test_farewell.py with pytest tests for the farewell function covering the scenarios"
```

**04 failing check, every time** (rec04 `checks[0]`; the same 18 times as `check: "unit"`, 18 lint pass, 18 typecheck pass):

```
"command": "uv run pytest tests/test_farewell.py",
"exit_status": 4,
"output": "ERROR: file or directory not found: tests/test_farewell.py"
```

Not exit 127: the M51zc change worked (the planner's bare `pytest` ran as `uv run pytest`). Final stuck block (rec04 `stuck.output`): "The unit check failed (uv run pytest tests/test_farewell.py, exit 4).\nERROR: file or directory not found: tests/test_farewell.py".

**04 what the worker changed.** Branch `ken-code/5b53ab9e-b22a-40dd-bb7f-838d986bbbe5`, `git log` shows only "ken-code: checks frozen" on top of "Initial commit from the Python starter kit"; `git status --short` shows `?? src/kit/farewell.py` (never committed). First edit (rec04 `model_calls[12].reply`): `{"action":"edit","path":"src/kit/farewell.py","content":"def farewell(name):\n    return f'Goodbye, {name}!'\n"}`, then (`model_calls[13]`) the same with `name: str` and `-> str`. Attempts 2-5 re-write the same file (`model_calls[30]`, `[31]`, `[42]`). It also:
- ran the scenarios check, which passed: rec04 `checks` has `uv run behave --name ^new$ --name ^new_also$` exit 0, "2 scenarios passed, 0 failed, 1 skipped";
- asked for a package 8 times: rec04 `events[20]` "package_requested ... pypi pytest@7.4.0: Need pytest for running unit tests", and `events[21]` "pypi pytest@7.4.0" refused (all 8 refused, `package_requests[0..7].decision.kind` = "refuse"; the scripted driver refuses every package, see run6-diagnosis/c-package-cap.md). pytest is installed (it exits 4, not 127): the request was a misreading of exit 4;
- tried to read the missing test file: `model_calls[24].detail` = `Rejected: "tests/test_farewell.py" does not exist.`
- tried `ls tests/`: `model_calls[33].detail` starts `Refused: "ls tests/" was not run. It is not on the allow-list.`

It never tried to write `tests/test_farewell.py`. It could not have: the edit rule is `workerTurn.ts:129` `Rejected: "${edit.path}" is not one of this task's files (${taskFiles.join(", ")}).` (the same refusal appears in rec06 `model_calls[63].detail` for `tests/test_greet.py`), and the task lists only `src/kit/farewell.py`.

**04 the retry ladder could not help.** Split: rec04 `model_calls[39].detail` and `[40].detail` both `Task 2 names the file "tests/test_farewell.py", which is not one of the failing task's files.` (`jobs.ts:1534`: a split may only use the failing task's files), then `events[33]` "the planner gave no usable split in 2 tries, so the split was skipped". Owner question: rec04 `task_question.options[0]` "Create the tests directory and test file manually before retrying" (chosen, `events[35]`); the worker has no way to do that.

**04 shown the failure?** Yes. `jobs.ts:1642-1646` builds the retry message `The previous attempt failed: ${previous.reason}${previous.check ? ...trimFailureOutput(previous.output, task.files)` and the failure here is the full, honest text above. The failure was shown and was correct; the worker could not act on it.

**06 plan** (rec06 `plan.tasks`, before the split): task 1 `"files": ["src/kit/greet.py"], "unit_test_command": "uv run pytest tests/test_greet.py -v", "scenarios": ["new"]`... (the split at `events[20]` produced `uv run pytest tests/test_greet.py::test_greet_no_name -v` and `...::test_greet_with_name -v`, test names that exist nowhere).

**06 failing check** (rec06 `checks[4]`, repeated at `checks[12]`; lint, typecheck and unit passed just before each, `checks[1..3]`, `checks[9..11]`):

```
"command": "uv run behave --name ^new$ --name ^keeps_working$",
"exit_status": 1,
"output": "      ASSERT FAILED:\nFailing scenarios:\n0 features passed, 1 failed, 1 skipped\n1 scenario passed, 1 failed, 1 skipped\n5 steps passed, 1 failed, 3 skipped"
```

**06 frozen files** (`git show b712322:...` in rec06's worktree):

```
@given("no name is provided to greet")
def step_no_name(context: Any) -> None:
    context.name = None
```
```
@when("I greet them")
def step_greet(context: Any) -> None:
    context.greeting = greet(context.name)
```
```
@then('the greeting is "{expected}"')
def step_check(context: Any, expected: str) -> None:
    assert context.greeting == expected
```

**06 what the worker changed.** Worktree `dd1c653e-...` has one uncommitted change, `src/kit/greet.py`: `def greet(name: str = 'friend') -> str:`. History (rec06 `model_calls`): `[10]` first edit `def greet(name: str = 'friend') -> str:`; `[24]-[26]` `name: str = None` / `Optional[str] = None` returning `"Hello, friend!"` when None; `[32]` `def greet(name: str | None = None) -> str:\n    if name is None:\n        return \"Hello, friend!\"` (this version would pass the scenarios check, see Reproduction); then `[34]` the worker overwrote it with `def greet(name: str = 'friend') -> str:` without running the scenarios check in between (its only check was `{"action":"check","check":"unit"}`, `[33]`), and attempts 3-5 wrote the 'friend' default again (`[47]`, `[65]`). Other turns: `[41]` `uv run behave --name ^new$ --name ^keeps_working$ 2>&1` -> `ConfigError: No steps directory in '.../2>&1'` (the shell redirect is passed as an argument; `checks[13]`); searches such as `{"action":"search","query":"scenarios","check":"scenarios"}` (wrong shape, `[38]`-`[43]`); an edit of `tests/test_greet.py` refused as not a task file (`[63]`).

**06 shown the failure?** Yes, the same trimmed text as above. It does not say which scenario failed or what value came back. `trimOutput.ts` keeps a line only if it matches `FAILURE = /error|assert|expect|received|fail|.../i` (`trimOutput.ts:21-22`), so the lines `Scenario: new`, `Given no name is provided to greet` and `features/job-....feature:3  new` are dropped; the kit's bare `assert context.greeting == expected` prints no values. Fed the real behave output of the 'friend' version, the pure function returns exactly the recorded string (see Reproduction).

**Turn cap, cut-off, protected files.** All five attempts of each job ended "did not pass its checks within 12 turns" (the 12-turn cap), not by a cut-off reply: `reply_clipped` is False in every `model_calls[]` entry of rec04 and rec06. rec04 `protected_tests` and rec06 `protected_tests` are `[]`; no frozen-file refusal occurred. The only "not one of this task's files" refusal is the test-file edit in 06 (`[63]`). In 04 the `loop_guard` fired twice (`events[18]`, `events[32]`: "same_error: it hit the same error 3 times in a row.").

### Q4. 03

rec03 ended "reached its attempt cap (5 attempts)" with a different mechanism: its plan is one task (`"files": ["src/greet.ts"], "unit_test_command": "bun test src/greet.test.ts"`) and the checks fail because the existing test says `expect(greet("World")).toBe("Hello, Wor...` while the request asks for "Hi, World!". That is the designed impossible conflict; no missing-file or step-trap mechanism. Not the same as 04 or 06.

## Reproduction

All in scratch clones under `/var/folders/xt/1dk4f7_93nz9dsz8f771nlyr0000gn/T/tmp.VBwTmQzqbz` (`git clone` of each job worktree; nothing written to ~/.phone-models).

04, in the clone of branch `ken-code/5b53ab9e-...` (HEAD `ec2a6a6`), with a hand-written correct `src/kit/farewell.py` (`def farewell(name: str) -> str: return f'Goodbye, {name}!'`) and no other change:

| command | exit |
|---|---|
| `uv run ruff check` | 0 |
| `uv run pyright` | 0 |
| `uv run behave --name '^new$' --name '^new_also$'` | 0 ("2 scenarios passed, 0 failed, 1 skipped") |
| `uv run pytest tests/test_farewell.py` | **4** (no tests / file absent) |
| same, after also writing `tests/test_farewell.py` (5 lines) | 0 |

So the frozen scenario checks are passable by a correct implementation; task 1's unit check is not, by anything task 1 is allowed to write. This is a gate that can never pass for task 1 as planned.

06, in the clone of branch `ken-code/dd1c653e-...` (HEAD `b712322`, frozen steps):

| `src/kit/greet.py` | `uv run behave --name '^new$' --name '^keeps_working$'` |
|---|---|
| the worker's `def greet(name: str = 'friend') -> str:` | exit **1**, output matches the record ("1 scenario passed, 1 failed, 1 skipped", "5 steps passed, 1 failed, 3 skipped") |
| hand-written `def greet(name: str \| None = None) -> str:` with `if name is None: name = 'friend'` | exit **0** ("2 scenarios passed, 0 failed, 1 skipped"); `uv run ruff check` 0, `uv run pyright` 0, `uv run pytest tests/test_greet.py` passed |

So a correct implementation exists and passes the frozen checks, but only a None-aware one; the obvious default-argument one cannot.

Trim function, pure, no model: `cd server && bun run <scratch>/trim.ts` (calls `trimFailureOutput(<raw behave output of the 'friend' version>, ["src/kit/greet.py"])`), exit 0, printed `"      ASSERT FAILED:\nFailing scenarios:\n0 features passed, 1 failed, 1 skipped\n1 scenario passed, 1 failed, 1 skipped\n5 steps passed, 1 failed, 3 skipped"`, byte-identical to rec06 `checks[4].output`. This demonstrates the worker was never shown the failing scenario or the value.

Not reproducible without a model: why the worker overwrote its passing version at `[34]` (inference below).

## Cause and category

**04: HARNESS_DEFECT, confidence high, demonstrated.** The planner (prompt at `jobs.ts:1327-1332`) is told only to give each task "the command that runs its unit tests". `validatePlan` (`taskPlan.ts:55-113`) checks the command against the allow-list but never that the test file exists or is among the task's files or an earlier task's. The task runner then runs that unit test with a one-file edit scope. The plan put the test in task 2 and the unit command in task 1; no code that task 1 may write can pass, and the retry ladder (split limited to the failing task's files, `jobs.ts:1534`; owner question; package requests) has no move that fixes it. Secondary: PROMPT_CONFIG (the planner prompt does not say a task's unit test must exist when the task runs; the worker prompt does not say the test belongs to a later task). The model's misreading of exit 4 as "pytest missing" (8 refused package requests) is a MODEL_LIMIT that only wasted turns; the code was right and complete from the first reply.

**06: PROMPT_CONFIG primary, confidence medium-high, demonstrated for the mechanism, inferred for the worker's choice.** Code is working as written. The proposal put the "no name" case into a new step that stores `None` (`greet_steps_new.py`), and the frozen library step `I greet them` passes it straight to `greet`. That contract ("no name" means the value `None`) is not stated in the task prompt, and the natural implementation `name='friend'` cannot satisfy it. The failure is hidden: `trimOutput.ts` drops the scenario and step lines, and the kit's bare `assert` prints no values, so the worker had "ASSERT FAILED:" and nothing else (demonstrated above). Secondary MODEL_LIMIT: the worker had a passing version at `model_calls[32]` and replaced it at `[34]` without running the scenarios check (inference: it preferred the simpler default-argument form; the record gives no reason). Secondary HARNESS_DEFECT, small: the trimming rule makes behave failures unreadable (not a bug in intent; the rule is documented, but its effect here is that the failing step is invisible).

Whether 04 and 06 "should" have been caught earlier: the step-definition review passed 06's `step_no_name` (rec06 `events[12]` "attempt 1: review: passed"); it is not asked whether the step's stored value fits the code under test (that is the F-libcode gap, FR78(A)).

## Repeat of an earlier run?

- **04, partly.** The run-6 diagnosis of 05 (`run6-diagnosis/c-package-cap.md`) found the same family of symptom (pytest package requests refused, 5-attempt cap) with cause "bare pytest exit 127", fixed by M51zc. M51zc worked: run-7 04's unit check returns exit 4, not 127. The cause here is different and was masked then: run 6's 05 plan has the same shape, task 1 `"unit_test_command": "pytest tests/test_greet.py::test_greet_loud"` with the new test only in task 3 (`.harness/evidence/M51/run6/records/05-py-greet-shout.json plan.tasks[2]` `"files": ["tests/test_greet.py"]`), and the run-6 note records `::test_greet_loud ... exit 4` as the next blocker. So this is the next blocker in the same chain, now demonstrated; run 7 job 05 was a different failure (see c-protected-file.md).
- **06: new.** Run 6's 06 never got past proposals (rejected 3 times, run6-diagnosis/diagnosis.md line 22), so this is the first time its step-definition choice ran. Related earlier note: run6 line 36 expected "a clearer example in our instructions" (F-prompt, built as M51zb) to help the model's own mistakes; here the proposal and checks were accepted, the problem is the contract between a new step and the existing step.
- 03: same mechanism as neither (see Q4).

## Fix options

Not re-proposed: M51za/M51zb/M51zc (built, run 7 ran with them; M51zc verified working on 04).

| option | change | build cost | Mac time to prove | risk | changes agreed requirement? |
|---|---|---|---|---|---|
| **04-A plan check: unit test file must exist or be created by this task** | In `validatePlan` (`taskPlan.ts`) reject a plan where a task's `unit_test_command` names a path that is neither in git (`worktreePath` listing) nor in that task's `files` (reason text lets the planner re-plan; `MAX_PLAN_ATTEMPTS = 2`), and add one sentence to the planning system prompt (`jobs.ts:1327`) ("the unit test file must already exist or be one of this task's files"). Tests: `taskPlan.test.ts`, prompt text test. | small (1-2 tasks) | none to build; about 10-15 min to see a plan comply on a live run (inference) | the planner has only 2 re-plans; a model that keeps naming a later task's test file would end stuck at plan stage ("rejected 2 times") instead of at the cap, still a fail but a clearer one | no (a validation inside FR68's re-plan rule, same shape as the "approved scenario not covered" rejection); confirm against FR68 wording at the requirements read |
| **04-B runner: skip a unit check whose test file does not exist yet** | In `planChecks`/`runTaskChecks` (`taskChecks.ts`), if the unit command names a nonexistent test path, treat the unit check as not applicable for that task (still run lint, typecheck, scenarios) and let the test-writing task prove it. | small | none | weakens "each task's unit test passes" (FR69 text) for tasks whose tests come later; fail-first (`taskFailFirst.ts`) is unaffected | **NEEDS REQUIREMENTS STEP** (FR69, component C16: ordered per-task checks incl. the task's unit tests) |
| **04-C allow the test file as part of the task** | When the plan's unit command names a missing path, add that path to the task's `files` (limit 2 files, `MAX_TASK_FILES`) so the worker may create it. | small | none | the plan can then name 3 paths; interacts with the "at most 2 files" rule and fail-first (a new test must fail before the change, `taskFailFirst.ts`) | **NEEDS REQUIREMENTS STEP** (FR68's 2-file cap, FR67 fail-first) |
| **06-A show the failure: make behave failures readable** | In `trimOutput.ts` keep the failing `Scenario:`/step lines and any `Assertion`/captured output for behave (and have the kit's `then` steps assert with a message, e.g. `assert context.greeting == expected, context.greeting`); show which scenario failed. Tests: `trimOutput.test.ts`. The kit change is in the fixture-project kit (`server/scripts/m51-live-jobs*`/starter kit) - the kit is outside this packet, so its location should be confirmed. | small | none to build; about 15-20 min live to check the worker now corrects to a None-aware default (inference) | longer retry messages (cap `MAX_TRIMMED_CHARS = 2000` already bounds it) | no |
| **06-B state the step contract in the worker task** | In the worker's first message (`jobs.ts:1672`) add the frozen step definitions' bodies for the task's scenarios (what a new step stores/passes). This is F-libcode applied to the worker side (the review side is FR78(A)). | medium (2-3 tasks; prompt budget with `num_ctx`) | about 15-20 min live | longer prompt; the worker may still ignore it | F-libcode for the review is **NEEDS REQUIREMENTS STEP** (FR78(A)); worker-side display alone is probably not covered by an FR - to be checked at the requirements read |
| **06-C F-values** (new steps carry quoted values) | A new `no name` step would carry no `None` convention; F-values would replace the step with the explicit `the name ""`-style or a stated argument, avoiding the hidden `None`. | medium-large | live run needed | model may still pick unusable values | **NEEDS REQUIREMENTS STEP** (FR66, FR67/FR72) |

My evidence: **F-libcode is more compelling** than before (06 is the first run where the new step's stored value, `None`, collided with a reused library step the review had no view of). **F-cap** is not compelling for 04 or 06: the failures are deterministic or hidden, not a matter of more tries (18 identical failures in 04; 6 identical in 06); raising the 5-attempt cap would only add more identical failures. **F-values** is a plausible alternative to 06-A/B but larger. **F-allowreuse** is not touched by this evidence.

Note on a counter-hypothesis checked: that the worker was blocked by the frozen-file or protected-test refusals. It was not (`protected_tests` empty, no refusal of a frozen file in either record).
