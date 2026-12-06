# M51 run 6: diagnosis of the failures (read-only, 2026-10-17)

Owner decision: "1" - "Look into why first" (recorded in `.harness/milestones.md`, M51 Evidence). No model was called, no server restarted, no driver run, no code changed outside `.harness/`.

Detail files (each verified independently; quotes checked against the run-6 records and the source):

| Part | File | Task / tier | Verifier |
| --- | --- | --- | --- |
| (a) proposals rejected: 03, 04, 06 | `a-proposals.md` | M51-T32, Mid | `.harness/evidence/M51-T32-verifier.log` (PASS; 36/36 quotes exact, errata below) |
| (b) red gate undefined (01), step-definition cap (02) | `b-step-definitions.md` | M51-T33, Top (first attempt INTERRUPTED at turn limit, nothing written; fresh Top attempt PASS) | `.harness/evidence/M51-T33-verifier.log` (PASS; mechanism re-reproduced independently) |
| (c) task cap after refused pytest (05) | `c-package-cap.md` | M51-T34, Mid | verifier report (PASS; 46 quotes matched, errata below; verifier wrote no log) |

## Summary by job

| Job | Stuck at | Cause (demonstrated unless noted) | Category |
| --- | --- | --- | --- |
| 01-ts-farewell | red_gate, 4/4 attempts "Step ... is undefined" | The approved feature has the literal text `{string}` inside two new steps (`When I call farewell with {string}`). New steps are free text with no values (`server/src/jobs/scenarios.ts:96-97,176,280`), so a Cucumber expression `"I call farewell with {string}"` can never match that line. Reproduced with no model call (cucumber dry run on a scratch kit copy; escaping or a quoted value makes it defined). Safe fixes (re-indent only) and file loading ruled out. The step-definition review cannot see this (the line and the expression look identical). | HARNESS_DEFECT (high) |
| 02-ts-greet-title | step_definition_review, 4 attempts | Attempt 1: model typecheck error (TS2305 `And`). Attempts 2-4: the reviewer correctly objected each time that the approved plan reuses the library step `When I greet them`, whose frozen code calls `greet(name)` and ignores the title; the writer may not change existing files and the server strips redefinitions (`stepDefinitions.ts:493-494`, events[14],[15],[18]). No permitted step file could pass. Also latent: new step `the title is Dr` has no quoted value, so it would have hit 01's "undefined" next. | HARNESS_DEFECT (medium-high); scenario review A passed a plan FR78(A) names as wrong (inference: it sees step phrases, not their code) |
| 03-ts-greet-hi-impossible | proposal_rejected after 16 s, no branch | The "plan must add a new step" rule (`scenarios.ts:206-207,248-251`, on at `jobs.ts:2015`; owner's 2026-10-12 "Send it back" decision) rejected 3 plans; at least one was a valid all-library plan. Not stuck for the impossible reason. | PROMPT_CONFIG (medium), MODEL_LIMIT secondary |
| 04-py-farewell | proposal_rejected, 3 attempts | Plans route "farewell" through `greet`'s steps, which no correct code passes; the rule is right here. Attempt 3 also hit an empty `header: []` that the schema allows and the validator forbids (`scenarios.ts:194`) - minor harness defect. | MODEL_LIMIT (medium-high), PROMPT_CONFIG secondary |
| 05-py-greet-shout | task 1 attempt cap (5) | The planner chose `pytest tests/test_greet.py`; the allow-list and the planning prompt both offer bare `pytest` (`allowList.ts:50,62`, `jobs.ts:1284`), but the runner starts it with no `uv run` (`taskChecks.ts:44,144`) and the server's PATH has no pytest: exit 127 "Executable not found" on every unit check (reproduced with the server-like PATH). The model's code was right early (lint, typecheck and `uv run pytest` passed); it could not change the planner's command, so it asked for pytest 8 times; the driver's scripted answer is refuse (`m51-live-jobs.ts:245`). pytest==9.1.1 is already in `kits/python/pyproject.toml`. Partial repeat of run 4 job 06 (fix 04e22e9 named the allowed commands, including bare pytest). Possible next blocker (inferred): split commands name `::test_greet_loud`, which task 1 cannot create. | HARNESS_DEFECT (high) |
| 06-py-greet-default | proposal_rejected, 3 attempts | All 3 plans use the name "none" for no name, so they could only call `greet("none")`; the rule is right here. | MODEL_LIMIT (medium-high), PROMPT_CONFIG secondary |

Across jobs: in 0 of the 9 rejected proposal replies did the model write a `{"new_step": ...}` object; 4 of 9 used `new_step` as an Examples column name instead (suggests, not proves, the prompt misleads it). 01, 02 and 05 hit the same rejection on attempt 1 and recovered, so with a 3-try cap this edge is roughly a coin flip per job.

## Does job 03 count as its required outcome?

No. M51-AC3 (milestones.md:1320) requires the impossible job to end *stuck with its branch and commits kept*. 03 ended stuck at the plan stage after 16 s with no worktree and no branch, for the same proposal reason that stopped 04 and 06 - it would have been stuck the same way if it were possible. In runs 3, rerun, 4 and 5 it did end stuck with a branch. (T31's "03 ended stuck as required but before any branch was created" is corrected by this.)

## Fix options (cost in worker tasks; Mac time is needed to prove any of them live)

| # | Fix | Addresses | Build | Proof without Mac | Requirements step? |
| --- | --- | --- | --- | --- | --- |
| F-pytest | Run a bare Python tool as `uv run <tool>` in `taskChecks.ts` (c option A) | 05 | small (1-2) | yes, unit test | no |
| F-brace | Send back a plan whose new step contains `{` or `}` (b option F2), plus a step-matching check before the red gate (F3) | 01 (and 02's latent problem) | small-medium (2-3) | yes, unit tests | no |
| F-prompt | Literal `new_step` example in the proposal request and rejection reason; schema `minItems` on Examples header/rows (a options A + B) | 03, 04, 06 partly | small (1-2) | partly (unit tests); whether the model complies needs Mac time | no |
| F-values | Let new steps carry quoted values (b option F1) | 01, 02 properly | medium | unit tests | YES - FR66, FR67/FR72 |
| F-libcode | Show scenario review A the library steps' code (b option G1) | 02 | small-medium | partly | YES - FR78(A) |
| F-cap | Raise the 3-try proposal cap (a option C) | 03, 04, 06 | small | yes | YES - FR66, FR71, M51d-AC2 |
| F-allowreuse | Allow plans with no new step (a option D) | 03 | medium-large | yes | YES - reverses the owner's 2026-10-12 decision; FR67 |

Fixes with no requirements step (F-pytest, F-brace, F-prompt) address the demonstrated defects in 01 and 05 and the prompt side of 03/04/06. They do not fix 02's dead end (reused library step that ignores the new value) or the model's own plan errors in 04 and 06; a re-run reaching 3 of 5 is not assured.

## Errata found by the verifiers (detail files left as the workers wrote them)

- `a-proposals.md`: "5 of 9 used new_step as an Examples column header" - actual 4 of 9 (03 attempts 2-3, 04 attempts 2-3). "7 of 9 replies would have been accepted" with the rule off - actual 8 of 9. FR66 quote omits markdown asterisks around *not agreed* (wording correct).
- `c-package-cap.md`: quote "The direct 'pytest' command is not available in this environment." is at `model_calls[24].reply`, not `[23]`. Run 4 job 06 had 6 (not 5) exit-126 refusals. "Unit tests: pytest tests/test_greet.py" is a rendering of the template at `jobs.ts:1658`, not a literal. The `::test_greet_loud` failure did run (checks[47] `uv run pytest tests/test_greet.py::test_greet_loud` exit 4), so that "next blocker" is partly demonstrated, not only inferred. Attempt 5 did not run the bare-pytest unit check (its record shows a refusal and checks[47]/[48]).
