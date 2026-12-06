TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — analysis of large saved logs (requests.jsonl ~8 MB, job files ~850 KB) into a timing report; judgment needed to attribute time to model calls and retries.

Goal:
Write a report section that breaks down, per model call and retry, where the time goes between the feature's answers being finished (`/enough`) and plan approval in the e2e-word-count runs, from their saved evidence only.

Relevant Requirements:
FR227 part (1) — .harness/requirements.md lines 4589-4595; AC226 lines 6409-6410. Milestone M63zzzzzj, AC1:
"A report under .harness/evidence/ breaks down, per model call and retry, the time from the feature's answers to plan approval for at least run 2026-11-12T08-02-22-353Z-vs5mqp, from its saved requests and model calls."

Acceptance Criteria:
- New file /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzj/planning-time.md exists.
- For run 2026-11-12T08-02-22-353Z-vs5mqp (dir .harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/): a table, in time order, of every model call (and every retry of one) between `/enough` (requests.jsonl line 92, 2026-11-12T08:05:18.289Z) and `POST .../plan/approve` (requests.jsonl line 2067, 2026-11-12T09:11:41.464Z): start, end, duration, what the call was for (its kind/label as recorded, e.g. the chatLogged label), model, attempt/retry number and why it was retried if the record says so. Also the gaps not covered by any model call. Totals per kind of call, and a check that the parts add up to the ~66 min window (state the unexplained remainder explicitly).
- Find where the feature-stage model calls are recorded: the feature.json (111 KB) and/or jobs/*.json and/or requests.jsonl GET responses. Say in the report which file and field each number comes from (file + JSON path or line), so a reader can check it.
- Also, more briefly (one summary row each: window length, number of calls, number of retries, top 3 time sinks), the other e2e-word-count runs that reached plan approval, among: 2026-11-11T23-41-14-309Z-7ucvha, 2026-11-12T01-58-38-164Z-twm6jh, 03-16-36-176Z-cm9zin, 11-29-24-017Z-g48dmq, 12-36-19-678Z-572c8x, 14-26-47-866Z-smr8pj, 15-25-06-342Z-ihrhde, 17-49-02-346Z-kx2of4, 18-42-25-658Z-7ffwv2, 20-02-04-832Z-wjb23c (all under .harness/evidence/e2e/). If a run lacks the data, say so in its row.
- Any helper script you write to extract the numbers lives at .harness/evidence/M63zzzzzj/planning-time.ts (bun) or .py, is run read-only on the saved files, and the report states the command that regenerates the tables.
- Measurement only: no recommendations that change anything; you may list observations ("X of 66 min is retries of Y").

Relevant Files:
- .harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/ (requests.jsonl, feature.json, jobs/*.json, real-server.jsonl, runner.log)
- server/src/jobs/jobs.ts (how model calls are logged: chatLogged, ~line 5494; read only to understand fields) and the feature-planning code it points to
- Other run dirs listed above

Files Allowed To Change:
- .harness/evidence/M63zzzzzj/planning-time.md (new)
- .harness/evidence/M63zzzzzj/planning-time.ts or planning-time.py (new, optional)

Constraints:
- Report only. Do not change any file outside .harness/evidence/M63zzzzzj/. No product code, prompt or model setting changes.
- Do not contact any server. Do not start the fix-loop driver. Read the saved files only.
- Do not read huge files whole into your context: use jq/python/bun to extract fields. requests.jsonl is ~8 MB.
- Do not run the server test suite. No git add/commit/stash.
- Shell calls over ~180 s get backgrounded by this environment; keep each command short and foreground.

Tests:
(Note: the tree has pre-existing untracked files outside .harness/ from other sessions, e.g. reports/, server/fixtures/, server/src/jobs/orkerTurn.ts — not yours, do not touch them; the check below compares tracked changes against the baseline instead.)
cd /Users/ryankenny/Projects/CodingHarnessv2 && test -s .harness/evidence/M63zzzzzj/planning-time.md && grep -c "vs5mqp" .harness/evidence/M63zzzzzj/planning-time.md && git diff --name-only 8add64d0 -- . ':!.harness' | (! grep .) && echo T2_OK
(plus, if a helper exists, run its regeneration command and confirm it exits 0 and reproduces the vs5mqp totals in the report)

Return:
- Summary (the vs5mqp breakdown totals in 3-5 lines)
- Files changed
- Tests run
- Test result
- Unresolved issues
