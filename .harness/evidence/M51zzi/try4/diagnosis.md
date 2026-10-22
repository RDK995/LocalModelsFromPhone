# M51zzi try 4: diagnosis of job 04-py-farewell (read only)

Task M51zzi-T16. Read only: no server API call, no restart, no job action, no code, requirement or test edit, no test suite run.
The one tool run was the job worktree's own `ruff` on a scratch copy of the attempt-3 test file (scratchpad, not the worktree), to see the
lint output the worker was not shown.

Short paths: `R4` = `records/04-py-farewell.json` (job ce362fd4-7ee7-4cdc-b75f-28b4d21fd9d7), `R3` = `../try3/records/04-py-farewell.json`.
`call N` = `R4.model_calls[N]` (0-based). `J` = `server/src/jobs/jobs.ts`, `TP` = `server/src/jobs/taskPlan.ts`,
`TG` = `server/src/jobs/taskGuards.ts`, `TO` = `server/src/jobs/trimOutput.ts`, `WA` = `server/src/jobs/workerActions.ts`,
`TC` = `server/src/jobs/taskChecks.ts`, `DRV` = `server/scripts/m51-live-jobs.ts`, `SPEC` = `.harness/evidence/M51/jobs/04-py-farewell.json`,
`REQ` = `.harness/requirements.md`, `MS` = `.harness/milestones.md`, `WT` = the job worktree
`/Users/ryankenny/.phone-models/worktrees/ce362fd4-7ee7-4cdc-b75f-28b4d21fd9d7`. Times are 2026-10-22 Z.
Repo HEAD at diagnosis time: 4be1921. Server code run: c549f06. `git log c549f06..HEAD -- server/src server/scripts` is empty, and
`git log b59e1cd..c549f06 -- server/src server/scripts` holds only the M51zzm red-gate commits 70747ac and bfd9163 (see try-3 diagnosis).
Job 04 passed the red gate on attempt 1 with no send-back to the checks (`red_gate` 16:25:38.071), so that path was not used.

---

## 1. Timeline

| # | time (Z) | event kind / call | what happened |
|---|---|---|---|
| 1 | 16:19:11.011 / 16:19:12.764 | `questions_asked` / `answered` (call 0) | 1 question (labels "A"/"B"). The driver gave the scripted suggested answer (SPEC `answers`) |
| 2 | 16:19:19.426 | `proposal_rejected` (call 1) | new step contains "/" (plain-words rule) |
| 3 | 16:19:53.044, 16:20:50.230, 16:21:48.034, 16:22:45.792 | `scenario_review` x4 | reviews 1-3 failed (implementation detail in the Given). Review 4 also failed, but the packet's "1 send-back" is not an FR67 send-back: no `checks_sent_back` event |
| 4 | 16:22:18.273 / 16:22:47.877 | `proposed` / `approved` | proposal 1: "farewell function returns expected output" (new), "existing greeting functionality remains unchanged" (keeps working) |
| 5 | 16:24:26.935, 16:25:35.105, 16:25:38.071 | `step_file_checks`, `step_definition_review`, `red_gate`, `checks_frozen` | all passed on attempt 1. The frozen step file imports `kit.farewell` (WT `features/steps/farewell_steps.py:10`) |
| 6 | 16:25:43.229 | `plan_accepted` (call 12) | plan attempt 1 accepted: task 1 has files `src/kit/farewell.py` + `tests/test_farewell.py`, unit `uv run pytest tests/test_farewell.py`. Task 2 is greet (keeps working). The planner's file list has no `tests/test_farewell.py` |
| 7 | attempt 1, calls 13-24 | worker | context (call 13 user message): goal, unit command, files, edit form, the two files "(new file, does not exist yet)". It does not show pyproject or `tests/test_greet.py`. Wrote `from src.kit.farewell import farewell` (call 15). pyright passed it (call 16 prompt). pytest exit 2 `ModuleNotFoundError: No module named 'src'` (check 16:25:53.609). Tried `from ..src...` and got "attempted relative import" (check 16:25:57.861). `cd ... &&` refused by the allow-list (call 21 prompt). `add_package src@latest` refused for its format (call 24 prompt) |
| 8 | 16:26:08.533 | `task_retry` | attempt 2, calls 25-36 |
| 9 | 16:26:12.742 / 16:26:12.770 | `package_requested` / `package_refused` | pypi `src@0.1.0`. Refused 28 ms later by the driver: SPEC `package_decision: "refuse"`, DRV:260-263. The worker was told "The owner refused ... Continue the task without it." (call 27 prompt) |
| 10 | attempt 2, call 34 | worker | read `pyproject.toml` lines 1-30. Line 25 `pythonpath = ["src"]` was shown (call 34 prompt). The next edit still used `from src.kit...` (call 34 reply). Unit exit 2 (checks 16:26:30.693, 16:26:32.440) |
| 11 | 16:26:32.591 | `task_retry_fresh` | attempt 3, calls 37-48, worktree reset to the last commit (J:1895-1897) |
| 12 | attempt 3, calls 41-46 | worker | added a `sys.path` hack: `project_root = Path(...)`, `sys.path.insert(0, str(project_root))`, then `from src.kit.farewell import farewell` (call 41 reply). **pytest exit 0, "1 passed"** (check 16:27:11.763, call 46 prompt) |
| 13 | calls 42-48, 16:27:15.158 | worker / `check_failed` | the edit lint (call 42 prompt), the task lint (`check_failed` 16:27:15.158) and the worker's own `ruff check` (check 16:27:16.650) each showed only **"Found 1 error."**. The real error is E402 (see section 4b). At turn 12 the worker removed the hack and went back to plain `from src.kit...` (call 48 reply). Turns ran out |
| 14 | 16:27:25.368 | `task_split` (call 49) | sub-task 1: files `["src/kit/farewell.py"]` **only**, unit `uv run pytest tests/test_farewell.py`. Sub-task 2: "Create test file tests/test_farewell.py", files `["tests/test_farewell.py"]`. `tests/test_farewell.py` was untracked (attempt 3's leftover, `from src.kit...`; WT `git status`: `?? tests/test_farewell.py`) |
| 15 | attempt 4, calls 50-61 | worker | read the test file (call 53 prompt: line 1 `from src.kit.farewell import farewell`). Tried to edit `src/kit/__init__.py` and was rejected: "not one of this task's files (src/kit/farewell.py)" (call 59 prompt). Finished. `check_failed` unit exit 2 (16:28:00.741) |
| 16 | 16:28:04.973 / 16:28:06.519 | `package_requested` / `package_refused` | pypi `src@0.0.1`, refused by the driver as in row 9 |
| 17 | 16:28:09.775 (call 62) / 16:28:10.613 | `task_question` / `task_question_answered` | Model-written (step `task_question`) question: "How should the test file import the farewell function...?" Options: 0 `from src.kit...`, 1 `from kit.farewell` after adding `__init__.py`, 2 `sys.path.insert`, 3 rename. **The driver answered 0.84 s later with SPEC `task_question_choice: 0`** (DRV:278-291). It picks by index and never reads the options. Option 0 is wrong for this layout (section 2). The server only relays the answer |
| 18 | attempt 5, calls 63-74 | worker | still sub-task 1 (`src/kit/farewell.py` only). Read the test file (call 66 prompt). `ls`/`pwd` refused by the allow-list. `add_package` with an empty version was refused. Finished. `check_failed` unit exit 2 (16:28:27.949) |
| 19 | 16:28:29.264 | `stuck` | "Task 1 ... reached its attempt cap (5 attempts)" (J:1881-1883). `failing_check: unit`, `No module named 'src'` |

Totals: 75 model calls (60 worker, 1 split, 1 task question). Setup took 385 722 ms (`setup_ms`).

## 2. Project facts (job 04, project m51-py)

- `WT/pyproject.toml:25` `pythonpath = ["src"]`, `:24` `testpaths = ["tests"]` (also in the call 34 prompt). `:29` pyright `include = ["src", "tests", "features"]`.
  pyright resolves `src.kit...` from the project root, so the typecheck passed the wrong import every time (call 16, 18, 35 prompts).
- `WT/tests/test_greet.py:1` `from kit.greet import greet`. This existing test shows the convention.
- `WT/features/steps/farewell_steps.py:10` `importlib.import_module("kit.farewell")` (the frozen step file).
- Layout (call 12 prompt): `src/kit/__init__.py`, `src/kit/greet.py`, `tests/test_greet.py`, and no `tests/__init__.py` or `conftest.py`.
- **Correct import: `from kit.farewell import farewell`.** `from src.kit...` only works with a `sys.path` hack that puts the project root on
  the path. ruff accepts that hack only if no other statement sits between `sys.path.insert` and the import (section 4b).
- After the split, `tests/test_farewell.py` was untracked, held the wrong import, and was outside sub-task 1's files (rows 14-15).

## 3. Pass history (job 04, runs on code from run 9 onward; earlier runs used much older code and are left out, as in T12)

| run (record) | result | plan | import the worker ended on | lint failures shown to the worker | ladder |
|---|---|---|---|---|---|
| M51 run 9 (`M51/run9/records/`) | ready | rejected once, then accepted | `src.kit` + `sys.path.insert(...)` placed straight before the import (ruff-exempt) | none | none |
| M51zs | ready | rejected once, then accepted | `kit.farewell` + `sys.path.insert` | 2, "Found 1 error." | 1 retry |
| M51zy | ready | rejected once, then accepted | `src.kit` + `sys.path.insert` straight before the import | 2, "Found 1 error." / "Would fix 1 error." | none |
| M51zzc | ready | rejected once, then accepted | `kit.farewell` (no hack) | none | none |
| M51zzf | **stuck** | rejected once, then accepted | `src.kit` throughout | none | retry, fresh, split (code-only sub-task 1), question, cap |
| M51zzg try 1 | ready | rejected once, then accepted | `kit.farewell` after reading pyproject 3 times | none | none |
| M51zzi try 1 | not run (queue held by 03) | - | - | - | - |
| M51zzi try 2 | ready | rejected once, then accepted | `src.kit` + `sys.path.insert` straight before the import | 1, "Found 1 error." | 1 retry |
| M51zzi try 3 | **stuck** | rejected once, then accepted | `src.kit` + hack, `import sys`/`import os` unsorted (I001) | 2, "Found 1 error." / "Would fix 1 error." | retry, fresh, split (code-only sub-task 1), question, cap |
| M51zzi try 4 | **stuck** | accepted first time | `src.kit` + hack with an assignment before `sys.path.insert` (E402) | 2+, "Found 1 error." | retry, fresh, split (code-only sub-task 1), question, cap |

6 of 9 runs that ran passed. The figures come from a scan of each record's worker edits and `checks`.

**What the passing runs knew that the failing runs did not.** Nothing more. No run's first worker message shows pyproject or
`tests/test_greet.py` (scan: 0 of 9). The failing runs read pyproject too (try 3, try 4, M51zzf), and try 4 saw line 25 (row 10). The
passing runs differ in what the model did, not in what it was told. Each passed within attempts 1-2: it guessed `kit.farewell`, or it
wrote a `sys.path` hack that ruff happens to accept.

**What the three failing runs share, and the passing runs avoided:**
1. Attempts 1-3 all failed. Every passing run passed by attempt 2.
2. All three then reached the FR71 split. All three splits gave the same shape: sub-task 1 = `src/kit/farewell.py` only, with a unit
   command that runs `tests/test_farewell.py`, and sub-task 2 = that test file (M51zzf split 2026-10-21T11:41:01.757Z, try 3 split
   15:29:38.433, try 4 split 16:27:25.368). Every attempt after the split failed: 0 of 6 (attempts 4-5 in each run).
3. In try 3 and try 4 the attempt that got pytest to pass was then blocked by a lint error. The worker saw only "Found 1 error." (R3
   calls 40-43, R4 calls 42, 47, 48).

## 4. Gap check

### 4a. The split leaves a sub-task that cannot pass (deterministic)

- The split prompt (J:1963-1966) gives `UNIT_TEST_FILE_RULE` but not `NEW_TEST_SAME_TASK_RULE`. The first planning prompt gives both
  (J:1788). The split reply goes through `validatePlan` (J:1982) "as a plan is" (J:1943 doc comment).
- `validatePlan` decides that a test file "already exists" or "is not new" by checking the disk (`existsSync`, TP:132 and TP:141). At the
  split, `tests/test_farewell.py` is on disk only because the failed attempt 3 left it there, uncommitted (row 14). So the AC55 check
  ("a task that only adds a new test for code an earlier task changes is sent back", REQ:1147-1151; code TP:136-155) did not fire for
  sub-task 2, "Create test file tests/test_farewell.py". This is the run-8 job-04 shape that M51ze and M51zi were built to refuse
  (MS:1302, MS:1350).
- Sub-task 1 can then never pass. Its unit command runs a test file it may not edit. The worker's edit outside the task's files is refused
  (WA, call 59 prompt). Even if the test passed, the FR69 file guard compares against HEAD with untracked files included (TG:61-62). It
  rejects the untracked `tests/test_farewell.py` as "not one of this task's files" (TG:89-91), and `restoreAfterRejection` deletes it
  (TG doc above `restoreAfterRejection`; J:2440-2446). The next unit run would then fail with "file not found". The guard runs only after the
  checks pass (J:2271-2273), so try 4 never reached it. But the plan check and the guard disagree about whether that file "exists in the
  project".
- The sub-task inherits the ladder (J:1846-1848, J:1911). So after a split at attempt 3, attempts 4 and 5 both go to the dead sub-task,
  and the task question cannot help, because no option can be carried out inside `src/kit/farewell.py`.
- Requirement: FR71 (REQ:683-690) "ask the planner to split the task smaller (once)", read with FR68's plan check (REQ:647-665) and
  AC55's new-test-with-its-code rule (REQ:1148-1150). The server applied AC55 to the split but judged "new" against an uncommitted
  leftover, so a test that is new to the job was treated as existing.

### 4b. Lint failure output is trimmed to nothing useful

- The ruff output for the attempt-3 file (call 42 reply), from the worktree's own ruff 0.16.10 on a scratch copy:
  `E402 Module level import not at top of file` / ` --> tests/test_farewell.py:8:1` / code frame / `help: Move module level imports to top of file` / `Found 1 error.`
- `TO:24-25` `FAILURE` keeps a line only if it contains error/assert/expect/fail..., or starts `path:line:col` with no leading space.
  The rule line (`E402 ...`) and the ` --> path:8:1` line both fail that test, so only "Found 1 error." survives. The trim is applied to the
  after-edit lint (WA:228), the worker's own check commands (WA:163) and the task checks (TC:214). `R4.checks` stores exactly
  "Found 1 error." for every failing ruff run.
- The server already knows about this. The step-file path has a fallback that sends the raw output when the trim loses the file
  (`server/src/jobs/stepFileChecks.ts:43-51`, M51o), but the worker task paths do not have it.
- Requirement: FR69 (REQ:666-673) says "Failure output is trimmed (the failing assertion, plus stack frames in the task's files) before it
  goes back to the model", and FR68 (REQ:660) says "a rejected edit is explained back to the model". Here the trim removed the failure
  itself and kept only the count.
- Effect: in try 4 the hack had made pytest pass (row 12). The only thing left was E402, with 2 turns to spare, and the worker could not see
  it. In try 3 the hidden error was I001, which `ruff --fix` happened to clear, but too late (try-3 diagnosis rows 14-15). In the passing
  try 2 and M51zs the worker recovered from the same "Found 1 error." by guessing.

### 4c. Task context, scripted answers, packages (no breach found)

- **Task context.** The worker gets the goal, unit command, files, edit form and the task's own file contents (J around 2098; call 13 user
  message). FR68 (REQ:647-665) asks for no more. pyproject and `tests/test_greet.py` were reachable with `read`, and try 4 did read
  pyproject (row 10). Showing them up front is a possible improvement, not a breach.
- **Who answered the task question.** The driver did, from SPEC `task_question_choice: 0` (DRV:11, DRV:52, DRV:278-291). The question and
  options were written by the model (call 62, step `task_question`, J:2027). Scripted owner answers are agreed: AC49 "run end to end with
  scripted owner answers" (REQ:1097-1099), and M51b's "every task question gets the spec's choice" (MS:948, commit b6fc1b5). Option 0 was
  the wrong import, but it did not decide the outcome. Sub-task 1 could not edit the test file, so options 0-3 were all impossible to carry
  out (section 4a). The driver is within the agreed requirements.
- **Packages.** FR70 (REQ:674-682): on refuse the model is told and continues. That happened (call 27 prompt). `src` is not a real
  dependency, so refusing was right.
- **Caps and ladder order.** These match FR71 (J:1881-1915), as T12 found.
- **Code changes.** `server/src` and `server/scripts` are unchanged since the passing try 2 except M51zzm (header). The behaviours in 4a
  and 4b come from M51ze/M51zi (TP) and M40a/M51zf (TO), which are older than every run in section 3.

## 5. Class and evidence

CLASS-04: GAP_WITHIN_REQUIREMENTS

- **For GAP_WITHIN_REQUIREMENTS.**
  (1) The FR71 split for this job is deterministically dead. AC55's new-test-with-its-code check (TP:136-155) is judged against a file
  that exists only as the failed attempt's uncommitted leftover (TP:132, TP:141), so the server accepts a code-only sub-task whose unit
  command depends on a test file that it may not edit and that the FR69 guard would delete (TG:89-91). 3 of 3 splits ended stuck, and 0 of
  6 post-split attempts passed. This is the shape AC55 and M51ze were agreed to refuse.
  (2) FR69's trim drops ruff's diagnostic (TO:24-25), so "a rejected edit is explained back" (FR68) becomes "Found 1 error.". In both
  try 3 and try 4 this blocked the one attempt that had pytest passing.
  Neither is a model choice. Both are in server code, are older than every run, and can be reproduced offline.
- **Against MODEL_VARIANCE.** The import mistake is model variance: 7 of 9 runs wrote `src.kit` at least once, and passing runs simply
  recovered sooner. But variance only decides whether attempts 1-3 fail. What happens next is fixed by the server: the split cannot pass,
  so every slow recovery becomes *stuck*. Those two consecutive failures share the split dead end and the hidden lint output, and both are
  server behaviours. That is not "the server behaved exactly as agreed".
- **Against NEEDS_REQUIREMENT_CHANGE.** No agreed rule needs to change. AC55 already says a new test goes with its code, FR69 already says
  the failure goes back to the model, and FR71's ladder is fine once its split is checked properly. The precedents for these kinds of fix
  were handled within FR68/FR69 with no requirements change: M51ze (MS:1302 "Read as within FR68") and M51o's step-file trim fallback.
  If the orchestrator reads AC55 as covering only the first plan and not FR71's split, then 4a needs an FR71 wording change and goes to
  the owner. 4b stays within FR69 either way.

**Probability reasoning.** With no change, P(04 stuck) is P(attempts 1-3 all fail), because after that the split guarantees *stuck*.
Observed: 3 of 9 runs (M51zzf, try 3, try 4), so about 1 in 3. Two failures in a row at 1 in 3 each is about 1 in 9. That alone is not
proof of a gap. The deciding point is that all three failures followed the same server-caused path (4a), and two of them also hit 4b.

**Smallest fixes (named, not made):**
1. In `validatePlan` (TP:132, TP:141), count a test file as existing or not new only if it is tracked at the last commit (as
   `isTracked`, TG:76-78, or `git ls-files` as at J:1755), not just present on disk. Add `NEW_TEST_SAME_TASK_RULE` to the split prompt
   (J:1966), as the planning prompt has it (J:1788). Then the code/test split is refused with AC55's reason. The split is retried, or
   skipped (`task_split_skipped`, J:1914), and the remaining attempts keep both files editable. Offline replay: this try-4 split (call 49
   reply) must be refused.
2. In the worker task paths (TC:214, WA:163, WA:228), use the same fallback as `stepFileChecks.ts:43-51`: send the raw output, capped,
   when the trim keeps no line naming a task file. Or let `TO` keep ruff's `CODE message` line and its ` --> path:l:c` line. Offline test:
   the E402 output in section 4b must keep "E402" and "tests/test_farewell.py:8:1".

## 6. How likely a re-run with no change is to hit this again

Plainly: about 1 time in 3. Job 04 gets stuck whenever the worker takes more than two tries to get the import right, because the third
rung (splitting the task) always leaves an impossible piece. Right now nothing stops that. With fix 1, a slow job 04 keeps its last two
tries on a task it can actually finish. With fix 2, it can see what the linter is complaining about. Under M51zzi-AC3 this class does not
allow a re-run with no change. It needs a planned, checked and reviewed fix milestone first.
