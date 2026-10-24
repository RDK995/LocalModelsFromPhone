# M51zzi try 8 — diagnosis of job 05-py-greet-shout (stuck at step definitions)

Task: M51zzi-T32 (read only). Record: `.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json`
(job 923329bf-12d8-4265-8a74-7f5133f50495, server code c4d9d91). Repository HEAD at diagnosis: 14548d4.

CLASS-05: GAP_WITHIN_REQUIREMENTS
CLASS-OVERALL: GAP_WITHIN_REQUIREMENTS

In one line: the model's first mistake (keeping the result in `context.result` while the library
`Then` reads `context.greeting`) was its own and the reviewer described it correctly. But its
next move, asking under FR84 to replace the library `Then` step, was refused by the server with
a reason that is false: "is not a step the approved scenarios use". The step *is* used by all
three approved scenarios. The model named it in its pattern form (`the greeting is "{expected}"`)
instead of the scenario sentence (`the greeting is "HELLO, KEN!"`), and the server only accepts an
exact match against the scenario sentence. Each refusal cost one of FR67's 4 attempts (2 of the
4), and the job ended stuck on the second one.

## 1. Approved scenarios and the library steps they use

From `approved_scenarios` (proposal approved, event `approved` 2026-10-24T07:43:15.693Z):

| Scenario | Label | Given | When | Then |
|---|---|---|---|---|
| new | new | library `the name "{name}"` ("Ken") | **new** `I greet them with loud set to True` | library `the greeting is "{expected}"` ("HELLO, KEN!") |
| existing still works | keeps_working | library | library `I greet them` | library `the greeting is "{expected}"` ("Hello, Ken!") |
| loud=False explicitly | keeps_working | library | **new** `I greet them with loud set to False` | library `the greeting is "{expected}"` ("Hello, Ken!") |

`approved_scenarios.plain_text.steps` lists `the greeting is "HELLO, KEN!"` and
`the greeting is "Hello, Ken!"` with `new:false, kind:"then"`. The library file shown to the model
(`features/steps/greet_steps.py`, in the prompt of model call 3 at 07:44:37.406Z) defines
`@when("I greet them")` → `context.greeting = greet(context.name)` and
`@then('the greeting is "{expected}"')` → `assert context.greeting == expected`.

So the library `Then` step was used by every approved scenario, including the new one.

## 2. Timeline

| Time (Z) | Record event / model call | What happened | Feedback shown on the next attempt |
|---|---|---|---|
| 07:42:41.213 | `created` | job created | |
| 07:42:54.339 | `proposed` | proposal 1 | |
| 07:43:15.135 | `scenario_review` | review 1: passed | |
| 07:43:15.693 | `approved` | proposal 1; queued | |
| 07:43:18.301 / .303 | `worktree_created`, `feature_written` | | |
| 07:44:37.406 | model call 3 (`step_definitions`, attempt 1, qwen3-coder-next, ok) | Wrote `features/steps/greet_loud_steps.py`: two new `@when` steps that store `context.result = greet(name, loud=...)` | |
| 07:44:40.541 | `step_file_checks` | attempt 1: passed (safe fix B009) | |
| 07:45:32.251 / 07:46:07.312 | model call 4 (`step_definition_review`, qwen3.8:27b) / `step_definition_review` | attempt 1: **failed**. The new steps store `context.result` but the library `Then` asserts on `context.greeting` | Call 5 user message: "A reviewer read your step definitions and sent them back…" plus both reasons word for word (from `jobs.ts:1613`, wrapped by `stepDefinitions.ts:559`) |
| 07:46:15.725 | model call 5 (attempt 2, outcome `invalid`) → `step_definitions_rejected` | Reply `{"replace_library_step":{"step":"Then the greeting is \"{expected}\"", ...}}`, code reads `context.greeting` or else `context.result` | Call 6 user message: `The step "Then the greeting is "{expected}"" is not a step the approved scenarios use, so it cannot be replaced.` (from `libraryStepReplacement.ts:46` via `jobs.ts:1451-1455` and `jobs.ts:1662`) |
| 07:46:22.381 | model call 6 (attempt 3, ok) | Same files as attempt 1 again (`context.result`), only the comments dropped | |
| 07:46:24.694 | `step_file_checks` | attempt 3: passed | |
| 07:47:20.153 / 07:47:55.523 | model call 7 (review) / `step_definition_review` | attempt 3: **failed**, same reason as attempt 1 | Call 8 user message: the reviewer's reasons again (`jobs.ts:1613`) |
| 07:48:04.214 | model call 8 (attempt 4, `invalid`) → `step_definitions_rejected` | Same `replace_library_step` request, same pattern-form `step` | none: attempts used up |
| 07:48:04.214 | `stuck` | "The step definitions failed their checks 4 times; the last failure was the reply being rejected." `stuck.failing_check` = `red_gate`, `stuck.output` = the refusal text | |

`library_step_requests` is `[]`. Neither request got through to the owner or driver; both were
refused by the validator before that point.

## 3. Was each failing attempt the model's fault, or the server's?

- **Attempt 1 (review failed)**: model mistake, and the feedback described it well. The prompt
  showed the library file with `context.greeting` (call 3). The reviewer named the exact mismatch
  (07:46:07.312). The obvious fix was to store `context.greeting` in the new `When` steps. Earlier
  passing runs made that fix (section 4).
- **Attempt 2 (reply rejected)**: **the server refused a request FR84 allows, and gave a false
  reason.** FR84 (`.harness/requirements.md:834-837`) says the worker "may ask to replace the
  definition of a library step the approved scenarios use". The step the model named,
  `the greeting is "{expected}"`, is exactly the library pattern behind three approved steps.
  `validateLibraryStepRequest` (`server/src/jobs/libraryStepReplacement.ts:44-46`) strips the
  keyword, then needs `opts.steps.find((s) => s.text === stepText)`: an exact string match against
  the *concrete* scenario sentences (`the greeting is "HELLO, KEN!"`). The pattern form never
  matches, so the server says the step "is not a step the approved scenarios use". That is untrue,
  and it does not tell the model what form to use. The system prompt does say
  `"step":"<the step sentence as written in the scenarios>"` (`server/src/jobs/stepDefinitions.ts:574`),
  so the model did break a format instruction. But the error describes a different problem,
  which leaves the model nothing correct to act on. The refusal also used up an FR67 attempt: an
  invalid reply `break`s out with `outcome = "invalid"` (`jobs.ts:1451-1455`) and becomes the next
  `previous` (`jobs.ts:1662`). A request that passes validation "uses none of FR67's attempts"
  (FR84, `requirements.md:843-844`).
  - What a valid request would have led to: in M51zzi try 2 the same job asked with the concrete
    sentence (`library_step_requests[0].step` = `Then the greeting is "Hello, Ken!"`, pattern
    `the greeting is "{expected}"`). The request was accepted, the driver refused it (decision
    `refuse` 2026-10-22T07:39:10.466Z, events `library_step_requested` / `library_step_refused`),
    the model was told within the same attempt, and attempt 2 passed the review and the red gate.
- **Attempt 3 (review failed)**: model mistake, but made likelier by the server. The retry
  message holds only the *last* failure (`stepDefinitions.ts:559`, a single `previous`), and that
  failure was the false refusal. So the reviewer's point about `context.greeting` was no longer
  in front of the model. It sent attempt 1's files again, with only the comments removed. This is
  the agreed single-reason retry design (FR67, `requirements.md:614-615`), not a breach in itself.
  It is how the false refusal turned one wasted attempt into two.
- **Attempt 4 (reply rejected)**: same as attempt 2, same false reason. The job ended stuck.

## 4. Comparison with job 05 runs that passed

What each saved job-05 run kept in its `step_definitions` replies, and whether the new scenario's
`Then` was the library step (LIB) or a new step (NEW). Source: `approved_scenarios.proposal`,
`model_calls[step=step_definitions].reply` in each record:

| Run | New scenario's Then | Step-definition replies | Result |
|---|---|---|---|
| M51/run5 (2026-10-13) | LIB | greeting, greeting, greeting | stuck at red gate (older code) |
| M51i/run (2026-10-13) | LIB | greeting ×3 | stuck at red gate (older code) |
| M51/run6 (2026-10-17) | LIB | result, result, greeting | stuck later, at task 1 |
| M51/run7 (2026-10-17) | LIB | result, greeting, greeting; review attempt 1 failed with the *same* `context.result` vs `context.greeting` reason | **ready** |
| M51zzi/try5 (2026-10-22) | LIB | result, result, greeting (calls 19:11:26, 19:11:37, 19:12:57) | **ready** |
| **M51zzi/try8** | LIB | result, REPLACE, result, REPLACE | **stuck at step definitions** |
| M51zs, M51zzc, M51zzf, M51/run9, M51zzi try2/3/4/6/7, M51zy | NEW (`greet returns "..."`, etc.) | result: correct, because the model writes its own `Then` that reads `context.result` | ready, except zy (red gate) and try7 (task) |

Where try 8 diverged: run7 and try5 made the same first mistake and then wrote
`context.greeting`. Try 8 instead used FR84's replacement route, which the system prompt
offers for exactly this situation ("for example a library Then reads state a new When cannot
set", `stepDefinitions.ts:573`). It named the step by its pattern, and the server's false refusal
sent it round in a loop. The library step's text and the attribute it reads (`context.greeting`)
are the same in every run. The project kit did not change.

Pattern worth noting: in every LIB run from run6 onward (run6, run7, try5, try8: 4 of 4), the
**first** reply wrote `context.result`. The worked example in the prompt keeps `context.result`
(`stepDefinitions.ts:459-477`), and nothing in the guidance says "if a library Then step reads
an attribute, set that one".

## 5. Was M51zzr involved?

Not as the cause. `git diff 3f4535a c4d9d91 -- server/src/jobs/stepDefinitions.ts` (only M51zzr
commit 05a1b47 touches the file) changes three things: it reads `name = context.name` outside the
try, keeps only the new code's error, and adds a `Before` reset for TypeScript. The
`context.result = ...` line in the Python example was already there before M51zzr (it is in the
removed and kept lines of that diff). The new wording did appear in try 8's prompt (call 3 user
message, "Each When reads only what its own scenario set…"). The model copied it faithfully
(`name = context.name  # read what this scenario's own Given steps set, outside the try`), and
that part had nothing to do with the failure. M51zzq (AC77) is not involved either: the job never
reached a task.

## 6. Job 05 pass history (all saved runs)

19 runs reached a result (`M51/records` was left `queued` and is not counted):

- **Ready for sign-off: 10.** M51/run7, M51/run9, M51zs, M51zzc, M51zzf, M51zzi try2, try3, try4, try5, try6.
- **Stuck: 9.**
  - Scenario proposal: 2 (M51/rerun "no usable scenario proposal in 3 attempts", 2026-10-11T22:18:43.372Z; M51/run4, same reason).
  - Step definitions / red gate (stage `checking`): 5. M51/run3, M51/run5 and M51i/run ("failed the red gate 3 times", older code); M51zy (red gate, 4 attempts, keeps_working failed); **try8** (the first and only one ended by a rejected replacement reply).
  - Task attempt cap (stage `working`): 2 (M51/run6, M51zzi try7).
- Since the current step-definition code (M51zzi tries 2-8): 5 ready, 2 stuck (try7 at the task stage, fixed by M51zzq/M51zzr; try8 here).
- Rate of LIB-Then proposals: the model picks the library `Then` for the new scenario in 2 of
  the 7 M51zzi tries (try5, try8) and 6 of 19 runs overall. Of the 4 LIB runs from run6 onward,
  2 passed, 1 hit this refusal loop, and 1 failed later.

## 7. Gap check against the agreed requirements

| Requirement | What it says | What the server did | Verdict |
|---|---|---|---|
| FR84 (`requirements.md:834-837`) | The worker may ask to replace a library step the approved scenarios use. | Refused a request naming such a step, because it was named by its pattern (`libraryStepReplacement.ts:44-46`). | **Gap.** The server refused a request the rule allows, and its stated reason is false. |
| FR84 (`requirements.md:843-844`) | Asking uses none of FR67's attempts. | The refused request counted as an invalid reply and used up one attempt each time (`jobs.ts:1451-1455`, `1662`). | Follows from the gap above. A request that had passed validation would not have used an attempt. |
| FR67 (`requirements.md:606-615`) | Any failure goes back to the model with its reason; 4 attempts, then stuck (FR71). | 4 attempts, then stuck, as agreed. The reason given for attempts 2 and 4 was untrue. | Count and stop are as agreed. The reason is defective. |
| FR78(B) step-definition review | Reviews the step definitions before the red gate. | It correctly caught the `context.result` / `context.greeting` mismatch twice. | As agreed. |
| FR69 / AC77 / AC78 | Frozen files; locked-check send-back; guidance + trimmed output. | Not reached (no red gate run, no task). The AC78 wording was present and was not involved. | As agreed. |

## 8. Class and evidence

**CLASS: GAP_WITHIN_REQUIREMENTS.**

Evidence for: FR84 lets the worker ask to replace a library step the approved scenarios use. The
model asked to replace exactly that step, and the server refused twice with the false reason "is
not a step the approved scenarios use" (`step_definitions_rejected` 07:46:15.725Z and
07:48:04.214Z; `libraryStepReplacement.ts:44-46`). Each refusal cost an FR67 attempt, and the
second one ended the job (`stuck` 07:48:04.214Z). In try 2 the same request in sentence form
was accepted, refused by the driver within the attempt, and the job passed. Fixing this sits
inside FR84 and FR67 as agreed, so no requirement needs to change.

Against MODEL_VARIANCE: the model did break the "sentence as written in the scenarios" format
note (`stepDefinitions.ts:574`), and a better model would have just written `context.greeting`,
as run7 and try5 did. But the server's own feedback for that slip was false and said nothing
useful. Under M51zzi-AC3, a failure that the server's own feedback makes likely is not variance.
Without the false refusal, a valid request would have cost no attempt, and the model would have
had 3 more attempts with the reviewer's reason in front of it.

Against NEEDS_REQUIREMENT_CHANGE: no agreed rule needs to change. FR84 already allows the
request. The exact-text match and the wording of its error are implementation choices.

**Smallest fix (not made)**, in `server/src/jobs/libraryStepReplacement.ts:44-46`:
1. When no scenario step's text equals `stepText`, also accept a `stepText` that is a step
   *pattern* matching one or more approved steps of the same kind. For example, pick the first
   `s` with `patternRegex(stepText).test(s.text)` (or with `stepText` equal to the library pattern
   that matches `s.text`), then carry on with that `used`.
2. When it still fails, give a true reason that names what the model can use, for example: `The
   step "<step>" does not match any step sentence in the approved scenarios. Name it as written
   in the scenarios, for example "the greeting is "HELLO, KEN!"".`

Either change alone would have stopped the refusal loop: (1) by letting the request go through,
(2) by telling the truth about what went wrong. (1) plus a test with a scripted fake Ollama is
the complete fix. It is a planned, checked and reviewed milestone under M51zzi-AC3. It is not a
re-run.

Possible follow-up, not needed for this class, for the owner or planner to decide: the Python
example keeps `context.result` (`stepDefinitions.ts:459-477`), and every LIB run from run6
onward first wrote `context.result` (4/4). One extra sentence in the guidance, inside FR67's
current wording ("if a library Then step the scenarios use reads an attribute, store your result
in that attribute"), would probably stop the first mistake altogether. The retry message keeps
only the last failure (`stepDefinitions.ts:559`), which is the agreed FR67 design. That is why
attempt 3 repeated attempt 1.

**How likely a re-run without a fix hits this again:** low on any single try, but real. The model
picks the library `Then` for job 05 in about 1 run in 3 to 1 in 4 (2 of 7 M51zzi tries; 6 of 19
runs overall). In those runs its first reply has always been wrong (4 of 4 since run6). It then
took the replacement route in 1 of those 4 (try8, pattern form; try2 also asked, in sentence form,
from a NEW-Then run). Roughly 1 run in 15 to 20 could hit this refusal loop. Against a 6-out-of-6 bar, that is a
noticeable extra risk each try, and it is a risk the server causes.
