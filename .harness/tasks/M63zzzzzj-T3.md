TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — replay recorded model requests against local models with one field changed, save raw replies, tabulate verdicts.

Goal:
Replay the recorded scenario-review model calls of the recent e2e-word-count runs through both gemma4:31b and qwen3.8:27b on the test server's model runtime, save every raw reply, and write a side-by-side verdict comparison.

Relevant Requirements:
FR227 part (2) — .harness/requirements.md lines 4589-4595; AC226 lines 6409-6410. Milestone M63zzzzzj, AC2:
"The report sets side by side the verdicts of gemma4:31b and qwen3.8:27b, replayed on the test server, on the recent e2e-word-count scenario reviews including smr8pj and kx2of4, with the raw replies saved next to it."

Acceptance Criteria:
- Find the recorded scenario review requests. The server makes them in server/src/jobs/jobs.ts ~5494 (`this.chatLogged(reviewCallRequest(this.scenarioReviewRequest(...)), "scenario_review", ...)`, builder at ~5684); the saved job files jobs/*.json in each run dir hold the logged model calls (gemma4 appears in e.g. .harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/jobs/a4f008b6-1909-4e6f-8f72-40b6cf8391b8.json). Extract each scenario_review request (messages + options) and its recorded reply/verdict.
- Required: every scenario_review call in .harness/evidence/e2e/2026-11-12T14-26-47-866Z-smr8pj/ and .harness/evidence/e2e/2026-11-12T17-49-02-346Z-kx2of4/. Then, as many as practical of the scenario reviews in the other recent word-count runs (2026-11-12T11-29-24-017Z-g48dmq, 12-36-19-678Z-572c8x, 15-25-06-342Z-ihrhde, 18-42-25-658Z-7ffwv2, 20-02-04-832Z-wjb23c, then earlier ones); at least the last scenario review of each of those. List any skipped with the reason.
- Find the model runtime endpoint the e2e test server uses (server/scripts — FR134 test server, D-M63zi-1 in .harness/architecture.md ~line 739; the model runtime is Ollama at 127.0.0.1:11434 per architecture.md:52/161 — confirm from code). Confirm the exact installed model tags with GET http://127.0.0.1:11434/api/tags (qwen may be tagged qwen3.8:27b-q8_0; use what is installed and record the exact tag). If either model is not installed, stop and report BLOCKED — do not pull models.
- Replay each request unchanged except the `model` field, once per model, non-streaming, using the recorded options (temperature, format/schema, etc.). Save each raw reply as JSON under .harness/evidence/M63zzzzzj/replies/<run-suffix>-<call-n>-<model-slug>.json together with the request id/source pointer, model tag, started/finished time and duration.
- Write .harness/evidence/M63zzzzzj/review-models.md: a table with one row per replayed review: run, call, the verdict recorded in the original run (and which model made it), gemma4:31b replay verdict, qwen3.8:27b replay verdict, agree/disagree, duration of each, and a one-line note on what each flagged. Summary counts (agreements, disagreements, each model vs the original). State how the replay differs from the original call (only the model field; non-determinism caveat).
- The helper lives at .harness/evidence/M63zzzzzj/replay-reviews.ts (bun) or .py, is resumable (skips replies already saved), and the report states how to run it.

Relevant Files:
- server/src/jobs/jobs.ts (read only), server/src/jobs/jobModel.ts (read only), server/scripts/ (test server, read only)
- .harness/evidence/e2e/<run dirs above>/jobs/*.json
- .harness/architecture.md lines ~40-60, ~155-165, ~735-755

Files Allowed To Change:
- .harness/evidence/M63zzzzzj/review-models.md (new)
- .harness/evidence/M63zzzzzj/replay-reviews.ts or .py (new)
- .harness/evidence/M63zzzzzj/replies/** (new)

Constraints:
- Report only. No product code, prompt or model setting changes; nothing switches.
- The owner's real server at 127.0.0.1:7789 is READ-ONLY: you may at most GET http://127.0.0.1:7789/v1/jobs to see whether it is busy (if it is running a job, note it in the report; replays share the model runtime). Never POST/PUT/DELETE to it. Do not start the fix-loop driver, the e2e test server, or the product server.
- Do not pull, delete or reconfigure models in Ollama.
- This environment backgrounds any shell call over ~180 s. Run ONE replay per foreground command (use a per-call timeout well under that, e.g. curl --max-time 170 or a fetch with abort), and let the resumable helper pick up where it left off on the next command. If a single call cannot finish within 170 s, record it as timed out in its reply file and the report and move on; never background a process.
- If you run low on context, return CONTINUE with a handoff note at .harness/evidence/M63zzzzzj/T3-handoff.md listing what is saved and what remains.
- Do not run the server test suite. No git add/commit/stash.

Tests:
(Note: the tree has pre-existing untracked files outside .harness/ from other sessions, e.g. reports/, server/fixtures/, server/src/jobs/orkerTurn.ts — not yours, do not touch them; the check below compares tracked changes against the baseline instead.)
cd /Users/ryankenny/Projects/CodingHarnessv2 && test -s .harness/evidence/M63zzzzzj/review-models.md && ls .harness/evidence/M63zzzzzj/replies | grep -c smr8pj && ls .harness/evidence/M63zzzzzj/replies | grep -c kx2of4 && for f in .harness/evidence/M63zzzzzj/replies/*.json; do python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$f" || exit 1; done && git diff --name-only 8add64d0 -- . ':!.harness' | (! grep .) && echo T3_OK

Return:
- Summary (agreement counts)
- Files changed
- Tests run
- Test result
- Unresolved issues
