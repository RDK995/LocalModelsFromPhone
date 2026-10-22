# M51zzi try 3: diagnosis of jobs 04-py-farewell and 06-py-greet-default (read only)

Task M51zzi-T12. Read only: no server API call, no restart, no job action, no code, requirement or test edit, no test run.
Sources: the saved records, earlier run records, server source and requirements. No live snapshot was needed.

Short paths: `R04` = `records/04-py-farewell.json` (job 2dd3c033-6d9f-41d3-9ffc-31a9753e55e8), `R06` = `records/06-py-greet-default.json`
(job eb22dc25...). `call N` = `model_calls[N]` (0-based). `J` = `server/src/jobs/jobs.ts`, `S` = `server/src/jobs/scenarios.ts`,
`REQ` = `.harness/requirements.md`, `MS` = `.harness/milestones.md`. Event times are 2026-10-22 Z.
Repo HEAD at diagnosis time: 77716d9. Code the try-3 server ran: c549f06 (T9). `git log b59e1cd..c549f06 -- server/src` gives only
70747ac and bfd9163 (M51zzm). The jobs.ts hunks are the red-gate settled-label path (J:191-217 `mislabelSigns`, proposal/review after a
send-back). Neither job used that path: 04 passed its red gate on attempt 1 (`red_gate` 15:28:05.308) and had no FR67 send-back, and 06
never got as far as the red gate. M51zzm did not cause either failure. M51zzi try 2 ran b59e1cd, where both jobs passed.

---

## Job 04-py-farewell

### Timeline

| # | time (Z) | event kind / call | what happened |
|---|---|---|---|
| 1 | 15:23:45.416 | `questions_asked` | 3 questions. Scripted answers (`answers`, 15:23:47.143) |
| 2 | 15:23:53.509 | `proposal_rejected` | attempt 1: new step "the name "Alice"" matches library "the name "{name}"" |
| 3 | 15:24:23.520 | `scenario_review` | review 1 failed: "farewell works with another name" labelled keeps working, should be new. This is the one FR78(A) rewrite (the "1 send-back" in the packet; there was no FR67 send-back) |
| 4 | 15:24:54.903 / 15:25:17.710 / 15:25:18.192 | `proposed`, `scenario_review` (passed), `approved` | proposal 1 approved |
| 5 | 15:26:53.442 / 15:28:02.414 / 15:28:05.308 | `step_file_checks`, `step_definition_review`, `red_gate` | all passed on attempt 1; `checks_frozen` 4 files |
| 6 | 15:28:10.878 | `plan_rejected` | plan attempt 1: `uv run pytest tests/test_farewell.py` names a test file that is neither present nor one of the task's files |
| 7 | 15:28:15.064 | `plan_accepted` (call 9) | plan attempt 2: 1 task, files `src/kit/farewell.py` and `tests/test_farewell.py`, unit `uv run pytest tests/test_farewell.py` |
| 8 | attempt 1, calls 10-21 | worker | wrote `from src.kit.farewell import farewell` (call 11). `uv run pytest` exit 2, `ModuleNotFoundError: No module named 'src'` (call 13 result). `cd ... &&` refused by the allow-list (call 15). Asked for package `src` (calls 17-19). 12 turns used up |
| 9 | 15:28:35.731 / 15:28:37.039 | `package_requested` / `package_refused` | pypi `src@0.0.0` ("To resolve import issues for `src.kit.farewell`") |
| 10 | 15:28:40.611 | `task_retry` | attempt 2, calls 22-33. Unit check exit 2, same `No module named 'src'` (call 23 result). `--import-mode=prepend` exit 2 (call 25). Read `pyproject.toml`, which shows `pythonpath = ["src"]` (call 26 result, line 25), so `from kit.farewell` is the right import |
| 11 | 15:28:49.704 / 15:28:51.125 | `package_requested` / `package_refused` | pypi `pytest@9.1.1`, which is already the project's dev dependency (`pyproject.toml` line 10, call 26 result) |
| 12 | 15:28:52.432 / 15:28:53.161 | `package_requested` / `package_refused` | pypi `pytest@8.0.0` ("Fallback package version") |
| 13 | attempt 2, end (call 33) | worker | changed the import to `from kit.farewell` at turn 12. No check ran after it |
| 14 | 15:29:02.709 | `task_retry_fresh` | attempt 3, calls 34-45, fresh from the last commit. Went back to `from src.kit...` (call 36): exit 2. Tried `from ..src` (call 38): exit 2, relative import. Added a `sys.path.insert` hack (calls 40-43), so lint fails, ruff "Found 1 error" (E402-type). Turn 12 was `ruff check --fix` (call 45), with no turn left to re-check |
| 15 | 15:29:38.433 | `task_split` (call 46) | sub-task 1: files `["src/kit/farewell.py"]` only, unit `uv run pytest tests/test_farewell.py -k 'new farewell function returns correct string'` (a scenario name). Sub-task 2: `tests/test_farewell.py` |
| 16 | 15:29:49.625 | `check_failed` | attempt 4: unit exit 4, `ERROR: file or directory not found: farewell` (call 49 result) |
| 17 | attempt 4, calls 51-58 | worker | `uv run pytest tests/test_farewell.py` **exit 0, 2 passed** (call 53 result). `::test_farewell_returns_correct_string` exit 0 (call 56 result). Its own `-k 'test_farewell_returns_correct_string'` exit 4: "got string literal" (call 55 result). Worker summary: "a syntax issue in the command itself" (call 56 reply) |
| 18 | 15:29:55.741 | `check_failed` | unit exit 4 again |
| 19 | 15:30:01.639 / 15:30:03.629 | `task_question` / `task_question_answered` | "...Which of the following should we verify or fix first?" Scripted choice 0: "Ensure tests/test_farewell.py exists with a correct test" (`task_question.decision`) |
| 20 | 15:30:15.010 | `check_failed` | attempt 5: unit exit 4, `file or directory not found: farewell`. Its own `"tests/test_farewell.py"` with double quotes: "file or directory not found: "tests/test_farewell.py"" (call 68 result) |
| 21 | 15:30:31.751 | `stuck` | "Task 1 ... reached its attempt cap (5 attempts)". `failing_check: unit`, output exit 4 `file or directory not found: farewell` |

### The key question: why did the unit check exit 4 on every attempt after the split?

The command could never pass, for two reasons. Either one alone is enough:

1. **The split model wrote an invalid `-k` expression.** `-k 'new farewell function returns correct string'` is an approved scenario
   name, not a pytest name expression. Even if the quotes were honoured, pytest would refuse a run of bare words with no `and`/`or` and
   exit 4. The test functions are `test_farewell_returns_correct_string` and `test_farewell_works_with_another_name` (call 63 result), so the
   words would not select them anyway.
2. **The server splits every command on whitespace and does not honour quotes.** `J`'s runners all use `text.trim().split(/\s+/)`:
   `server/src/jobs/taskChecks.ts:37` (the task unit check), `server/src/jobs/workerActions.ts:203` (worker `check` commands),
   `server/src/jobs/allowList.ts:21` and `server/src/jobs/taskPlan.ts:124` (the plan check). So pytest received `-k`, `'new` and then the
   path argument `farewell`, which gave "file or directory not found: farewell". The record shows this three ways: a single-word
   `-k 'farewell'` gave "got string literal" (call 58 result), `"tests/test_farewell.py"` was taken as a file name with quotes in it
   (call 68 result), and the same file with no `-k` passed (calls 53, 66 results).

The other possible causes do not fit the record:
- **Not the model's code or test.** After the split, the code and test passed under plain `uv run pytest tests/test_farewell.py`
  (exit 0, 2 passed, call 53 result).
- **Not a missing dependency.** pytest 9.1.1 is installed and ran (calls 53, 56 results show "pytest-9.1.1").
- **Not the test file path.** The file existed (call 51 result).
- **Not the worktree state or lost files.** The attempt-3 test file was still in the worktree after the split.

Attempts 1-3 (before the split) failed for a different, model-side reason. The worker wrote `from src.kit.farewell` although the
project's `pythonpath = ["src"]` needs `from kit.farewell`. It then reached a lint failure from its `sys.path` hack, and ran out of
12-turn budgets (FR62(c), REQ:1963) one turn short each time (calls 33 and 45).

**Was the package refusal correct?** Yes. FR70 (REQ:674-682) says that on "refuse" the model is told and either continues without the
package or the task goes to FR71. The driver refuses every package unless the job spec says allow (`server/scripts/m51-live-jobs.ts:48`,
260-263), and each refusal was passed back to the model as "The owner refused ... Continue the task without it." (calls 19, 28, 29
results). The requests were the model's mistake anyway: `src` is not a package, and `pytest==9.1.1` was already a dev dependency.

### Comparison with passing runs

| run | result | plan unit command | ladder used | import the worker settled on |
|---|---|---|---|---|
| M51zzi try 2 (`../try2/records/04-py-farewell.json`) | ready | `pytest tests/test_farewell.py` | `task_retry` once, no split | `from src.kit...` + `sys.path` hack, then `ruff check --fix`. Attempt 2 re-checked and passed (call 25 result exit 0, call 27 finish) |
| M51zzg try 1 (`M51zzg/try1/records/04-py-farewell.json`) | ready | `uv run pytest tests/test_farewell.py` | no retry, no split | `kit.farewell` and `src.kit.farewell` both tried |
| M51zzc (`M51zzc/records/04-py-farewell.json`) | ready | `uv run pytest tests/test_farewell.py` | no retry, no split | `kit.farewell` and `src.kit.farewell` both tried |
| M51zzf (`M51zzf/records/04-py-farewell.json`) | stuck, cap | split to `uv run pytest tests/test_farewell.py::test_farewell`, files `src/kit/farewell.py` only | retry, fresh, split, question | test file (sub-task 2's file) kept `from src.kit...`: collection error exit 4, which sub-task 1 cannot edit |

Every run of 04 made the same wrong `src.kit` import. The passing runs recovered within attempts 1-2. Try 2 is almost the same as try 3:
the same `sys.path` hack and `ruff --fix`. It passed because its fix landed with a turn to spare, while try 3's landed on the last turn
of attempt 3. Neither failing run (M51zzf, try 3) recovered by attempt 3, so both reached the FR71 split. In both, the split made a
narrower unit command that the code-only sub-task could not pass.

### Code and requirement check

- **Attempt cap:** FR71 (REQ:683-690) sets the default cap at 5. Code: `J:1881-1883` (`n >= cap`, stuck). The ladder order (retry,
  fresh retry from the last commit, split once, owner question) is at `J:1891-1915`. This matches the steps in `stuck.steps_tried`.
- **Fresh retry resets to the last commit:** `J:1896` `resetJobWorktree`, as FR71 says.
- **Split:** FR71 allows one split. `J:1946` onward runs the split through `validatePlan` with the allow-list check (`J:1982`),
  as FR68 (REQ:647-665) says. FR68's plan check refuses uncovered scenarios, files outside the project, more than 2 files, and (M51ze,
  `taskPlan.ts:129-136`) a unit test file that neither exists nor belongs to the task. The test file existed, so the split passed the check
  as agreed. No agreed rule asks the check to confirm that a unit command can select or pass any test. `unitTestFilesInCommand` skips
  the word after `-k` (`taskPlan.ts:64-72`).
- **How the unit-check command is formed:** FR68 says the task names "its unit test command", and FR69 (REQ:666-673) runs "the task's
  unit tests". No requirement says how a command string becomes arguments, or that quotes are honoured. The whitespace split
  (`taskChecks.ts:37`, `workerActions.ts:203`) is consistent with FR70's allow-list, which matches word prefixes (`allowList.ts:21`, 60-75).
- **Package rule:** FR70 (REQ:674-682), as described above. The server did what was agreed.

### Class and evidence

CLASS-04: MODEL_VARIANCE

- **For MODEL_VARIANCE.** The server did each step as FR68-FR71 agree (above). The failure came from model choices that the passing runs
  did not make in a way that mattered: the worker's `src.kit` import and lint loop lasted past attempt 3, and the split model wrote a
  scenario name as the `-k` expression. Try 2 made the same import mistake and recovered one attempt earlier.
- **Against GAP_WITHIN_REQUIREMENTS.** I found no requirement that the server broke. The quote-unaware whitespace split is a real flaw, and
  it hid the worker's own quoted test commands (calls 55, 58, 65, 68). But it did not cause the failure: the split's `-k` expression was
  invalid even with quotes honoured, and the worker cannot change a task's unit command. No agreed text says commands are shell-parsed.
- **Against NEEDS_REQUIREMENT_CHANGE.** The agreed split rung was a dead end in both runs that reached it (M51zzf and try 3: 2 of 2). In
  both, the code-only sub-task got a narrower unit command that depended on a test file or expression it could not fix. That makes the
  split worthless for this job, but it does not make the stuck ending likely. The ending only happens when attempts 1-3 all fail, which
  happened in 2 of 8 runs. I recorded this as a follow-up for the owner, not as the class.
- **Named follow-ups (not fixes made here):**
  1. Commands are split on whitespace, so quotes stay literal (`taskChecks.ts:37`, `workerActions.ts:203`, `allowList.ts:21`, `taskPlan.ts:124`).
  2. A split's unit command is accepted without any check that it can pass.
  3. A split sub-task can lose the right to edit the test file that its unit command depends on.

---

## Job 06-py-greet-default

### Timeline

| # | time (Z) | event kind / call | what happened |
|---|---|---|---|
| 1 | 15:42:58.821 / 15:42:59.574 | `questions_asked` / `answered` (call 0) | 1 question. Scripted the suggested "Return 'Hello, friend!'" |
| 2 | 15:43:06.024 | `proposal_rejected` (call 1) | round 1 attempt 1: in scenario "new", the new step `the greeting is "Hello, friend!"` matches library `the greeting is "{expected}"` |
| 3 | 15:43:11.710 | `proposal_rejected` (call 2) | round 1 attempt 2: "new" is fixed (`greet returns "Hello, friend!"`). In "keeps working with name", the new step `the name "Ken"` matches library `the name "{name}"` |
| 4 | 15:43:18.742 | call 3 (ok) | round 1 attempt 3 passes the check: every step is new, including keeps_working (`the name Ken is provided`, `I call greet with Ken`, `greet returns "Hello, Ken!"`) |
| 5 | 15:43:45.285 | `scenario_review` (call 4) | review 1 failed: (a) "Given greet is defined in src kit greet module" is implementation detail (valid). (b) "keeps working ... all its steps are marked '(new)' ... must use existing library steps" (this goes against FR78(A)'s "a new step is never a reason to fail on its own", REQ:736-737) |
| 6 | 15:44:16.329 | `proposal_rejected` (call 5) | round 2 attempt 1: `the greeting is "Hello, friend!"` again (in "new_no_args") |
| 7 | 15:44:23.178 | `proposal_rejected` (call 6) | round 2 attempt 2: keeps_working `the name "Ken"` matches `the name "{name}"` |
| 8 | 15:44:29.625 | `proposal_rejected` (call 7) | round 2 attempt 3: keeps_working `the greeting is "Hello, Ken!"` matches `the greeting is "{expected}"` |
| 9 | 15:44:29.625 | `stuck` | "The model gave no usable scenario proposal in 3 attempts." (`stuck.failing_check: scenario_proposal`) |

Counts: 5 `proposal_rejected`, over 6 proposer attempts in 2 rounds (round 1: 2 rejected, then 1 accepted; round 2: 3 rejected) and 1
review.

### The key question: was the proposer wrong to mark these steps new, or did the matcher reject what it should allow?

| attempt (event time) | step marked new | library step it matched | genuine? |
|---|---|---|---|
| r1a1 (15:43:06.024) | `the greeting is "Hello, friend!"` (Then) | `the greeting is "{expected}"` | yes: same words, only the quoted value differs |
| r1a2 (15:43:11.710) | `the name "Ken"` (Given) | `the name "{name}"` | yes: word for word |
| r2a1 (15:44:16.329) | `the greeting is "Hello, friend!"` | `the greeting is "{expected}"` | yes |
| r2a2 (15:44:23.178) | `the name "Ken"` | `the name "{name}"` | yes |
| r2a3 (15:44:29.625) | `the greeting is "Hello, Ken!"` | `the greeting is "{expected}"` | yes |

Every match was genuine. The proposer wrote the library's own wording as `new_step` text. It should either have used the library phrase
as a `{"phrase", "args"}` object (the schema offers exactly these three phrases as an enum, call 1 `request.format`) or reworded the step.
The matcher (`S:307-313`, `S:357-369`) did exactly what M51zj/AC55 (REQ:1147-1151) say.

- **Was the proposer told which library steps exist, and to reuse them?** Yes. The call-1 system message says "Use the existing step
  phrases for steps that already exist." The user message lists "Existing library step phrases (use a phrase exactly...)" with all three.
  The schema `anyOf` offers `phrase`+`args` beside `new_step` (call 1 request; built at `J:2958`).
- **Did the retries say what was wrong?** Yes. Each retry's last user message names the scenario, the step and the matched library step
  (calls 2, 5, 6, 7 requests). The check reason comes last, after "This check takes precedence over any earlier reviewer advice" (calls 6,
  7; `J:2554-2560`).
- **Why only rewording was offered:** the scenario's When was new, so `S:364-367` offers only rewording, with the fixed example
  `greet returns "Hello, friend!"`. That is AC57(b) word for word (REQ:1168-1178). For a Given like `the name "Ken"` the example does not
  fit well, but it is the agreed text.
- **Two contributing model choices.**
  1. The reviewer's invalid objection (b) pushed the proposer back toward library wording in keeps_working. It wrote that wording as
     `new_step` text rather than `phrase` objects, three times.
  2. `reviewObjectionConflicts` (`J:57-65`) drops only objections that quote the rejected step or the library step's fixed words.
     Objection (b) quotes neither, so it was re-sent beside the check's reason (calls 6, 7). The agreed AC57(b) only requires conflicting
     objections to be dropped, and this one is compatible with the check if the proposer uses `phrase` objects. So this is not a breach.
- **Was the cap the agreed one?** Yes. `MAX_PROPOSAL_ATTEMPTS = 3` (`J:43`) applies per round (`J:2519`). A failed review starts a
  new round, up to `MAX_REVIEW_REWRITES = 3` (`J:68`, `J:2517`). Stuck fires on attempt 3 of a round (`J:2644-2649`). The agreed basis:
  "FR66's 3 proposal attempts are unchanged" (AC57, REQ:1178) and FR78(A)'s up to 3 rewrites (REQ:737-738). 5 rejections over 2 rounds
  is consistent with this.

### Comparison with passing runs

| run | rejections before approval | final keeps_working wording |
|---|---|---|
| M51zzi try 2 (`../try2/records/06-py-greet-default.json`) | 2 `proposal_rejected` (07:41:10, 07:41:15), reviews, approved 07:44:50 | all reworded new steps (`the name "Ken" is used for greet`, `the result of greet is "Hello, Ken!"`) |
| M51zzh try 1 (`M51zzh/try1/records/06-py-greet-default.json`) | 1 `proposal_rejected` (12:33:45), approved 12:37:13 | all reworded new steps (`greet with name "Ken" returns "Hello, Ken!"`) |
| M51zzc (`M51zzc/records/06-py-greet-default.json`) | 0, approved 22:05:39 | library `phrase` objects (`the name "{name}"`, `I greet them`, `the greeting is "{expected}"`) |
| M51zzf (`M51zzf/records/06-py-greet-default.json`) | stuck: library-match twice, plain-words `/` once | - |

The passing runs met the same library-match check with the same feedback. Each found a working wording within one round: either they
reworded every step, or (M51zzc) they used `phrase` objects. Try 3's proposer stayed stuck between the two in round 2, on the same code
path.

### Code and requirement check

- **New step may not match a library step:** `S:357-369` (M51zj), agreed by AC55 (REQ:1147-1151). The reason wording, including reword-only
  after a new When, is agreed by AC57(b) (REQ:1168-1178).
- **Library offered to the proposer:** FR66 (REQ:593-605), "Step phrases already in the project's step library are offered to the model as
  allowed values". Done (call 1 request, `J:2958`).
- **Retry review advice dropped when it conflicts, check reason last:** AC57(b). Done (`J:2554-2560`).
- **Caps:** see above (`J:43`, `J:68`, `J:2517-2519`, `J:2644-2649`). These match AC57's "3 proposal attempts" and FR78(A)'s 3 rewrites.
- **Reviewer:** FR78(A) (REQ:726-737) says a new step is never a reason to fail on its own. The reviewer model broke that instruction.
  Code cannot enforce a model's verdict wording, and the review also had a valid reason (a), so the failed verdict stands.
- `server/src` did not change in this path between try 2 (b59e1cd, passed) and try 3 (c549f06): M51zzm's hunks are elsewhere (above).

### Class and evidence

CLASS-06: MODEL_VARIANCE

- **For MODEL_VARIANCE.** Every rejection was a genuine match. The proposer was offered the library phrases and told which step to change
  each time. The same code passed job 06 in try 2, and earlier in M51zzh and M51zzc. The failure came from the proposer writing library
  wording as `new_step` text five times, and the reviewer adding an off-rule objection.
- **Against GAP_WITHIN_REQUIREMENTS.** I found no server behaviour that differs from FR66, FR78(A), AC55 or AC57. The one choice that
  arguably helped cause the failure (re-sending objection (b)) is allowed by AC57(b)'s conflict rule as agreed.
- **Against NEEDS_REQUIREMENT_CHANGE.** The agreed rules pass this job most of the time (7 of 9 runs since the M51zq fixes, below). Unlike
  try 2's job 02, the rules do not contradict each other: a way out (reword, or use `phrase` objects) existed on every attempt. Those
  rules are the agreed AC57(b) reword-only advice, which does not mention using `phrase` objects for the whole scenario, and the
  reviewer's off-rule objection. Neither makes the outcome likely.
- **Named follow-ups (not fixes):**
  1. The fixed reword example `greet returns "Hello, friend!"` is shown for Given-step matches too (`S:305`, `S:366`).
  2. `reviewObjectionConflicts` keeps generic "use library steps" objections (`J:57-65`).
  3. Each rejection names only the first violating step, so the proposer fixes one and the next surfaces (attempts r1a1 to r1a2, r2a1 to
     r2a3).

---

## Overall

CLASS: MODEL_VARIANCE

Both jobs are MODEL_VARIANCE (the strictest of the two classes is MODEL_VARIANCE). Under M51zzi-AC3 (MS:1880), a re-run with no change
is allowed, with this diagnosis recorded.

### How likely a re-run is to hit these again (from pass history)

From each job's `results.json`, counting runs on code from M51zs onward (after the proposal-retry and plan-check fixes). For 04 I also
count run 9 (`M51/run9`). Earlier runs (run 3 to run 8, M51i) used much older code and are left out. Try 1 never ran 04 or 06 to the end.

- **Job 04:** ready in run 9, M51zs, M51zy, M51zzc, M51zzg, M51zzi try 2. Stuck in M51zzf and M51zzi try 3. That is 6 of 8 passing, so it
  fails about 1 time in 4. Both failures came from the same chain: the import mistake lasted past attempt 3, and then the split hit a dead
  end.
- **Job 06:** ready in M51zr try 1, M51zr try 2, M51zs, M51zy, M51zzc, M51zzh, M51zzi try 2. Stuck in M51zzf and M51zzi try 3. That is 7
  of 9 passing, so it fails about 1 time in 4 or 5. Both failures were at the proposal stage, on the library-match check.
- **Plainly:** on a re-run with no change, each of these two jobs will probably pass (about 3 times in 4). The chance that both pass in the
  same run is only a little better than even (about 0.75 x 0.78, roughly 6 in 10). That leaves out the other four jobs, which must also
  pass for 6/6. A run of all six could well fail again on one of them for reasons like these. Whether to re-run as is, or first fix the
  follow-ups named above (the split dead end and quote handling for 04, the proposal advice for 06), is a choice for the orchestrator or
  the owner. This diagnosis does not make it.
