# M51 run 6, job 05-py-greet-shout: package refusal and task-1 attempt cap (read-only diagnosis)

Repo HEAD at diagnosis: 799802d628abc3e000cda8222997ca168bee0167. Record: `.harness/evidence/M51/run6/records/05-py-greet-shout.json` (called `records/05` below). No model call, no server API call, no change outside this file.

## Failure

Job 05-py-greet-shout passed its red gate on attempt 3 (`events[16]` "attempt 3: passed"), the plan was accepted (`events[18]` "2 task(s)"), and then task 1 never passed its checks. It ended `stuck` (`events[50]`): "Task 1 (\"Add loud keyword argument to greet function with default False\") reached its attempt cap (5 attempts). The last failure: Task 1 (\"Add loud keyword argument to greet function with default False\") did not pass its checks within 12 turns."

In short: the model wrote correct code on its first turn, but the server's own "unit" check ran the planner's command `pytest tests/test_greet.py` as a bare `pytest`, which is not installed on the server's PATH (exit 127). The model could not change that command, so it asked for a package (8 times, all refused by the scripted driver), and every attempt ran out of turns.

## Evidence

### Q1. The task-1 attempts, the package request, the refusal and the rule

The plan (one planner call, `records/05 model_calls[12].reply`):

```
"unit_test_command": "pytest tests/test_greet.py"
```

The model's first edit is the whole implementation (`model_calls[13].reply`):

```
{"action":"edit","path":"src/kit/greet.py","content":"def greet(name: str, loud: bool = False) -> str:\n    if loud:\n        return f\"HELLO, {name.upper()}!\"\n    return f\"Hello, {name}!\"
```

The model's own check, a bare `pytest`, fails because pytest is not on PATH (`checks[0]`):

```
"command": "pytest tests/test_greet.py",
  "exit_status": 127,
  "output": "Could not start \"pytest tests/test_greet.py\": Executable not found in $PATH: \"pytest\""
```

Then the first package request (`model_calls[15]`, invalid because of "latest"; `model_calls[16]`, valid) and the refusal:

- `model_calls[15].detail`: `The version must be one exact version such as 1.2.3. Ranges, "latest", URLs, paths, git specs and spaces are not allowed.`
- `events[19]` package_requested: `pypi pytest@7.4.0: Running unit tests requires pytest`
- `events[20]` package_refused: `pypi pytest@7.4.0`
- `package_requests[0].decision`: `{"kind": "refuse", "at": "2026-10-17T09:58:06.725Z"}`

Who refused: not the allow-list, not a kit rule. It is the live-run driver answering as the scripted owner. The job spec says so (`.harness/evidence/M51/jobs/05-py-greet-shout.json`):

```
"package_decision": "refuse",
```

and the driver (`server/scripts/m51-live-jobs.ts:245`):

```
const decision = spec.package_decision === "allow" ? "allow" : "refuse";
```

`live-run.log` line 39: `05-py-greet-shout: package request pytest@7.4.0: refuse`. All six job specs carry `"package_decision": "refuse"` (the run is designed so no job is allowed to add a package). The server side that records the refusal is `server/src/jobs/jobs.ts:736` (`kind === "allow" ? "package_allowed" : "package_refused"`), and the model is told (`jobs.ts` add_package branch): `The owner refused ${answered.registry} package ${spec}. Continue the task without it.` The refusal was therefore correct and by design; the request should never have been needed.

Why `uv run pytest` works but bare `pytest` does not. The worker's free-form check of `uv run pytest tests/test_greet.py` passes (`checks[1]`):

```
"command": "uv run pytest tests/test_greet.py",
  "exit_status": 0,
  "output": "============================= test session starts ==============================\nplatform darwin -- Python 3.14.7, pytest-9.1.1, pluggy-1.6.0
```

but the server's per-task "unit" check always runs the planner's string (`checks[4]`):

```
"check": "unit",
  "command": "pytest tests/test_greet.py",
  "exit_status": 127,
```

Code: the unit check argv is the planner's words, `server/src/jobs/taskChecks.ts:44`:

```
    { check: "unit", argv: words(task.unit_test_command) },
```

and a failed start returns 127, `taskChecks.ts:144`:

```
    return { code: 127, output: `Could not start "${argv.join(" ")}": ${error instanceof Error ? error.message : String(error)}`, timedOut: false };
```

The allow-list accepts the bare name, `server/src/jobs/allowList.ts:50` (in `LANGUAGE_TOOLS.python`) and `allowList.ts:62`:

```
  const runners = (language === "python" ? ["uv run pytest", "pytest"] : ["bun test", "bun run test"]).map(split);
```

and `server/src/jobs/jobs.ts:1284` tells the planner so, inside the planning prompt:

```
      sentence: ` The unit test command must start with one of these allowed commands (a test file or flags may follow): ${allowedUnitTestCommands(commands, language).join(", ")}.`,
```

For this project that sentence reads "uv run pytest, pytest" (the project's own `uv run pytest` first, then the runners; project config `~/.phone-models/projects.json` entry `m51-py`: `"unit": "uv run pytest"`). The planner picked the second one. So the harness lists as valid a command that its own runner cannot start.

The sequence of the five attempts (each is exactly 12 worker calls, the turn cap `server/src/jobs/jobModel.ts:55` `MAX_TASK_TURNS = 12`; call indexes are `model_calls[...]`; I counted them from the record, the counts are mine):

| attempt | calls | add_package turns | `finish` turns | bare `pytest` checks | what ended it |
|---|---|---|---|---|---|
| 1 | 13-24 | 3 | 4 | 1 | `events[21]`, `[22]`, `[25]`, `[26]` unit check exit 127 after each `finish`; "did not pass its checks within 12 turns" |
| 2 (retry with failure output, `events[27]`) | 25-36 | 3 | 2 | 2 | `events[30]`, `[33]` exit 127 |
| 3 (fresh conversation, `events[34]`) | 37-48 | 4 | 3 | 1 | `events[37]`, `[40]`, `[43]` exit 127 |
| split (`events[44]`) | 49 | | | | planner call |
| 4 | 50-61 | 0 | 1 | 1 | `events[45]` `pytest tests/test_greet.py::test_greet_loud`, exit 127 |
| (question, `events[46]`-`[47]`) | 62 | | | | |
| 5 | 63-74 | 2 | 0 | 2 | `events[48]`/`[49]` refusal, then stuck |

The summarised steps in `stuck.steps_tried` show the cap counting: "Task 1 (\"Update greet function to support optional loud keyword argument\"), attempt 1: ..." through "attempt 5: Task 1 (\"Add loud keyword argument to greet function with default False\") did not pass its checks within 12 turns."

### Q2. Is pytest already in the Python kit?

Yes. `kits/python/pyproject.toml`:

```
[dependency-groups]
dev = [
  "pytest==9.1.1",
```

and `kits/python/README.md`: `Fixed starter kit. Tools: uv, pytest, pyright (strict), ruff, behave.` The run itself proves it is installed in the worktree: `checks[1].output` shows `pytest-9.1.1` when run as `uv run pytest tests/test_greet.py`. The project's configured unit command is `uv run pytest`. So no package was needed. The model asked because the only feedback it got was the server's text:

```
Could not start "pytest tests/test_greet.py": Executable not found in $PATH: "pytest"
```

which reads as "pytest is not installed". Nothing told it that the kit's runner is `uv run pytest`; the worker system prompt (`jobs.ts:1642-1655`) says only "only the project's own commands and its language's tools are allowed". Its summaries show it understood in part (`model_calls[21].reply`): `The pytest command only works with 'uv run pytest' in this environment.` and (`model_calls[23].reply`) `The direct 'pytest' command is not available in this environment.` But it could not act on that: the unit check string is the planner's and the worker cannot edit it (and the plan's `unit_test_command` is repeated to it as "Unit tests: pytest tests/test_greet.py" in its first message, `jobs.ts:1658`).

### Q3. After the refusal

The failure after each refusal is the same error every time: `The unit check failed (pytest tests/test_greet.py, exit 127).` (`events[21]`, `[22]`, `[25]`, `[26]`, `[30]`, `[33]`, `[37]`, `[40]`, `[43]`; after the split `events[45]`: `pytest tests/test_greet.py::test_greet_loud, exit 127`). Lint and typecheck passed every time (`checks[2]`, `checks[3]`: exit 0), so the model's code was never the failure. The code was identical or equivalent in every attempt (`model_calls[13]`, `[39]`).

Attempt counting: a package request does not itself consume an attempt. `ladder.attempts += 1` is only in `climbLadder` (`jobs.ts:1392`) and the cap test is `jobs.ts:1414` (`if (n >= cap) {`), run once per `workTask` return. The owner wait is excluded from time (`pausedMs`). But each request costs turns inside an attempt: add_package turns plus the follow-up turns (including 4 rejected "latest" versions: `model_calls[15]`, `[26]`, `[41]`, `[65]`), 2-4 of the 12 turns in four of five attempts (table above), and every `finish` that was checked failed with the same 127. The model had no way to make an attempt succeed, so all five attempts were real tries that could not pass; they were not wasted by the request alone, but the request shortened them. The cap is the rule working as designed, applied to an unwinnable task.

A second, hidden problem (secondary): after the split the new unit commands name tests that do not exist (`unit_test_command` `pytest tests/test_greet.py::test_greet_loud`, `plan.tasks[0]`), and task 1 may only change `src/kit/greet.py` (`model_calls[59].detail`: `Rejected: "tests/test_greet.py" is not one of this task's files (src/kit/greet.py).`), so the test the request asked for could only be written by the later "Add test case" task, which was never reached. Had the 127 been fixed, the `::test_greet_loud` unit check would most likely have failed next (exit 4, "not found") until that test existed. That is inference: it never ran because 127 stopped it earlier.

## Reproduction

Everything below ran with no model call, in a `mktemp -d` scratch copy of `kits/python` (path `/private/var/folders/xt/1dk4f7_93nz9dsz8f771nlyr0000gn/T/tmp.YsOihzIobE`), using the repo's own `checkCommand`, `planChecks` and `run`.

1. `bun $S/repro.ts` (normal shell PATH, which has a global `/Users/ryankenny/.local/bin/pytest`) → exit 0. Output:
   - `allow-list for 'pytest tests/test_greet.py': {"ok":true}`
   - `allow-list for 'python -m pytest tests/test_greet.py':` ok false, "not on the allow-list ... Allowed commands (extra arguments may follow): uv run pytest, uv run pyright, uv run ruff check, uv run behave, uv run mypy, uv run ruff format, pytest, pyright, mypy, behave, ruff check, ruff format."
   - `planChecks` for a task with `unit_test_command: "pytest tests/test_greet.py"` → `["lint: uv run ruff check","typecheck: uv run pyright","unit: pytest tests/test_greet.py"]`
   - Bare pytest in that PATH: `code 0` (it found the global pytest, so this shell does not reproduce the failure).
2. `PATH="/usr/bin:/bin:/opt/homebrew/bin" bun $S/repro.ts` (uv is at `/opt/homebrew/bin/uv`; no `~/.local/bin`) → exit 0 for the script, and the run result:
   `run bare pytest: {"code":127,"output":"Could not start \"pytest tests/test_greet.py\": Executable not found in $PATH: \"pytest\"","timedOut":false}`
   This is byte-for-byte the record's `checks[0].output`, and the allow-list line was `{"ok":true}` in step 1 for the same argv. So: demonstrated that (a) the allow-list passes bare `pytest ...` and (b) with a PATH that lacks a global pytest the runner returns exactly the recorded 127. Not demonstrated: the server's actual launchd PATH (I did not read the service config); the record shows `uv` was found and `pytest` was not, which is consistent with my PATH.
3. `which pytest` → `/Users/ryankenny/.local/bin/pytest` (exit 0): a global pytest exists in my interactive shell, so it also would have hidden the defect in any developer test run.

I did not run `uv run pytest` in the scratch copy (it would sync from the network; unnecessary because `checks[1]` already shows it passing in the real worktree).

## Cause and category

Primary: **HARNESS_DEFECT**, confidence **high** for the 127 mechanism (demonstrated by code, record and a no-model reproduction), **medium-high** for "this alone prevented any pass" (the 127 is the only failing check in the record; the later `::test_greet_loud` and files-scope problems are inferred).

The defect is a mismatch between two parts of the server: the allow-list and the planning prompt (`allowList.ts:50`, `allowList.ts:62`, `jobs.ts:1284`) offer bare `pytest` as a valid unit command, but the check runner (`taskChecks.ts:44`, `taskChecks.ts:144`) starts the command with no venv and no `uv run`, so bare `pytest` cannot start in the Mac server. A gate that accepts a command the runner cannot run, and a plan that the worker cannot repair. The worker is told nothing that would let it route around it (it cannot edit `unit_test_command`).

Secondary: **PROMPT_CONFIG** (medium): the worker is never told that the project's runner is `uv run ...` and that "Executable not found" means "use the project command", and an add_package reply to a missing tool is not discouraged when the kit already lists the tool; the planner sentence lists `pytest` second but nothing marks the project's own command as the one to prefer. **MODEL_LIMIT** (low, minor): the planner chose the bare form, and the worker asked for a package the kit already has, repeated it 8 times, and spent turns on 4 "latest" versions and `python -m pytest`. These are poor but reasonable responses to a misleading error, so I do not make it the primary cause.

Demonstrated: the quotes, the 12-calls-per-attempt count, the allow-list accepting the command, the 127 reproduction. Inferred: that the launchd PATH lacks pytest (consistent with the record, not read directly); that fixing 127 would have exposed the `::test_greet_loud` not-found failure.

## Repeat of an earlier run?

Partly. The same class of failure (a planner `unit_test_command` that the runner cannot run) is not new, but the exact bare-`pytest`-accepted case is not covered by an earlier fix:

- Run 4, `run4/records/06-py-greet-default.json`: `checks` include `"command": "pytest tests/test_greet.py -q"` exit 127 `Could not start "pytest tests/test_greet.py -q": Executable not found in $PATH: "pytest"` (worker_command), and the planner's `python -m pytest tests/test_greet.py -q` refused five times by the allow-list (exit 126). That job also ended at the 5-attempt cap. The run-4 follow-up (commit 04e22e9, "M51l T1: a plan or task-split plan whose unit test command the allow-list refuses is sent back with the reason; plan requests name the allowed unit test commands") fixed the `python -m pytest` case by naming the allowed commands to the planner. That fix is what now lists `pytest` as allowed, and is the immediate trigger of the run-6 case: the planner followed the sentence literally and picked an allowed form that cannot run.
- Run 5 and run 3 python jobs failed for other reasons (red gate, lint, `tests/test_farewell.py` not found); no earlier run recorded a package request or `package_refused` for this reason (grep of `.harness/evidence/M51` for `package_refused` finds only run 6).

So: a new variant of an older family, caused in part by the run-4 fix. Not a repeat of a fix that was built and failed; it is a fix that was incomplete.

## Fix options

| option | change | build cost | Mac time to prove | risk | changes agreed requirement? |
|---|---|---|---|---|---|
| A. Make bare Python tool names runnable: in `planChecks` (and `runFinalChecks`/worker `check` path if needed) rewrite a unit command that starts with `pytest` (and `pyright`, `ruff`, `behave`, `mypy`) to `uv run <same words>` when the project's own commands use `uv run` | `server/src/jobs/taskChecks.ts` (planChecks or the spawn in `runTaskChecks`), tests in `taskChecks.test.ts`; keep the allow-list text | small (1 task) | none for the unit proof (pure-function test: `pytest tests/x.py` with project `uv run pytest` becomes `uv run pytest tests/x.py`); optionally one 05 re-run (~5-10 min) | low: alters the argv actually run for the planner's command; stays inside the allow-list; TypeScript unaffected | No: FR63 says the project's commands are the unit commands, FR70 lists the language's tools; this makes them work as listed. Note in the change that it is a runner fix, not a new allowance |
| B. Stop offering a command that cannot run: drop bare `pytest` from `allowedUnitTestCommands` (`allowList.ts:62`) so the plan prompt only lists the project's own command, and have the plan check refuse the bare form with a message naming `uv run pytest` | `server/src/jobs/allowList.ts`, `allowList.test.ts`, maybe `taskPlan.ts` message | small (1 task) | one 05 re-run to prove the planner picks `uv run pytest` (~5-10 min); the planner is a model, so it may still choose the bare form and get sent back (existing M51l path) | low-medium: the bare names stay in `LANGUAGE_TOOLS` for the worker's free-form `check`, where they fail the same way (127) unless A is also done; any test that expects `pytest` allowed (`allowList.test.ts:58-72`) must change | Possibly: FR70 says the allow-list includes "its language's test ... tools"; removing a bare name narrows the listed behaviour, so flag **NEEDS REQUIREMENTS STEP (FR70)** if the owner reads it that way |
| C. Tell the worker what the failure means: when a check or command exits 127, the feedback text adds "the tool is installed in the project; use the project's command (`<commands.unit>`), do not ask for a package" and when `add_package` names a package already in the kit's manifest, answer that it is already installed instead of pausing the job | `server/src/jobs/jobs.ts` (worker feedback and the add_package branch), `workerActions.ts`, tests | medium (1-2 tasks) | one 05 re-run, plus the model must react (qwen3-coder-next sometimes loops on the same ask) | medium: model-behaviour change, and A or B is still needed because the worker cannot change the planner's command; the manifest check is new logic (reading `pyproject.toml` / `package.json`) | Probably not; skipping the owner pause on a package already in the manifest touches FR70 wording "Adding a dependency pauses the job", but nothing is added, so likely fine. If the owner wants it strict: **NEEDS REQUIREMENTS STEP (FR70)** |

Recommended order: A first (fixes the cause in the runner and is provable with a unit test, no Mac time), then B only if the owner wants the prompt narrowed; C is optional hardening. After A, the secondary issue (a split producing `::test_greet_loud` for a test that task 1 may not create) should be watched on the next live run; it is inference and not yet a defect, so no option is proposed for it.

## Questions not fully settled

- The server's actual PATH was not read (inferred from the record and reproduced with an equivalent PATH).
- Whether, after fix A, job 05 passes all of its later checks (`::test_greet_loud` not found, test-file scope) cannot be known without a model run.
