# M47 review, cycle 1 (full milestone, `git diff d81a386 HEAD`)

Verdict: CHANGES REQUIRED

## Validation (re-run by the reviewer)

- `cd server && bun test`: run 1 gave 970 pass / 1 fail (440 s). Run 2 gave 971 pass / 0 fail, exit 0 (`.harness/evidence/M47-review-server-full.log`). The one failure in run 1 fits the recorded pre-existing load flake (jobsAllowList M44a-AC1 `bun run lint` command limit, see milestones.md M46 notes). The M47 test files (`jobsOllamaVersion.test.ts`, `jobsModelConfig.test.ts`, `client.test.ts`) were run alone 3 times: 43/0 each time.
- `cd server && bun run typecheck`: clean.
- `cd mobile && bun test`: 850/0. `bun run typecheck`: clean. (`.harness/evidence/M47-review.log`)

## Acceptance criteria

Acceptance Criterion:
M47-AC1: API tests with a scripted fake Ollama: the job model and `num_ctx` come from the Mac config (a missing or invalid value gives a clear error); every model call of a job uses that model and `num_ctx` (no other load options), and the warm-up load uses that `num_ctx`.

Implementation Evidence:
`server/src/jobs/jobModel.ts` `readJobModelConfig` (reasons give the path and the key); `server/src/index.ts` reads `PHONE_MODELS_JOB_MODEL_FILE`; `server/src/http/jobRoutes.ts` passes the config and returns 409 `job_model_config`; `server/src/jobs/jobs.ts` `jobModelName`/`jobNumCtx` are used in every request, every `model_calls` entry and `ensureJobModel`; `stepDefinitions.ts` takes the config.

Test Evidence:
`server/src/http/jobsModelConfig.test.ts`: reader cases; every chat request (questions, proposal, step definitions, plan, worker) uses `test-job-model:1b`/8192 with no option keys other than `num_ctx`/`num_predict`; every load is at 8192; create and resume give 409 `job_model_config`.

Result:
PASS (see F1: the error only covers create and resume)

Acceptance Criterion:
M47-AC2: API tests: when the fake Ollama reports the pinned version, no validity check runs; when it reports a different version, the 100-decision JSON validity check (M34's measurement (4)) runs before the job starts, and with 95 or more valid the job starts while with 94 or fewer jobs are refused with the reason.

Implementation Evidence:
`server/src/jobs/jsonValidity.ts` (measurement (4) moved here from `timing-study.ts`; `runJsonValidityCheck`, `OllamaVersionGate`); `server/src/jobs/jobs.ts` `beginJob`/`startAfterVerdict`/`verdictToStart` and the gate in `resume`; `server/src/jobs/jobQueue.ts` `starting` holds the queue; `server/src/ollama/client.ts` `version()`.

Test Evidence:
`server/src/http/jobsOllamaVersion.test.ts`: pinned version sends no decisions; 0.33.0 with 95 valid sends exactly 100 decisions on the configured model/num_ctx before the job's first call, and the job starts; 94 valid makes the job stuck with a reason containing both versions and "94 of 100", and a second job is refused with no new check; an unreadable version is refused; chat and load get job_running while the check runs; the warm-up comes before the first decision; a refused resume stays stopped. `client.test.ts` covers `version()`.

Result:
PASS

Acceptance Criterion:
M47-AC3: All existing tests pass (server and mobile tests and typecheck exit 0); the pinned version is the one recorded in M35.

Implementation Evidence:
`PINNED_OLLAMA_VERSION = "0.32.14"` in `server/src/jobs/jobModel.ts`. This matches `reports/Ken Code timing study.md` line 3 and `.harness/archive/M35.md` (preflight `ollama --version` 0.32.14).

Test Evidence:
Reviewer re-run above (server 971/0 on the clean run, mobile 850/0, both typechecks clean); `jobsOllamaVersion.test.ts` checks the pinned value.

Result:
PASS

## Findings

### F1

Severity:
IMPORTANT

Problem:
An unusable job model config refuses only `POST /v1/jobs` and `POST /v1/jobs/{id}/resume`. Every other route that moves an existing job forward goes on without the error: approve (queue/start), run-queue, send-back, answers, task-question and package allow/refuse. The scheduler's start-up `recover()`/`kick()` in start_at_once mode also goes on. When the config is not ok, `jobRoutes.ts` passes `config: undefined`, and `JobService.jobModelName`/`jobNumCtx` then quietly fall back to the hard-coded `JOB_MODEL`/`JOB_NUM_CTX`. So a job created under the configured model X can pass through a server restart with a broken or missing `job-model.json` and then run its plan and worker stages on `qwen3.6:35b-a3b` at 32768. It gets no error.

Evidence:
`server/src/http/jobRoutes.ts` (`config: configResult?.ok ? ... : undefined`; `configRefusal()` is called only in the `/v1/jobs` and `/v1/jobs/{id}/resume` handlers); `server/src/jobs/jobs.ts` `get jobModelName()` / `get jobNumCtx()` (`?? JOB_MODEL` / `?? JOB_NUM_CTX`), and `beginJob`/`startJob` (no config check).

Why it matters:
FR77 says "a job uses that one model throughout". M47-AC1 says "a missing or invalid value gives a clear error". Here a job with a bad config switches models in the middle of its life without telling anyone, and the tests (create and resume only) cannot catch it.

Suggested correction:
When `jobModel` is given and not ok, refuse every job model call, not just two routes. One way is to put the check in `JobService` itself: give it the `JobModelConfigResult`, and have `beginJob` mark the job stuck/refused with the config reason (as the version gate already does), with the clarifying/proposal paths (answers, send-back, approve) failing with `job_model_config`. Another way is to apply `configRefusal()` to every route that can lead to a model call. Then add an API test: a queued job, or one waiting for approval, under a bad config is refused with the reason and makes no chat call.

### F2

Severity:
OPTIONAL

Problem:
A transport failure during the 100 decisions counts as an invalid decision (`catch { continue; }`). The resulting failing verdict is then kept per version for the life of the process. A short Ollama hiccup during the check therefore refuses every job until the server restarts. The reason given ("only N of 100 job-model decisions were valid JSON") also hides that the cause was a connection failure.

Evidence:
`server/src/jobs/jsonValidity.ts` `runJsonValidityCheck` (catch/continue) and `OllamaVersionGate.verdict` (`verdicts` map; only a warm-up failure is removed).

Why it matters:
The owner would have to restart the LaunchAgent to clear the refusal, and the message points them at the wrong cause.

Suggested correction:
Count transport errors separately. If any happened, return a refusal that says so and do not keep it (delete the `verdicts` entry as the warm-up failure path does). Keep a verdict only when all 100 calls got an answer.

### F3

Severity:
OPTIONAL

Problem:
`OllamaVersionGate.checking` (and its `runningChecks` counter) is never read; the job_running hold uses `JobService.gating`/`starting` instead. Separately, the reader's message "is not valid JSON object" is missing an article.

Evidence:
`server/src/jobs/jsonValidity.ts` `get checking()`; `server/src/jobs/jobModel.ts` `readJobModelConfig` (two messages).

Why it matters:
Dead state invites a later caller to rely on it wrongly. The message wording is shown to the owner.

Suggested correction:
Remove `checking`/`runningChecks`, or use it. Reword the message to "is not a valid JSON object".

## Architectural drift

None. The version gate and validity check live in C16 (`server/src/jobs/`) and use C7's client and the existing model manager, as agreed.
