# Planning time: from the feature's answers to plan approval (M63zzzzzj, FR227 part 1)

Measurement only. Source: saved evidence, read-only. No server contacted.

Regenerate every table below (exit 0, prints the tables):

    python3 -I .harness/evidence/M63zzzzzj/planning-time.py .harness/evidence/e2e

## Where the numbers come from

Run dir: `.harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/` (vs5mqp).

- Window start: `requests.jsonl` line 92, `POST /v1/features/<id>/enough`, `.at` = 2026-11-12T08:05:18.289Z. (`feature.json` `.questions_ended.at` = 08:05:18.270Z agrees.)
- Window end: `requests.jsonl` line 2067, `POST .../plan/approve`, `.at` = 2026-11-12T09:11:41.464Z (`feature.json` `.plan_approved_at` = 09:11:41.460Z). Window = 3983.2 s = 66.39 min.
- Every model call: `feature.json` `.model_calls[]`, each `{at, line}`. `.at` is when the call was logged, which is when it ended (the first call after `/enough` ends 103.083 s after it; it starts 32 ms after `/enough`, so its own duration is 103.051 s, equal to its `line.wall_ms`). `line` holds `step` (the recorded kind: feature_question, feature_plan, feature_checks, feature_rewrite), `model`, `attempt`, `wall_ms`, `prompt_eval_duration`, `eval_duration`, `load_duration` (ns), `prompt_eval_count`, `eval_count`, `outcome`. Start = `at` minus `line.wall_ms`. There are 11 entries; 7 end inside the window (the 2 feature_question calls end before `/enough`, the 2 feature_rewrite calls end after approval, at 09:12:18 and 09:21:12).
- Why a call was retried: `feature.json` `.checks_proposals[]` (one entry per feature_checks call; `.at` is ~20 ms after the call's `.at`; `.attempt` matches `line.attempt`; `.accepted`, `.detail` = the refusal text; `.fixup` true on the second round).
- `jobs/*.json` `.model_calls` (18 and 51 entries) belong to the two build jobs, created 09:12:18 and 09:21:12, i.e. after approval. None falls in the window, so they are not used.
- `requests.jsonl` lines 93-2066 are 1974 `GET /v1/features/<id>` polls every ~2 s plus the two POSTs; they contain no other action in the window (checked: only GET, enough, approve). `real-server.jsonl` and `runner.log` hold nothing about the window (runner.log has only the start line and the final failure at 09:35:31).
- `outcome` is `ok` on every call: the model call itself succeeded each time. A "retry" here means the answer was refused by the form check and the call was made again; nothing is recorded as a failed or timed-out call.

## Run vs5mqp (2026-11-12T08-02-22-353Z-vs5mqp), per call

### 2026-11-12T08-02-22-353Z-vs5mqp: window enough (requests.jsonl line 92, 2026-11-12T08:05:18.289Z) -> plan/approve (line 2067, 2026-11-12T09:11:41.464Z) = 3983.2s (66.39 min)

| # | start | end | duration | kind (line.step) | model | attempt | model time: prompt-eval / generate / load | tokens in/out | outcome / why retried |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 08:05:18.321 | 08:07:01.372 | 103.1s | feature_plan | gemma4:31b | 1 | 0.8s / 14.1s / 0.3s | 1297/152 | ok |
| 2 | 08:07:01.421 | 08:19:17.496 | 736.1s | feature_checks | gemma4:31b | 1 | 1.3s / 111.8s / 0.3s | 6373/655 | ok; refused: the feature checks do not fit the scenario form: Scenario "CLI word count output", step "When I run the project command {string}": "bun src/index.ts 'Hello world'" is not an allowed command; use the project's unit, typecheck or lint command, or "bun run <script>" |
| 3 | 08:19:17.565 | 08:31:04.778 | 707.2s | feature_checks | gemma4:31b | 2 | 1.3s / 52.4s / 0.3s | 6679/295 | ok; refused: the feature checks do not fit the scenario form: Scenario "CLI word count output", step "When I run the project command {string}": "bun run start 'Hello world'" is not an allowed command; use the project's unit, typecheck or lint command, or "bun run <script>" |
| 4 | 08:31:04.836 | 08:42:34.254 | 689.4s | feature_checks | gemma4:31b | 3 | 1.2s / 89.8s / 0.3s | 6323/529 | ok; refused: the feature checks do not fit the scenario form: Scenario "BDD tests implementation", step "Then the file {string} exists": "features/word_count.feature" is in a folder checks may not look at; use a path outside features/, node_modules/ and .git/, such as "src/App.tsx" |
| 5 | 08:42:34.310 | 08:55:14.697 | 760.4s | feature_checks | gemma4:31b | 1 | 1.3s / 56.9s / 0.3s | 6741/328 | ok; refused: the feature checks do not fit the scenario form: Scenario "BDD test execution", step "When I run the project command {string}": "npm test" is not an allowed command; use the project's unit, typecheck or lint command, or "bun run <script>" |
| 6 | 08:55:14.755 | 09:03:25.010 | 490.3s | feature_checks | gemma4:31b | 2 | 1.2s / 58.2s / 0.3s | 5626/374 | ok; refused: the feature checks do not fit the scenario form: Scenario "BDD test files existence", step "Then the file {string} exists": "features/word_count.feature" is in a folder checks may not look at; use a path outside features/, node_modules/ and .git/, such as "src/App.tsx" |
| 7 | 09:03:25.065 | 09:11:39.865 | 494.8s | feature_checks | gemma4:31b | 3 | 1.2s / 36.9s / 0.3s | 5640/223 | ok; accepted |

Gaps not covered by any model call (start of window to first call, between calls, last call to approval):

| from | to | length | where |
|---|---|---|---|
| 08:05:18.289 | 08:05:18.321 | 0.032s | before call feature_plan a1 |
| 08:07:01.372 | 08:07:01.421 | 0.049s | before call feature_checks a1 |
| 08:19:17.496 | 08:19:17.565 | 0.069s | before call feature_checks a2 |
| 08:31:04.778 | 08:31:04.836 | 0.058s | before call feature_checks a3 |
| 08:42:34.254 | 08:42:34.310 | 0.056s | before call feature_checks a1 |
| 08:55:14.697 | 08:55:14.755 | 0.058s | before call feature_checks a2 |
| 09:03:25.010 | 09:03:25.065 | 0.055s | before call feature_checks a3 |
| 09:11:39.865 | 09:11:41.464 | 1.599s | after last call to approval |

Totals per kind of call:

| kind | calls | time | share of window |
|---|---|---|---|
| feature_checks | 6 | 3878.1s (64.64 min) | 97.4% |
| feature_plan | 1 | 103.1s (1.72 min) | 2.6% |

Check: window 3983.175s = calls 3981.199s + gaps 1.976s -> unexplained remainder 0.000s (gaps are explained by no call at all; if wall_ms were exact the remainder would be 0).

feature_checks model-reported split: prompt-eval 7.4s, generate 406.1s, load 2.0s, sum 415.5s of wall 3878.1s (the rest is unaccounted inside the call, e.g. thinking, queueing).
feature_checks calls refused (retried): 5 of 6, 3383.3s = 84.9% of the window.

## Other e2e-word-count runs that reached plan approval (one row each)

| run | window | calls | retries | top 3 time sinks | notes |
|---|---|---|---|---|---|
| 2026-11-11T23-41-14-309Z-7ucvha | 3217.7s (53.63 min) | 6 | 4 | feature_checks x5 52.2 min; feature_plan x1 1.5 min | start=enough (line 131); calls cover 53.6 min, uncovered 0.0 min |
| 2026-11-12T01-58-38-164Z-twm6jh | 1684.9s (28.08 min) | 7 | 4 | feature_checks x5 25.5 min; feature_plan x1 1.3 min; feature_question x1 1.2 min | start=answers (line 61); calls cover 28.1 min, uncovered 0.0 min |
| 2026-11-12T03-16-36-176Z-cm9zin | n/a | n/a | n/a | n/a | no plan/approve in requests.jsonl |
| 2026-11-12T11-29-24-017Z-g48dmq | n/a | n/a | n/a | n/a | no plan/approve in requests.jsonl |
| 2026-11-12T12-36-19-678Z-572c8x | 818.5s (13.64 min) | 2 | 0 | feature_checks x1 12.3 min; feature_plan x1 1.3 min | start=enough (line 150); calls cover 13.6 min, uncovered 0.0 min |
| 2026-11-12T14-26-47-866Z-smr8pj | 1814.9s (30.25 min) | 4 | 1 | feature_checks x2 22.7 min; feature_plan x2 7.5 min | start=enough (line 81); calls cover 30.2 min, uncovered 0.0 min |
| 2026-11-12T15-25-06-342Z-ihrhde | 1207.7s (20.13 min) | 4 | 0 | feature_checks x1 9.4 min; feature_plan x2 7.7 min; feature_question x1 3.1 min | start=answers (line 70); calls cover 20.1 min, uncovered 0.0 min |
| 2026-11-12T17-49-02-346Z-kx2of4 | 1230.1s (20.50 min) | 4 | 1 | feature_checks x2 17.1 min; feature_plan x2 3.3 min | start=enough (line 111); calls cover 20.5 min, uncovered 0.0 min |
| 2026-11-12T18-42-25-658Z-7ffwv2 | 1131.2s (18.85 min) | 4 | 0 | feature_checks x1 10.7 min; feature_plan x2 4.8 min; feature_question x1 3.3 min | start=answers (line 50); calls cover 18.8 min, uncovered 0.0 min |
| 2026-11-12T20-02-04-832Z-wjb23c | 1962.4s (32.71 min) | 4 | 1 | feature_checks x2 23.7 min; feature_plan x2 8.9 min | start=enough (line 142); calls cover 32.6 min, uncovered 0.1 min |

## Notes and observations

- Attempt numbers run 1,2,3 then 1,2,3: after three refused attempts the first round ended and a second round began (`.checks_proposals[3..5].fixup` = true; the string `fixup_jobs` occurs at `$.checks_proposals[3].fixup_jobs`, `$.checks_proposals[4].fixup_jobs` and `$.checks_proposals[5].fixup_jobs`, each `[3]` (not a top-level field)); the second round's attempt 3 was accepted. So the 6 feature_checks calls are 5 refusals plus 1 accepted.
- Of the 66.39 min window, 64.64 min (97.4%) is feature_checks calls; 56.4 min (84.9%) is the five refused ones (retries); 1.72 min is the single feature_plan call; 0.033 min (1.98 s) is not inside any call (between-call hand-offs of 0.03-0.07 s each, and 1.6 s between the last call's end and the approve POST).
- Inside feature_checks, the model's own counters (`prompt_eval_duration` + `eval_duration` + `load_duration`) add to only 415.5 s of 3878.1 s wall. The other ~3460 s is inside the call but not in those counters (thinking_chars is 8.4k-13.1k per call; the counters do not say where the rest went). This is not resolved by the saved data.
- Refusal reasons (from `.checks_proposals[].detail`): a command that is not allowed (`bun src/index.ts ...`, `bun run start ...`, `npm test`) in 3 refusals, a path under `features/` in 2.
- Remainder: the "unexplained remainder 0.000 s" in the check is true by construction, because gaps are the leftover between calls. The real uncertainty is the millisecond rounding of `at` and `wall_ms`; the gaps (1.976 s total) are the only time not attributed to a model call.
- Other-run rows: window start is `/enough` where requests.jsonl has one, otherwise the last `/answers` POST before approval (marked in the notes column). Runs cm9zin and g48dmq have no `plan/approve` in their requests.jsonl, so they did not reach approval in the saved data and have no window. Run wjb23c has no diagnosis files but has feature.json and requests.jsonl, so it is measured. A "retry" is a feature_checks call that follows a refused feature_checks call; for the other runs the refusals are matched by `.checks_proposals[].at` the same way. Row "uncovered" is the window not inside any call.
