# M51-T17 - Why the third run's red-gate dry runs found undefined steps, and why the typecheck failed

Research only. Repo HEAD 7800c0d; `git diff 6b36c3f HEAD -- server/` is empty, so every `server/` line cited
here is the same as at 6b36c3f, the build run 3 ran on. Records: `.harness/evidence/M51/run3/records/<job>.json`.
Fixtures (read only): `~/Projects/ken-code/m51-py` (c187837) and `~/Projects/ken-code/m51-ts` (41adcdb).
OBSERVED = shown by code, a record or a repro below. INFERRED = my reading; not shown.

## 0. Limit on the evidence: the model's step-definition replies are not saved

Neither the job record nor anything else on disk keeps the step-definition reply. `jobs.ts:952` gets the reply
(`content`). Only `model_calls[].detail` (a rejection) and `events[]` (gate result, removals) are saved
(`jobs.ts:972-1006`). The job's own step files are deleted before each retry (`jobs.ts:944`,
`removeStepFilesExcept`), and the worktrees hold only the fixture's step file (`features/steps/greet.steps.ts` /
`greet_steps.py`). OBSERVED. So "what the reply contained" can only be quoted where gate output or an event
reveals it. In every other case the repro scripts rebuild a file that **gives exactly the recorded output**,
and those rebuilds are labelled as such.

## 1. Python jobs 04, 05, 06: "undefined or pending" dry runs (attempt 2 of each)

### What was undefined (quoted)

- 04 `events[10].detail`: `attempt 2: failed\n- dry_run: Step "the greeting is "Greeting"" is undefined or pending.` (x2).
  Feature (`approved_scenarios.feature`): `Given the greeting is "Greeting"` / `When I greet them` / `Then the greeting is "Greeting"` (two scenarios).
- 05 `events[9].detail`: 16 lines, `the greeting is "Hello, Ken!"`, `the name "Ken"` (x12), `I greet them`, ...
  Feature: `Given the greeting is "Hello, Ken!"` / `When I greet them` / `And the name "Ken"` x3 / `Then I greet them` / `And the name "Ken"` x3 (two scenarios).
- 06 `events[7].detail`: `- dry_run: Step "I greet them" is undefined or pending.` (x2).
  Feature: `Given I greet them` / `When I greet them` / `Then the greeting is ""Hello, friend!""` (and `""Hello, Ken!""`).

### What the replies contained

Not stored (section 0). What the records do show: in 04 and 06 attempt 2 the reply passed validation and was
written, but not one of its definitions matched a failing step. In 05 attempt 2 the server removed
`the greeting is "{expected}"` from the reply (`events[8]`: `attempt 2: removed "the greeting is "{expected}"" (already defined in features/steps/greet_steps.py)`).
In 06 attempt 3 it removed `"I greet them"` **twice** from one reply (`events[8]`, `events[9]`). OBSERVED.

### Root cause: behave matches a step by its keyword; the server ignores keywords - SERVER DEFECT (OBSERVED)

1. **behave looks up a step only among the definitions registered for that step's keyword.** It also checks
   definitions registered with `@step`. `behave/step_registry.py:180-188` (behave 1.3.3 in the fixture venv):
   `candidates = self.steps[step.step_type]; more_steps = self.steps["step"]`. An `And` line takes the keyword
   of the line above it.
2. **The fixture library defines each phrase under one keyword only.** `features/steps/greet_steps.py`:
   `@given('the name "{name}"')`, `@when("I greet them")`, `@then('the greeting is "{expected}"')`.
3. **The server drops the keyword everywhere.**
   - Library extraction: `scenarios.ts:35` `PY_STEP` matches `@(?:given|when|then|step)`, and `scenarios.ts:38-40` keeps only the text.
   - Proposal schema: library phrases are allowed in any of `given`/`when`/`then` (`scenarios.ts:67-78, 91-93`). Validation does not check keyword either (`scenarios.ts:120-129`).
   - Step-definition prompt: `stepIsDefined` (`stepDefinitions.ts:287-291`) is text-only, so `stepDefinitions.ts:381-382` marks e.g. `- [already defined - do not define again] Given the greeting is "Greeting"`. The repro prints this line.
   - Redefinition check: `readStepLibraryFiles` maps text to file (`stepDefinitions.ts:206-213`). `removeLibraryRedefinitions` captures the keyword (`PY_CALL`, `stepDefinitions.ts:112`, group 1) but compares only the text (`stepDefinitions.ts:181-182`). A keyword-correct definition like `@given('the greeting is "{expected}"')` is therefore removed. If it is the only thing in the reply, the whole reply is rejected (`stepDefinitions.ts:100-106`).
4. **Every failing step is a library phrase under a keyword the library does not define:**
   04 `Given the greeting is` (library: `@then`). 05 `Given the greeting is`, `And the name` after `When`/`Then`
   (library: `@given`), `Then I greet them` (library: `@when`). 06 `Given I greet them` (library: `@when`).
   No other step failed.

Repro `py-behave-keyword.ts`, run on a copy of m51-py with the recorded feature and **only the library**
(no job step file):
- (b) `runRedGatePython` gives output **byte-identical** to the recorded attempt-2 `red_gate` event for all three jobs. So the replies added nothing that changed the result.
- (c) `validateStepFiles` rejects the keyword-correct definitions with the same message the records show for 04 attempts 1/3 and 06 attempt 1: `The step "..." is already defined in features/steps/greet_steps.py. Do not define it again; ...`.
- (d) The same definitions, written anyway, clear the dry run for 04, 05 and 06. For 06 the whole red gate passes.
- (e) A reply defining `I greet them` under both `@given` and `@when` loses both, which gives the two removal events recorded for 06 attempt 3.

**Classification: server/harness defect.** The model was told not to define these steps
(`[already defined - do not define again]`). It was then refused, or had the definition stripped, when it tried
the one repair that works. Its rejected attempts (04 a1/a3, 05 a1, 06 a1, 06 a3 x2) **are consistent with** trying
exactly that repair. That reading is INFERRED: the keywords of the rejected definitions are not recorded, because
the removal/rejection messages print only the text. 05 attempt 3 tried to rewrite `features/steps/greet_steps.py`
(`model_calls[5].detail`). That is INFERRED to be the same repair, made in the library file.

**Second, separate trap (OBSERVED in code; whether it mattered here is INFERRED).** Job 04's approved feature
has **no new step** (the repro prints no `[new]` line for 04, 05 or 06). The reply must still name 1-5 files
(`STEP_DEFINITIONS_SCHEMA` `minItems: 1`, `stepDefinitions.ts:33`). A reply that defines only library steps is
rejected as a whole (`stepDefinitions.ts:100-106`). So a job with no new steps can only get past validation by
inventing a step that nothing uses.

**Side observation (not a dry-run cause).** 06's feature reads `Then the greeting is ""Hello, friend!""`.
`stepText` inserts a non-`{string}` placeholder argument unquoted (`scenarios.ts:201`), and the library phrase
already has quotes around `{expected}`, so the model's quoted argument doubles them. 03 has the same issue the
other way round: `{string}` with an argument that already holds quotes becomes `"\"Hello\""` (`scenarios.ts:192-194`).
The step still matches the dry run, but the expected value then includes the quote characters. INFERRED to break
the later green phase. This was not tested here.

## 2. Job 06 attempt 3: pyright `reportMissingTypeStubs` on `behave.api.pending_step`

### Quoted (stuck.output, also `events[10].detail`)
```
...steps.py:4:6 - error: Stub file not found for "behave.api.pending_step" (reportMissingTypeStubs)
...steps.py:4:37 - error: Import "StepNotImplementedError" is not accessed (reportUnusedImport)
...steps.py:8:5 - error: Function "_get_greet" is not accessed (reportUnusedFunction)
...steps.py:8:16 - error: Type of parameter "context" is unknown (reportUnknownParameterType)
...steps.py:8:16 - error: Type annotation is missing for parameter "context" (reportMissingParameterType)
5 errors, 0 warnings, 0 informations
```

### Findings
- **The red gate's typecheck command** is `uv run pyright`, run over the whole project (`redGatePython.ts:186`). Any non-zero exit is a `compile_error` (`redGatePython.ts:189-190`). OBSERVED.
- **Missing stubs for behave are an error because of the fixture's config.** The fixture's `pyproject.toml` has `[tool.pyright] typeCheckingMode = "strict"`, which treats them as errors. behave ships no `py.typed` (OBSERVED: no `py.typed` in the venv's `behave/`). Repro `py-pending-step-typecheck.ts`: the same file in a copy switched to `standard` has no `reportMissingTypeStubs`. A `# pyright: ignore[reportMissingTypeStubs]` on the import also clears it. The fixture's own top-level `from behave import given, then, when` passes strict pyright (control check), so only the submodule import triggers it. OBSERVED.
- **M51c's guidance does not recommend or permit `behave.api.pending_step`.** It never mentions it: `grep pending_step` finds nothing in `server/src` or `.harness/archive/M51c.md`, and the repro checks the built prompt. The Python guidance (`stepDefinitions.ts:340-351`, example `stepDefinitions.ts:300-318`) says: `look it up at run time with importlib.import_module and getattr, call it inside try/except Exception` and `import only the names your file uses`. OBSERVED.
- **Where the import came from: behave's own snippet, which the server passes back to the model.** After a failed gate, the next attempt's prompt gets `previous = formatFailures(gate.failures, gate.output, 4000)` (`jobs.ts:1000`, `stepDefinitions.ts:256-259`). That includes the raw runner output, and behave's dry-run output ends with:
  ```
  You can implement step definitions for undefined steps with these snippets:

  from behave.api.pending_step import StepNotImplementedError
  @then(u'the name "Ken"')
  def step_impl(context):
      raise StepNotImplementedError(...)
  ```
  The repro shows this text is in the attempt-3 feedback for 04, 05 and 06. Its import and its unannotated `context` match errors 4:6, 4:37 and 8:16. OBSERVED that the snippet was shown; INFERRED that the model copied it (the reply is not stored).
- **The server's redefinition removal can create errors 4:37 and 8:5.** Attempt 3 had two `I greet them` definitions removed (`events[8]`, `events[9]`). `removeLibraryRedefinitions` deletes the decorated function, then `dropUnusedImports` tidies only the `from behave import ...` line (`stepDefinitions.ts:148-166, 201`). A helper (`_get_greet`) or another import (`StepNotImplementedError`) used only by a removed definition is left behind, unused, and strict pyright rejects it. OBSERVED as a mechanism; INFERRED for this reply.
- The repro rebuilds the recorded positions (line 4 import, line 8 `def _get_greet(context):`) and gets **all five recorded errors exactly**: same line:col, message and rule (`py-pending-step-typecheck.ts`). The rebuilt file is not the reply.

**Classification: mostly harness.** The gate feeds behave's typing-hostile snippet to the model as advice. Strict
pyright then rejects it, and the removal step leaves orphans behind. The remaining model error is the unannotated
`context`, which goes against the pattern file shown to it.

## 3. TypeScript job 03

### Attempt 3: the two undefined steps (quoted, `events[8]` and `stuck.output`)
`- dry_run: Step "I change the greeting to "Hi"" is undefined.` / `- dry_run: Step "I call the greet function with "World"" is undefined.`.
The runner output in `stuck.output` shows the reply's files were found and loaded:
`Given I have a greet function # features/steps/new-greet-func.steps.ts:6`, and `9 steps (7 skipped, 2 undefined)`.
All other new steps (`I have a greet function`, `I run the existing tests`) were defined. OBSERVED.

- Dry-run command: `bun --bun cucumber-js --dry-run --strict --format message:<tmp> <feature>` (`redGateTypescript.ts:157, 201`). Step discovery: fixture `cucumber.json` `"import": ["features/steps/**/*.ts"]`. Both prompt-marked steps were `[new]` (repro prints `- [new] When I change the greeting to "Hi"`, `- [new] When I call the greet function with "World"`).
- Repro `ts-03-dryrun-typecheck.ts`: definitions using `{string}` in a **new** file clear the dry run. So discovery, path and command are not the cause. OBSERVED.
- Definitions that wrap the placeholder in quotes (`'I change the greeting to "{string}"'`) give the recorded attempt-3 event **byte-identically**. Leaving the two steps out entirely would give the same output. Which of these the model did is **not recorded**. INFERRED either way.

**Classification: model output error (pattern text or omission) despite correct instructions.** A possible
contributing factor: the proposal put the literal values into `new_step` text (`I change the greeting to "Hi"`)
rather than a placeholder. The prompt does not say how to turn a quoted literal into `{string}`. INFERRED.

### Attempts 1-2: typecheck errors (quoted, `events[6]`, `events[7]`)
```
features/steps/new-greet-func.steps.ts(28,5): error TS2322: Type 'unknown' is not assignable to type 'string'.
features/steps/new-greet.steps.ts(6,1): error TS2552: Cannot find name 'given'. Did you mean 'Given'?
features/steps/new-greet.steps.ts(15,1): error TS2552: Cannot find name 'when'. Did you mean 'When'?
features/steps/new-greet.steps.ts(23,5): error TS2322: Type 'unknown' is not assignable to type 'string'.
--- attempt 2
features/steps/new-change-greeting.steps.ts(28,5): error TS2322: Type 'unknown' is not assignable to type 'string | Error | undefined'.
features/steps/new-greet-func.steps.ts(37,5): error TS2322: ... 'string | Error | undefined'.
features/steps/new-run-tests.steps.ts(17,5): error TS2322: ... 'string | Error | undefined'.
```
- Typecheck command: `bun run typecheck` (`redGateTypescript.ts:177`), which is `tsc --noEmit` with the fixture `tsconfig.json` `"strict": true`. Under strict, a `catch` variable is `unknown`.
- The repro gets each message by (a) calling lowercase `given(`/`when(` and (b) assigning `catch (error)` to a variable declared `string` or `string | Error | undefined`.
- The server's example declares `let result: unknown;` and assigns the caught error to it (`stepDefinitions.ts:320-338`; the repro checks the prompt). The fixture pattern file imports `{ Given, Then, When }`.
- So the errors come from code that departed from the example. They do not come from the gate setup. OBSERVED that these shapes give these errors; INFERRED that they are the model's exact lines.

**Classification: model output error despite correct instructions.** Possible helps: the prompt could say why
`result` is `unknown`, and the attempt-2 feedback shows only the tsc lines, without that explanation.

## 4. Summary table

| Job / attempt | Failure | Cause | Class |
|---|---|---|---|
| 04 a2 | `Given the greeting is "Greeting"` undefined | behave keyword match vs keyword-blind library/proposal/prompt/redefinition check | server defect |
| 04 a1, a3 | reply rejected: only library redefinitions | same, plus a feature with no new steps that still needs 1+ new definition | server defect |
| 05 a2 | 16 undefined (`Given the greeting`, `And the name` under When/Then, `Then I greet them`) | same | server defect |
| 05 a1, a3 | rejected (redefinition; rewriting greet_steps.py) | same (INFERRED repair attempts) | server defect |
| 06 a2 | `Given I greet them` undefined | same | server defect |
| 06 a3 | pyright: `reportMissingTypeStubs` behave.api.pending_step + 4 more | gate feeds behave's snippet back; strict pyright; removal leaves orphans; model left `context` unannotated | mostly harness, part model |
| 03 a1, a2 | TS2552 lowercase given/when; TS2322 `unknown` from catch | model departed from example | model |
| 03 a3 | 2 new steps undefined | model's pattern text (e.g. `"{string}"`) or omission; discovery is fine | model |

## 5. Candidate fixes

1. **Make the Python step library aware of keywords** (`scenarios.ts` extract/validate/schema; `stepDefinitions.ts` `readStepLibraryFiles`, `stepIsDefined`, `removeLibraryRedefinitions`). Store `(keyword, text)` for behave (`@step` matches any keyword). Then either:
   (a) allow a library phrase only under the keyword(s) it is defined with, in the proposal schema and validation; or
   (b) treat a library phrase used under another keyword as `[new]`, and let `@given(...)` etc. through as a non-redefinition.
   Option (a) is simpler and keeps the library frozen. It may make proposals harder for the model to get valid (05 used `And the name` after When).
   Removes: every dry-run failure of 04, 05 and 06, plus the rejections at 04 a1/a3, 05 a1/a3 and 06 a1/a3. Effort **M**. Confidence **high**: repro (d) shows keyword-correct definitions clear the dry run for all three, and the full gate passes for 06.
2. **Stop passing the framework's "implement with these snippets" text back to the model**, or replace it with the server's own guidance (`jobs.ts:1000`). Cut the runner output at `You can implement step definitions` (behave) or `You can implement missing steps with the snippets below` (cucumber; this one says `return 'pending'`). Removes: the `behave.api.pending_step` import and the unannotated `context` at 06 a3 (2-3 of its 5 errors). Effort **S**. Confidence **medium**: the snippet was shown, but that the model copied it is inferred.
3. **When removing a redefinition, also remove what it leaves orphaned.** Either drop unused module-level helpers and imports, or reject the reply with a precise note instead of stripping it (`stepDefinitions.ts:148-201`). Removes: 06 a3's `reportUnusedImport` / `reportUnusedFunction` (INFERRED source). Effort **M**. Confidence **medium-low**. Fix 1(b) would make this matter less, because keyword-correct definitions would no longer be stripped.
4. **Handle approved features that have no `[new]` step.** Either skip the step-definition call and run the gate on library steps alone, or block such proposals. Removes: 04's structural trap. Effort **S-M**. Confidence **medium**. It is a product choice whether a job with only library steps is allowed (left open; see Unresolved).
5. **Save each step-definition reply** (trimmed) in `model_calls[].detail` or an event (`jobs.ts:952-979`). Removes nothing directly. It makes the next diagnosis OBSERVED instead of INFERRED (03 a3, 06 a3). Effort **S**. Confidence **high** that it helps diagnosis.
6. **Stop quote doubling in rendered steps**: strip surrounding quotes from args, or forbid quote characters in args (`scenarios.ts:192-201`). Removes: wrong expected values like `""Hello, friend!""` and `"\"Hello\""` (later green-phase failures, INFERRED). Effort **S**. Confidence **medium**.
7. **TS prompt hardening for 03-type errors.** Say outright that a `catch` variable is `unknown` under strict, so it must be kept in an `unknown` variable. Say that a quoted value in a step is written as `{string}` (no quotes around it). Removes: possibly 03 a1-a3. Effort **S**. Confidence **low-medium** (model behaviour).

Not recommended: turning off `reportMissingTypeStubs` or strict mode in the kits. That changes a fixture/kit
contract, and fix 2 removes the reason the import appeared.

## Reproduction commands

All read-only toward fixtures and server. Each copies the fixture into a fresh `$TMPDIR/t17-*` directory, runs
there with `UV_OFFLINE=1` and `PYTHONDONTWRITEBYTECODE=1`, and deletes the copy. Each exits 0 when every claim
above reproduces. Full output: `.harness/research/M51-run3/repro/T17/run.log`.

```
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T17/py-behave-keyword.ts        # exit 0
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T17/py-pending-step-typecheck.ts # exit 0
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T17/ts-03-dryrun-typecheck.ts    # exit 0
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts src/jobs/redGatePython.test.ts src/jobs/scenarios.test.ts  # exit 0, 51 pass
```

## Unresolved
- The exact step-definition replies are not recorded, so 03 a3 (quoted placeholder vs omission) and 06 a3 (copied snippet; orphans left by removal) stay INFERRED.
- Fix 1 (a) vs (b), and fix 4 (whether a job may use only library steps), are product choices for the owner.
