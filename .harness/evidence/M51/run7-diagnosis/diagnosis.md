# M51 run 7: diagnosis of the failures (read-only, 2026-10-17)

Owner decision: "Look into why first (Recommended)" (run-7 escalation, 2026-10-17, `.harness/milestones.md`, M51 Escalation). No model was called, no server restarted, no driver run, no code changed outside `.harness/` (milestones.md M51).

Detail files (each verified or accepted separately):

| Part | File | Task / tier | Verifier |
| --- | --- | --- | --- |
| (a) step-definition review cap (01, 02) | `a-step-definitions.md` | M51-T38, Mid | `.harness/evidence/M51-T38-verifier.log` (task accepted per milestones.md M51 Evidence; log has no verdict line or errata) |
| (b) task 1 attempt cap (04, 06) | `b-task-cap.md` | M51-T39, Mid (earlier attempt INTERRUPTED at turn limit, nothing written; fresh Mid attempt) | `.harness/evidence/M51-T39-verifier.log` (PASS; 26/28 quotes exact, misses were the verifier's own escaping) |
| (c) protected-file guard (05) and missing branch-check re-runs | `c-protected-file.md` | M51-T40, Mid | `.harness/evidence/M51-T40-verifier.log` (check-run log, all exit 0; no verdict line; task accepted per milestones.md M51 Evidence) |

## Summary by job

Run-7 grading (`.harness/evidence/M51/run7/results.md`): 1 of 5 possible jobs reached ready_for_sign_off (05; 3 needed). 03 ended stuck as required.

| Job | Stuck at / outcome | Cause (file:line from the detail file) | Category |
| --- | --- | --- | --- |
| 01-ts-farewell | Stuck at step_definition_review, 4 attempts, 0 commits | The approved bare `When I call farewell` needs the name held in module-private `let name` in frozen `features/steps/greet.steps.ts:5`. The writer cannot reach it and its own Given is stripped (`stepDefinitions.ts:85,93`). Hard-coding `"Ken"` passes but review rule (1) rejects it. | PROMPT_CONFIG (medium-high); secondary HARNESS_DEFECT |
| 02-ts-greet-title | Stuck at step_definition_review, 4 attempts, 0 commits | The approved scenario reuses frozen library `When I greet them`, whose code is `greet(name)` (`greet.steps.ts:13`). The only fix, rewriting that file, is refused (`stepDefinitions.ts:85`). Repeat of run 6's 02. | HARNESS_DEFECT (high); secondary PROMPT_CONFIG (inferred: scenario review A passed it) |
| 03-ts-greet-hi-impossible | Stuck at task 1's 5-attempt cap, as M51-AC3 requires (milestones.md M51; branch listed in results.md) | Designed impossible conflict: the existing test expects "Hello, World!" while the request asks for "Hi, World!" (`b-task-cap.md` Q4). No missing-file or step mechanism. | Expected by design; no category in the detail file |
| 04-py-farewell | Stuck at task 1's 5-attempt cap; unit check exit 4 "file not found", 18 of 18 | Task 1 carries unit command `pytest tests/test_farewell.py`, but that test file is task 2's and task 1 may only edit `src/kit/farewell.py`. `validatePlan` (`taskPlan.ts:55-113`) does not check the test file exists. The split was refused (`jobs.ts:1534`). | HARNESS_DEFECT (high); secondary PROMPT_CONFIG; MODEL_LIMIT wasted turns (misread exit 4 as missing pytest; 8 refused package requests) |
| 05-py-greet-shout | Ready for sign-off (the only job); protected-file question | Commit `6b3fd18` added 8 lines to `tests/test_greet.py`, which existed at the base commit. The server protects only test files the job created (`jobs.ts:1957-1960`, `taskFailFirst.ts:18-25`), so the guard passed, as FR67 is written. The branch-check script (`m51-branch-checks.sh:6-7`) and M51-AC4 read the rule more strictly. Offline re-run: all checks exit 0, including with the 8 lines reverted. | HARNESS_DEFECT (high) for the server/script/AC4 mismatch; whether it is a defect depends on how FR67/AC4 is read; secondary PROMPT_CONFIG; owner intent inferred |
| Branch-check script (all ready jobs) | Prints "ready_for_sign_off jobs: 1 (check re-runs not implemented)" (`:108`) | Header (`m51-branch-checks.sh:15`) says ready jobs are re-run; the code does not do it. M51-AC3's independent re-run was not done for 05 by the script. | HARNESS_DEFECT (high; demonstrated by the quoted lines) |
| 06-py-greet-default | Stuck at task 1's 5-attempt cap; scenarios check fails every time | The frozen new step sets `context.name = None` and frozen `I greet them` calls `greet(context.name)`, so the usual `greet(name='friend')` returns "Hello, None!". Trimming drops the scenario and step lines (`trimOutput.ts:19-20`), so the worker saw only "ASSERT FAILED:". Worker overwrote a passing version at `model_calls[34]` (reason inferred). | PROMPT_CONFIG (medium-high); secondary MODEL_LIMIT (inferred), HARNESS_DEFECT (small, trimming) |

## Repeats of earlier runs

- 02 repeats run 6's 02 (same frozen library `When I greet them`, same objection, same refused rewrite). No fix has been built for it.
- 01 is a new variant of the same family (a new step needs state private to a frozen library step). Run 6's 01 failure (`{string}` at the red gate) did not recur in run 7 (a-step-definitions.md, Question 4); M51za and M51zb were built for it.
- 04 partly repeats run 6's 05 (a pytest-command failure at the 5-attempt cap). Run 6's cause, bare `pytest` exit 127, was fixed by M51zc, which worked here (exit 4, not 127). Run 6's diagnosis recorded `::test_greet_loud` (a test the task cannot create, exit 4) as the next blocker; it is partly demonstrated there, not only inferred (run6-diagnosis/diagnosis.md line 47). 04 is the same kind of problem (b-task-cap.md).
- 06 and the 05 protected-file question are new in run 7.
- No previously built fix (M51za, M51zb, M51zc) is reported as failing its own job. M51zc worked in 04 (exit 4, not 127).

## Fix options

Labels keep the part letter: a = `a-step-definitions.md`, b = `b-task-cap.md`, c = `c-protected-file.md`. F-cap and F-allowreuse are discussed in parts a and b but are not options in either table; both detail files judge F-cap not compelling for run 7, so neither is listed.

| # | Fix | Addresses (jobs) | Build (worker tasks) | Mac time to prove | Requirements step? |
| --- | --- | --- | --- | --- | --- |
| a-A2 | Proposal prompt: a new When/Then must carry every value it needs in its own words (unproven) | 01, 02 | small (1) | about 10 min per TS job | no |
| a-A1 + b-06-B (F-libcode) | Show scenario review A the library step code (a-A1); state the library step contract in the worker's first message (b-06-B) | 01, 02 (a-A1); 06 (b-06-B) | small (1) for a-A1; medium (2-3) for b-06-B | a-A1 about 10-15 min per case; b-06-B about 15-20 min live | NEEDS REQUIREMENTS STEP: FR78(A) inputs (a-A1); b-06-B: worker-side display alone is probably not covered by an FR - to be checked at the requirements read |
| a-A3 | Library steps store their values on the Cucumber World, so a value-less new When can read them (flag to owner: changes the fixtures the owner approved) | 01 (02 still needs a new When) | medium (kit work in two kits, plus prompt) | full six-job run, about 1 h | no |
| a-A4 | Let the writer replace a library step the approved scenario needs | 02 | large (3+) | full TS and PY runs | NEEDS REQUIREMENTS STEP: FR67, FR72, M51d |
| b-04-A | Plan check: a task's unit test file must already exist or be one of its files; one planning-prompt sentence | 04 (bears on 06 after the split, per errata) | small (1-2) | none to build; about 10-15 min to see compliance (inferred) | no (confirm against FR68 wording at the requirements read) |
| b-04-B | Runner skips a unit check whose test file does not exist yet | 04 | small | none | NEEDS REQUIREMENTS STEP: FR69, component C16 |
| b-04-C | Add the missing test path to the task's files | 04 | small | none | NEEDS REQUIREMENTS STEP: FR68's 2-file cap, FR67 fail-first |
| b-06-A | Make behave failures readable: keep Scenario/step lines in trimmed output; kit asserts print the value | 06 | small | about 15-20 min live (inferred) | no |
| b-06-C (F-values; also a's mention) | New steps carry quoted values | 06 (b); 01 (a: judged less compelling) | medium-large | live run needed | NEEDS REQUIREMENTS STEP: FR66, FR67/FR72 |
| c-A | Align the evidence rule with the server: flag only frozen files and test files the job added | 05 | small (1) | none (offline) | NEEDS REQUIREMENTS STEP (M51-AC4 interpretation, owner decision) if the strict reading is kept |
| c-B | Server protects every pre-existing test file; planner and worker told not to edit existing tests | 05 | medium (2-3) | new live job run, about 10 min for one 05-like job | NEEDS REQUIREMENTS STEP: FR67, FR69, AC47 wording |
| c-C | Build the missing check re-runs into the branch-check script | all ready jobs (evidence gap) | small-medium (1-2) | none (offline) | no |

## What the no-requirements-change fixes would and would not fix

The no-requirements fixes are a-A2, a-A3, b-04-A, b-06-A and c-C. They plausibly address 01 (a-A2, a-A3), 04 (b-04-A, which bears on 06 after the split per errata; b-04-A to be confirmed against FR68 at the requirements read) and 06 (b-06-A), and c-C closes the missing re-run evidence for 05, but none is proven to get a job to pass. The 02 fix named in part a (a-A1) and the alternative (a-A4) both need a requirements step; a-A2 asks the proposer to write a new When instead of reusing a library When that ignores the value, but nothing guarantees the model will. The 05 protected-file question is not closed by any no-requirements option: c-protected-file.md leaves it as an owner decision between c-A and c-B. A re-run reaching 3 of 5 is not assured: 05 needs that owner decision, 02 stays a dead end until the proposer changes its approach, and the fixes that rely on a model following a new prompt sentence (a-A2, and the sentence in b-04-A) carry that risk, since M51j's single sentence was not enough in run 6 (a-step-definitions.md, A2; see M51zb).

## Unresolved

- (a) The review-A request text for 01/02 is not in the records (only model replies); "review A sees phrases only" is read from `jobs.ts:2300-2303`, not from a request capture. Whether the reviewer would accept a hard-coded value under any prompt wording is untested (needs a model call).
- (b) Why 06's worker overwrote its passing version at `model_calls[34]` is inference; the record gives no reason. The kit location for 06-A's assert message is not confirmed.
- (c) No unresolved list in `c-protected-file.md`. Its inference (not demonstrated): the owner intended "protected" to cover existing test files too.

## Errata

- `b-task-cap.md` (from `M51-T39-verifier.log`): the planner prompt "the command that runs its unit tests" is at `jobs.ts:1333` (report says 1327-1332); the FAILURE regex is at `trimOutput.ts:19-20` (report says 21-22). This summary uses the corrected lines.
- `b-task-cap.md` omits: 06's owner answer (events[22]) chose "Define greet(name='friend') to use 'friend' as default", the form that fails the frozen check. After the split (events[20]) 06's unit commands `uv run pytest tests/test_greet.py::test_greet_no_name -v` and `::test_greet_with_name -v` exit 4 "not found" (checks[14],[18],[20],[22]), the same mechanism as 04. The pre-split 06 plan is `task_splits[0].original`, not `plan.tasks`.
- `a-step-definitions.md`: `M51-T38-verifier.log` has no Discrepancies section; no errata listed.
- `c-protected-file.md`: none reported.
