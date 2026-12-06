# M51i review — cycle 1

Verdict: CHANGES REQUIRED
Scope: RECORD_ONLY (every finding concerns `.harness/evidence/M51i/diagnosis.md`; no production code, test, requirement or architecture change requested)
Diff reviewed: `git diff a2af29818adce3b1f8394f925a826a64b27228b0 HEAD` (HEAD fd55600)
Validation log: `.harness/evidence/M51i-review.log`

## Validation re-run (read-only)

- `live-run.exit`, `readiness.exit`, `readiness-after.exit`, `branch-checks.exit`: all 0.
- `git diff fec3e6c -- .harness/evidence/M51/jobs`: empty. The milestone diff does not touch `.harness/evidence/M51/`.
- f7608cb is an ancestor of 3ec2cac (the HEAD at the trial restart). `git diff --name-only f7608cb 3ec2cac` outside `.harness/` is only `server/scripts/m51-readiness.sh`.
- `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51i/run/results.json`: exit 0, and the output matches `branch-checks.log` exactly.
- `bash server/scripts/m51-readiness.sh` (default): every check is OK except `started-after-head`. That check fails only because the current HEAD fd55600 is newer than the 12:28:19 restart. `git diff --name-only b66b77a HEAD` outside `.harness/` is empty, so this is expected. `readiness-after.log` (taken at the time) has 0 failures.
- `~/.phone-models/job-model.json` = `{"model": "qwen3.6:35b-a3b", "num_ctx": 32768}`, the same as `job-model.before.json`.
- T5 Tests: 0 / 0 ready in both results.json files; the diagnosis has 6 table rows.
- `live-run.log` has 6 "asked for" lines, which means the driver ran once.
- `server/scripts/m51-readiness.sh`: the only code change is the `M51_JOB_MODEL` override, with the default unchanged. Correct and minimal.

## Acceptance criteria

Acceptance Criterion: M51i-AC1 — owner choice and consent recorded verbatim before any switch, restart or run; readiness shows the same code as run 4 with the trial model / 32768 configured and installed.
Implementation Evidence: milestones.md M51i Evidence "Owner answer (2026-10-13)" (commit bd0ecee, before the T2 switch commit 0fd5773); `.harness/evidence/M51i/readiness.log` (failures 0, model=qwen3-coder-next:latest num_ctx=32768, model-installed OK, HEAD 3ec2cac).
Test Evidence: reviewer check of ancestry and changed file names (above); M51i-T1/T2 verifier logs.
Result: PASS

Acceptance Criterion: M51i-AC2 — six unchanged specs run once through the API with the M51 driver into M51i/run; pass rate, wall time, model calls recorded; branch checks over the results.
Implementation Evidence: `.harness/evidence/M51i/run/results.json`, `results.md`, `records/01..06`, `live-run.exit` 0, `branch-checks.log`.
Test Evidence: jobs diff empty; branch-check re-run identical, exit 0; 6 "asked for" lines in live-run.log.
Result: PASS

Acceptance Criterion: M51i-AC3 — diagnosis.md gives per-job stage and stop reason for the trial and run 4, and the verdict by the Outcome's rule, with a plain-language summary first.
Implementation Evidence: `.harness/evidence/M51i/diagnosis.md`. The table (section 2) checks out against the records.
Test Evidence: T5 Tests pass. The reviewer's comparison against the records found the verdict and summary unsound (F1, F2).
Result: FAIL

Acceptance Criterion: M51i-AC4 — job model back to qwen3.6:35b-a3b / 32768 and default readiness passes after the consented restart back.
Implementation Evidence: `~/.phone-models/job-model.json` (read by reviewer); `.harness/evidence/M51i/readiness-after.log` failures 0, pid 5042, started 12:28:19.
Test Evidence: reviewer re-ran the default readiness. Only `started-after-head` failed, because of a later `.harness/`-only commit (explained above).
Result: PASS

## Findings

### F1

Severity:
BLOCKER

Problem:
The diagnosis says the cause of trial job 06's two `Ollama /api/chat failed: 400` plan errors is "unknown" (sections 1, 3, 6). It then applies the fixed rule as if a pass had been possible. But the cause can be found read-only, and it means no trial job could ever have reached ready_for_sign_off:
- The job pipeline's plan call always sends `think: true` (`server/src/jobs/jobs.ts:1156`). The task-split planner does too (`jobs.ts:1331`), and so do worker retries from attempt 3 (`jobs.ts:1223`, `1512`).
- `ollama show qwen3-coder-next:latest` lists Capabilities `completion, tools` only, with no `thinking`. `qwen3.6:35b-a3b` lists `thinking`.
- In the trial records, every call sent with think off (questions, proposal, step_definitions; 37 calls across 6 jobs) returned ok or invalid. The only two think-on calls (rec 06 `model_calls[7]`, `[8]`, step plan) failed at once (79 ms and 53 ms, reply_chars 0). That is a request rejected before the model ran, which is what Ollama does when a model without thinking is asked to think.
- The trial's zero `thinking_chars` everywhere, which the diagnosis notes only as an "unverified lead", is consistent with this.

So with this trial model, every job that passed the red gate would have been stopped at the plan step. The rule's "3 or more pass → the local job model is the main cause" branch could not happen. "In no case 'the local job model is the main cause'" is true by construction, not because of how the model performed. The headline "Verdict: the job system is at fault, not the model" (diagnosis.md:18) presents a result that was settled before the run as evidence about the model. It also drops the owner's caveat from the headline clause.

Evidence:
`.harness/evidence/M51i/diagnosis.md` lines 14, 18, 39, 75; `.harness/evidence/M51i/run/records/06-py-greet-default.json` model_calls[7..8]; `server/src/jobs/jobs.ts:1156`; `ollama show qwen3-coder-next:latest` (Capabilities: completion, tools).

Why it matters:
This trial exists to let the owner decide what M51 does next: fix the pipeline, or change the model. The diagnosis tells the owner the pipeline is at fault, but the trial could not have produced the opposite answer. The owner is about to act on a conclusion the test could not have ruled out. The Addendum in `.harness/tasks/M51i-T5.md` asked specifically for stops caused by "the model switch, config or environment" to be identified.

Suggested correction:
Rewrite diagnosis.md sections 1, 3 and 6 (record-only; no new run, no restart):
(a) Give the probable cause of the 400: the plan step's `think: true` sent to a model without thinking capability. Cite `jobs.ts:1156`, the `ollama show` capabilities and the 79/53 ms timings. Mark it as inferred, because the response body was not recorded, unless it is confirmed some other way.
(b) Say plainly that with this model no job could have reached ready_for_sign_off. The rule's "model is the main cause" branch was unreachable, so the 0-of-5 count is not evidence against the model.
(c) Narrow what the trial shows. Jobs 01-05 were judged and failed at the proposal and red gates, with the same validator walls and the importlib example as run 4. That evidence about the early gates still stands, and the repeated pipeline causes in section 4 do not depend on the 400. Restate the verdict as limited to those gates (for example, "early-gate failures point at the pipeline; the trial cannot test the model's planning or coding"), and keep the owner's caveat in the headline sentence.
(d) Record as a follow-up for the owner's decision that a fair "stronger model" trial needs either a thinking-capable model or thinking turned off for the plan step. Which one is the owner's call. The Escalation's model recommendation did not check this capability.

### F2

Severity:
IMPORTANT

Problem:
The owner-facing summary misstates the per-job comparison that the table and section 4 get right:
- diagnosis.md:10 says "Four of the five failed for the same reasons as last time". Section 4's "Stops that moved" shows 01 (run 4 task 2 time limit → trial proposal gate), 02 (red gate → proposal gate) and 05 (proposal gate → red gate) stopped at different gates in the two runs. Only 04 (and the impossible job 03) stopped at the same gate.
- diagnosis.md:61 says "Overall it did not move any job further than run 4". The line just before it says the trial did better on 05, and the table confirms 05 got further in the trial (red gate, versus the proposal gate in run 4).

Evidence:
`.harness/evidence/M51i/diagnosis.md` lines 10 and 61, compared with lines 26-31 and 55-59.

Why it matters:
The Outcome's rule says per-job stop reasons are compared when the result is mixed. That comparison is the evidence the summary uses for "two different models tripping over the same walls". An owner who reads only the summary is told something the records contradict.

Suggested correction:
Change line 10 to say that the jobs mostly stopped at different gates than in run 4, but the same validator walls and error messages (the "I greet them" args rejection, "plan adds no new step", the importlib typecheck) came up with both models. Change line 61 to "05 got further than in run 4; 01, 02 and 06 got less far; 03 and 04 stopped at the same gate."
