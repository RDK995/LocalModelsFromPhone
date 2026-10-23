# M51zzi try 7 - diagnosis of jobs 02-ts-greet-title and 05-py-greet-shout (T28)

Read-only diagnosis. Server code under test: 3f4535a (M51zzp). Sources: `records/02-ts-greet-title.json`,
`records/05-py-greet-shout.json` (cited as `02 <kind> <at>` / `05 <kind> <at>`, model calls as `mc[i]`,
check runs as `checks[i]`), earlier run records under `.harness/evidence/M51*/`, `server/src/jobs/*`,
`.harness/requirements.md` (cited `req:<line>`). No server API was called; nothing was restarted.

## Headline

Both jobs reached the work stage with **frozen step definitions that no correct code could pass**,
and both workers wrote correct code on their first edit (02 mc[8] 05:38:59 `greet(name, title?)`;
05 mc[28] 06:18:44 `greet(name="World", *, loud=False)`). Every one of the 5 task-1 attempts in
each job then failed on the frozen scenario check, the workers were denied the edits to the step
file that would have fixed it (05 mc[37] 06:19:11 and mc[61] 06:20:26, edits to
`features/steps/greet_new_steps.py` invalid), and the jobs went stuck at the attempt cap. The
requirements give a frozen check no way back once work has started, except the one narrow
TypeScript extra-parameter refusal added after M51zzc (req:631-636). Same class of failure as
M51zzc job 01, which the owner handled as a requirement change (FR67 amended, AC67-AC69).

## Job 02-ts-greet-title (2d30bae4) - timeline

| at (record event) | what happened |
|---|---|
| 05:35:37 questions_asked / 05:35:38 answered | 1 question, scripted answer |
| 05:35:44 proposal_rejected | mc[1] marked all 6 steps `new_step` while each matched a library step; rejection text (M51zzp, scenarios.ts:384, example scenarios.ts:305): "...matches the library step "the name {string}" ... A step marked new must be worded as your own new step, not a library step: word your new step differently so no library step matches it, for example greet returns "Hello, friend!"." |
| 05:35:50 proposed / 05:36:10 scenario_review passed / 05:36:10 approved | Scenarios: `new` (Given the name is "Ada"; And the title is "Dr"; When I call greet with "Ada" and "Dr"; Then greet returns "Hello, Dr Ada!") and `keeps working without title` @keeps_working (Given the name is "Ada"; When I call greet with "Ada"; Then greet returns "Hello, Ada!") - `approved_scenarios.feature` |
| 05:37:30 step_file_checks passed / 05:38:45 step_definition_review passed | Step file mc[4] (05:37:27): module-level `let name = ""; let title = ""; let result` never reset; `When("I call greet with {string}")` does `if (title) result = mod.greet(nameArg, title) else mod.greet(nameArg)`. The FR78(B) reviewer passed it. |
| 05:38:48 red_gate passed / checks_frozen (4 files) | At the red gate old `greet(name)` ignores the leaked "Dr", so `keeps working` returned "Hello, Ada!" and passed; `new` failed on its Then. Both FR67 conditions met (req:610-613). |
| 05:38:51 plan_rejected / 05:38:55 plan_accepted | attempt 1 named "keeps working" (not exact); attempt 2: 1 task, files src/greet.ts + src/greet.test.ts, unit `bun test src/greet.test.ts`, scenarios both (`task_splits[0].original`) |
| 05:39:08 check_failed (attempt 1) | Correct code (mc[8]); unit 3 pass; scenarios: `keeps working without title` fails. Cucumber runs `new` first, which sets module `title = "Dr"`; `keeps working` then calls `greet("Ada","Dr")` -> "Hello, Dr Ada!" != "Hello, Ada!". |
| 05:39:25 task_retry; 05:39:50 task_retry_fresh; 05:40:01 check_failed (attempts 2, 3) | Worker re-wrote the same correct greet (mc[16], mc[27], mc[32], mc[36], mc[43]); read the step file 8 times (mc[12]-mc[15], mc[23]-mc[25], mc[39]-mc[42]) |
| 05:40:24 task_split | Into "Update greet ..." (files src/greet.ts only, unit `bun test src/greet.test.ts`, scenarios both) and "Add test ..." (src/greet.test.ts) |
| 05:40:46 task_question / answered | Question about test style - irrelevant to the cause |
| 05:40:54, 05:41:02 check_failed (attempts 4, 5) | Same failure; mc[65] (05:41:01) finish summary: "the scenario 'keeps working without title' failed, which suggests there might be a mis[match]" |
| 05:41:09 stuck | "Task 1 ... reached its attempt cap (5 attempts)"; failing check scenarios |

What the model was shown after each scenario failure (checks[4] 05:39:08.290, identical at
checks[16], [26], [30] and in `stuck.output`):

```
Failed scenarios:
  1) keeps working without title # features/job-2d30bae4-....feature:10
       Then greet returns "Hello, Ada!" # features/steps/job-2d30bae4-....steps.ts:46
           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
           + actual - expected
               + expected - actual
2 scenarios (1 passed, 1 failed)
```

The actual and expected value lines of node's assertion diff (`+ 'Hello, Dr Ada!'` / `- 'Hello, Ada!'`)
are missing: `trimFailureOutput` keeps a non-step line only if it matches `FAILURE`
(server/src/jobs/trimOutput.ts:28, applied :80-91), and a bare `+ 'Hello, Dr Ada!'` line contains
none of error/assert/expect/received/fail. So the model never saw what greet actually returned.

## Job 05-py-greet-shout (5fccc618) - timeline

| at (record event) | what happened |
|---|---|
| 05:56:55 questions_asked / 05:56:56 answered | Question model invented "What should greet() do with no arguments?"; the driver took the suggested option "It should return 'Hello, World!' by default" (`questions[0]`, `answers[0]`). No passing 05 run has a no-argument scenario (comparison below). |
| 05:57:05, 05:58:23, 06:00:51 proposal_rejected (3) | All M51zzp library-match text (scenarios.ts:384), e.g. "the new step "the name "Ken"" matches the library step "the name "{name}"" ... word your new step differently so no library step matches it, for example greet returns "Hello, friend!"." |
| 05:57:49, 05:59:05, 06:00:18, 06:01:34 scenario_review failed (4) | Implementation-detail steps ("I have defined greet to accept a loud keyword argument"); 3rd rewrite still failed, so the owner (driver) saw it and approved (FR78(A), req:736-739) - 06:01:36 approved |
| 06:04:35 red_gate failed (attempt 1) | given_when_error on "I have defined greet to accept a loud keyword argument" |
| 06:06:12 red_gate failed (attempt 2) | keeps_working_failed: `keeps_working_default` (greet() -> "Hello, World!") got `TypeError("greet() missing 1 required positional argument: 'name'")`. The **scenario label** was at fault, not code or step defs: no-argument greet is not existing behaviour. |
| 06:06:12 checks_sent_back | "Scenario "keeps_working_default" failed although marked keeps working, on 2 red-gate runs in a row" - FR67 mislabel send-back as agreed (req:621-630) |
| 06:07:18 - 06:15:25 scenario_review failed x4; 06:13:22 proposed; 06:15:27 approved | Proposal 2 approved over the last objection: `new_loud_greeting`, `new_default_greeting`, `new_named_greeting` (all labelled new; `new_named_greeting` = greet("Ken") -> "Hello, Ken!", which the old code already does) |
| 06:17:14 step_file_checks passed / 06:18:32 step_definition_review passed / 06:18:34 red_gate passed / checks_frozen | Step file mc[25] (06:17:11) `features/steps/greet_new_steps.py`: only the Given of `new_loud_greeting` sets `context.greet_func`; the Givens "no name is passed to greet" and "a name {name} is provided to greet" never do, but their Whens read `context.greet_func` **inside** `try/except Exception` and keep the error as the result. So `new_default_greeting` and `new_named_greeting` fail on the Then with `got AttributeError("'Context' object has no attribute 'greet_func'")` whatever greet.py says. The red gate counted that as "fails on a Then step's assertion" (an `ASSERT FAILED` message) and passed. It also masked that `new_named_greeting` already passes (a mislabel FR67 would otherwise have sent back). |
| 06:18:40 plan_accepted (3 tasks) | Task 1: src/kit/greet.py, unit `uv run pytest tests/test_greet.py -v`, scenarios all three |
| 06:18:50, 06:19:15 check_failed; 06:19:17 task_retry; 06:19:39 task_retry_fresh; 06:19:46, 06:20:31 check_failed | Correct code (mc[28], mc[51], mc[52]); worker diagnosed it exactly (mc[38] 06:19:14 finish: "step definitions ... require the 'greet' function to be loaded and stored in context.greet_func during set[up]") and twice tried to edit the frozen step file (mc[37], mc[61], both refused) |
| 06:20:38 task_split | Sub-task 1 scenarios new_loud_greeting + new_named_greeting; sub-task 2 new_default_greeting, unit `tests/test_greet.py::test_default_greeting` (never reached) |
| 06:20:59 task_question / 06:21:00 answered | "Which approach should be used to fix the failing task?" - no option could fix it |
| 06:21:27 check_failed (attempt 5) / 06:21:27 stuck | attempt cap; `stuck.output` shows the AttributeError line |

What the model was shown (checks for scenarios at 06:18:49.955, 06:19:15.401, 06:19:46.780,
06:20:31.237, 06:21:27.687): the scenario line, the failing Then line and
`ASSERT FAILED: expected 'Hello, Ken!', got AttributeError("'Context' object has no attribute 'greet_func'")`.
That feedback was accurate and enough. The worker understood it and was correctly refused the frozen
edit (FR67 req:615-617, FR69 req:669-670). Nothing it was allowed to change could pass.

## Feedback sources (file:line)

- Proposal rejection text: server/src/jobs/scenarios.ts:384 (reword-only branch, M51zzp), :305 example, :385 the other branch.
- Step-definition guidance: server/src/jobs/stepDefinitions.ts:450-456 (new scenarios must fail on a Then assertion; errors in Given/When are rejected); :458-494 the Python and TypeScript examples. The TypeScript example keeps state in a module-level `let result` with no per-scenario reset (:482); the Python example wraps the lookup **and** the call in `try/except Exception` and keeps any error for the Then (:466-471); instructions :500-519 ("call it inside try/except ... keep the result (or the error)").
- Red-gate classification: TypeScript Then-failure counts as assertion if AssertionError (server/src/jobs/redGateTypescript.ts:152-153); Python via the behave formatter (server/src/jobs/redGatePython.ts:103-135); `then_not_assertion` kind (server/src/jobs/redGate.ts:20).
- Task failure trimming: server/src/jobs/trimOutput.ts:5-13 (rules), :28 (`FAILURE` regex), :80-91.

## T12 follow-ups and T20 hardening ideas - involved?

- Quoted `--name` expressions split on whitespace: **present, not causal.** 02 worker's own runs of `bun run scenarios --name ^new$ --name ^keeps working without title$` came back "0 scenarios" (checks[5] 05:39:22, checks[9] 05:39:28, checks[20] 05:40:29), but the worker also ran plain `bun run scenarios` straight after and saw the real failure (checks[6], [10], [21]). The server's own checks ran the names correctly (checks[4]: "2 scenarios (1 passed, 1 failed)").
- Split sub-task losing edit rights to the test file: **present in 02, not causal.** Sub-task 1 had only src/greet.ts (`task_splits[0].into[0]`), and mc[59] (05:40:52) edit of src/greet.test.ts was refused. The failing check was the frozen scenario, not the unit test.
- Split sub-task unit command not checked as passable: 05 sub-task 2 names `tests/test_greet.py::test_default_greeting` (`task_splits[0].into[1]`), which may not exist. **Never reached, not causal.**
- None of T20's hardening ideas would have changed either outcome: the failing file was frozen and correct by the server's rules.

## Comparison with passing runs

Job 02 (passing: M51zzc, M51zzf, try 1, 3, 4, 6). Every passing run also had all-new steps with the
same shape: a name Given, a title Given or combined Given, a two-argument When, a one-argument When
(`approved_scenarios.plain_text`). Try 3, 4 and 6 step files also kept `let name/title` at module
level with no reset (`model_calls[step_definitions].reply`, lines 4-6 of each file). They escaped
only because their one-argument When called `mod.greet(name)` unconditionally (try 4 line 31,
try 6 line 30). Try 7 diverged at a single line: the one-argument When reads the leaked `title`
(`if (title) ...`, mc[4]). The hazard is latent in every 02 run that follows the server's
module-state example. Whether a run trips it is luck in how the When is written.

Job 05 (passing: M51zzc, M51zzf, tries 2-6). None had a check_failed event at all (0 task failures
each). None had a no-argument "Hello, World!" scenario. All kept the module lookup inside the When
(per the Python example) except where the Given set it for every scenario. Try 7 diverged twice:
upstream, the question model's invented default plus the driver taking the suggested option
(05 answered 05:56:56) led to the mislabel send-back. Downstream, the step writer put the lookup in
one scenario's Given only, and the server's catch-all pattern turned that bug into an "assertion"
the red gate accepted.

## Pass history (all saved runs with a 02 / 05 record)

On the current pipeline (from M51zs, six-job or single-job live runs):

| run | 02 | 05 |
|---|---|---|
| M51zn try 1 (02 alone) | ready | - |
| M51zs | ready | ready |
| M51zy | stuck (red gate) | stuck (red gate) |
| M51zzc | ready | ready |
| M51zzf | ready | ready |
| M51zzi try 1 | ready | not run (try stopped on job 03) |
| M51zzi try 2 | stuck (send-back cap, label) | ready |
| M51zzi try 3 | ready | ready |
| M51zzi try 4 | ready | ready |
| M51zzi try 5 | stuck (step-def chain, typecheck) | ready |
| M51zzi try 6 | ready | ready |
| M51zzi try 7 | **stuck (task 1 cap, frozen check)** | **stuck (task 1 cap, frozen check)** |

- 02: 8 ready / 12 runs; stuck 4 (red gate 1, send-back 1, step-def chain 1, work stage 1). This is the first 02 stuck at the work stage on this pipeline.
- 05: 8 ready / 10 runs; stuck 2 (M51zy red gate, try 7 work stage). Within M51zzi, 05 passed tries 2-6 (5/5) before try 7. "Never failed before" is true only for M51zzi; it was stuck in M51zy and in older M51 runs (run 3/5 red gate, run 4 proposal, run 6 task cap). Run 7 and run 9 were ready.
- Older M51 runs (run 1-9, M51i, M51s/u/w/z replays and model trials) mostly stopped before work on earlier code; they are not comparable and are not counted above.
- Frozen-check-cannot-pass stucks on this pipeline, any job: M51zzc 01 (extra Then parameter; fixed by the FR67 amendment) and try 7 02 and 05: 3 job-runs. Run 7 06 in the older M51 series was similar (frozen steps passed `None`).

## M51zzp involvement

M51zzp's text appeared in both jobs: 02 proposal_rejected 05:35:44 (one rejection), 05 proposal_rejected
05:57:05, 05:58:23, 06:00:51 (three rejections). In both it used the reword-only branch with its
example (scenarios.ts:384, :305), and 02's rewrite adopted the example's wording ("greet returns ...").
**It did not cause either failure.** The 02 scenarios approved after it have the same structure as
the passing try 3/4/6 scenarios. The defect was one line the step-definition writer chose later
(mc[4]). In 05 the rejections lengthened setup (3 of its 4 counted send-backs) but the fatal defects
came from the invented default (questions) and the step writer's Given-only lookup (mc[25]), neither
shaped by the rejection text. M51zzp's change worked as designed: each rejection named every matched
step, and the proposals moved on.

## Gap check against the agreed requirements

- FR67 red gate (req:606-617): behaved as agreed in both jobs. 02: dry run clean, `new` failed on a Then assertion, `keeps working` passed (05:38:48 red_gate passed). 05: the Then failed with an `ASSERT FAILED` assertion message, which the rule as written accepts. FR67 does not ask the red gate to judge *why* a kept result is wrong. Its only "cannot pass" refusal is the TypeScript extra-parameter case (req:631-636).
- FR67 mislabel send-back (req:621-630): behaved as agreed in 05 (06:06:12 checks_sent_back after two runs in a row).
- FR78(A)/(B) reviews (req:728-748): ran as agreed. The step-definition review is *required* to fail "step definitions that do not do what their step's words say" (req:747). 02's "I call greet with "Ada"" passing a title, and 05's Whens failing on a missing context attribute, both qualify, but that is a model verdict (05:38:45, 06:18:32 passed). The server did what the requirement asks: it asked.
- FR68/FR69 (req:647-673): the plan and the guards behaved as agreed; the frozen-file refusals (05 mc[37], mc[61]) are required by FR67/FR69. **One defect within FR69:** "Failure output is trimmed (the failing assertion, plus stack frames in the task's files)" (req:669-670). Dropping node's actual/expected value lines (trimOutput.ts:28) removes part of the failing assertion, the same reading M51zf used for the failing step line. That is a GAP_WITHIN_REQUIREMENTS, but **not the cause**: with the values shown, the 02 worker still could not change the frozen step file.
- FR71 (req:683-690): retry, fresh retry, split once, owner question, cap 5, then stuck. All done as agreed in both jobs (events above). FR71 has no route from a task failing on a frozen check back to the checks (step definitions or proposal). Once the checks are frozen, a defect in them is final.

## Classification

CLASS-02: NEEDS_REQUIREMENT_CHANGE

Evidence for: the frozen step file leaks `title` across scenarios (mc[4]). No code allowed by the
task can make both scenarios pass, because both call `greet("Ada","Dr")` and expect different
results. The server applied FR67, FR69 and FR71 exactly as written, and those rules leave no way back
once the checks are frozen. The server's own TypeScript example (stepDefinitions.ts:480-494) teaches
module-level state with no reset, so the hazard is in every 02 run (try 3/4/6 files have it too) and
only how the When is written decides whether it fires. Against MODEL_VARIANCE: the worker's
code was correct from attempt 1, and the server's example and rules make this outcome likely rather
than a worker mistake. A step-writer slip that the server's design turns into a certain stuck is not
"the model's choice that passing runs did not make" in a way a re-run can fix. Against
GAP_WITHIN_REQUIREMENTS: the red gate, reviews, guards and FR71 ladder all did what the requirements
say. The trimmer gap (trimOutput.ts:28) is real but did not decide the outcome.

CLASS-05: NEEDS_REQUIREMENT_CHANGE

Evidence for: the frozen step file reads `context.greet_func` in Whens whose Givens never set it
(mc[25]). The server-taught catch-all (stepDefinitions.ts:466-471, :506) turned the step file's own
AttributeError into an "assertion" failure that FR67's red gate accepts as written (06:18:34
red_gate passed). That hid both an unpassable check and a mislabel (`new_named_greeting` already
passes). The worker diagnosed it correctly (mc[38]), was correctly refused the frozen edit (mc[37],
mc[61]), and FR71 had no route back. Against MODEL_VARIANCE: the server's feedback was accurate
but the task was impossible by construction, and the masking comes from the server's own prescribed
pattern. Against GAP_WITHIN_REQUIREMENTS: every rule fired as agreed. The red gate is not required
to tell a step file's own error from not-yet-written code.

How likely a re-run is to hit it again, in plain words: in recent runs each of these jobs passes
about 4 times in 5 (02: 8 of 12; 05: 8 of 10). This exact trap fired in 2 of 6 jobs in this one try,
and in 3 job-runs since M51zzc. With six jobs needing 6/6, a try that runs unchanged has a fair
chance (roughly one in three, by these counts) of one job writing a broken frozen check that nothing
can recover. It would not be the same job each time.

Smallest changes (not made):
1. Requirement change, FR71 + FR67 (the general fix): when a task has used its retry and fresh
   retry and the failing check is a frozen scenario, give the task a way back. Either a new FR71 rung
   before the split ("send the checks back") that returns the job to FR67's step definitions with the
   failing scenario, its trimmed output and the worker's reason, as a mislabel send-back (counts
   toward the cap of 2, fresh 4 attempts, owner sees the note), or the worker gets a "the frozen check
   is wrong" action that triggers the same send-back.
2. Narrower FR67 red-gate refusal (catches 05, not 02): a *new* scenario whose Then fails on a kept
   exception raised by the step file itself (e.g. AttributeError on behave's `Context`, or a frame
   only in features/steps/) counts as a Given/When error, not an assertion. This is a rule change by
   the same reading as the M51zzc amendment.
3. Within the requirements, optional companions: (a) the TypeScript example resets module state
   per scenario (a `Before` hook) and the Python example keeps the lookup inside each When
   (stepDefinitions.ts:458-494). This lowers the odds but guarantees nothing. (b) trimOutput.ts:28
   keeps node assert diff value lines (`+ ...` / `- ...` after "Expected values"), per FR69's "the
   failing assertion" (GAP_WITHIN_REQUIREMENTS, M51zf precedent). On their own these would not
   have saved either job.

CLASS-OVERALL: NEEDS_REQUIREMENT_CHANGE

Overall: both jobs went stuck on frozen checks that correct code could not pass, and the agreed
rules have no way back from that once work starts. Per M51zzi-AC3 this stops and goes to the owner.
It is not a no-change re-run (try 8) and not a fix-only milestone.
