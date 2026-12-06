TASK M63zzzzzze-T2 — replay command: own test server on the scripted model, drive one feature through the e2e runner, write a result listing every refusal with gate, step and reason

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new script wiring existing pieces (scripted model, test server, runner) with a unit-test oracle for the listing and verdict.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzze-rules.txt and follow it exactly.

Context:
T1 (accepted, commit 0442289a) built server/scripts/e2e-scripted-model.ts: `loadKnownGood(dir)`, `classifyStep(manifest, req)`, `startScriptedModel(dir, { requestLog? })` -> `{ url, requests(), failures(), remaining(), stop() }`. Manifest `{ feature, steps: [{ step, match: { keys, text? }, replies: [file...], not_asked? }] }`; unexpected/exhausted steps are recorded in failures() as `{ kind: "unexpected"|"exhausted", step?, keys, detail }` and answered with HTTP 500. Read that file first. Then read server/scripts/e2e-dry-run.ts — it is the model for the wiring (freePort, start/stop of server/scripts/test-server.ts with temp homes and --ollama-url pointing at a fake model, the runner, writing a run folder). Read server/scripts/e2e-runner.ts runFeature/RunnerOptions/RunResult, featureFromFile, writeRunFolder, disputeLines/offLimitsLines (existing helpers that already pull lines out of job records — reuse their approach for event reading). Features file: .harness/e2e/test-features.json (featureFromFile(path, name)).
The saved replies for e2e-word-count are written in a LATER task (T3) under `.harness/e2e/known-good/e2e-word-count/`; they do not exist yet. This task builds and tests the command; it does not need the real replies.

Goal — new file server/scripts/e2e-replay.ts:
1. CLI: `bun scripts/e2e-replay.ts --feature <name> [--known-good <dir>] [--out-dir <folder>] [--max-ms <n>]`. Default known-good dir `<repo>/.harness/e2e/known-good/<name>/`; default out dir a new run folder `<repo>/.harness/evidence/e2e/replay-<newRunId()>/`; default max 15 minutes (AC243 bound).
2. It loads the manifest (loadKnownGood; a bad/missing folder is an immediate failure exit 1 with a clear message, nothing started), starts the scripted model with requestLog `<out>/model-requests.jsonl`, starts its OWN test server on a free loopback port that is neither 7789 nor 7799, in a fresh temp home (as e2e-dry-run.ts does), with --ollama-url = the scripted model url, then drives the feature with the e2e runner as a live run does (runFeature in-process or the runner CLI as the dry run does — your choice, say which). It passes NO real-server option, so nothing is sent to 127.0.0.1:7789. Always stops the test server and the scripted model in a finally, even on error.
3. After the run it reads the job and feature records from the test server (its API or its home's state files — say which) and builds the refusal list: every event in which a server gate refused/rejected a model reply (find the event kinds in server/src that record a refused reply — e.g. red gate, typecheck gate, plan/check validation, review rejection, scenario rejection; list in your return which event kinds you treat as refusals and where in server/src each is emitted). Each refusal: `{ gate, step, reason, job?, task?, at }` where gate = the gate/event name, reason = the server's own reason text verbatim, step = the scripted-model step name of the last model request served at or before the event time (from requests(); "unknown" if none).
4. Verdict: PASS only when the runner's result is pass AND the feature ended done AND the refusal list is empty AND the scripted model has no failures. Otherwise FAIL. Unused replies (remaining() > 0) are listed in the result but do not by themselves fail.
5. Writes into the out folder: `replay.json` `{ feature, pass, reason, durationMs, port, refusals: [...], modelFailures: [...], remaining: {...}, runner: { pass, reason, featureId } }` and `replay.md` (plain lines: PASS/FAIL, duration, then one line per refusal "gate <gate> | step <step> | reason <reason>", one line per model failure, then unused replies). Prints one final line `PASS <feature>: <reason>` or `FAIL <feature>: <reason>` and exits 0 on pass, 1 on fail.
6. Export the pure pieces so they are unit-testable without a server: at least `refusalsFrom(records, requests)` (records = the job/feature records as read; requests = scripted-model requests()) and `replayVerdict(input)` returning `{ pass, reason }`, and `writeReplayResult(outDir, result)`.

Relevant Requirements:
FR244 (2) (.harness/requirements.md 5124-5126), AC243 (7055-7058). Milestone criteria this task contributes to (verbatim):
- M63zzzzzze-AC3: "Replay passes: the replay command (exact command recorded) starts its own test server on the scripted model, drives e2e-word-count through the e2e runner and ends done with no refusal on the current code, in under 15 minutes (time in Evidence); no request reaches the owner's server 127.0.0.1:7789 (AC243, FR244 (2))."
- M63zzzzzze-AC4: "Planted refusal: a test-only gate change makes the replay fail and list the gate, the step and the server's reason; a test of the refusal listing passes (AC243, FR244 (2))."
(This task provides the command and the listing test; the real passing replay is T3, the planted refusal T4.)

Acceptance Criteria:
- New test file server/scripts/e2e-replay.test.ts (no real server, no network except a scripted model you start in-test if you want):
  (a) refusalsFrom on synthetic job records holding refusal events of at least two different gates gives one entry each with the gate, the server's reason verbatim, job/task, and the step attributed from a synthetic requests() list by time (including "unknown" when no request precedes it); non-refusal events give nothing;
  (b) replayVerdict: pass only for runner pass + feature done + no refusals + no model failures; each of the four failing conditions gives FAIL with a reason naming it (refusal reason names gate and step; model failure names kind and step/keys);
  (c) writeReplayResult writes replay.json with the fields above and replay.md with one "gate ... | step ... | reason ..." line per refusal;
  (d) the CLI with --known-good pointing at a missing folder exits 1 with a message naming the folder and starts nothing (spawn `bun scripts/e2e-replay.ts` in-test; it must return fast).
  (e) a port chooser test: the chosen port is never 7789 or 7799.
- Red first: write the test, run it, see it fail (record counts), then implement.

Files Allowed To Change:
- server/scripts/e2e-replay.ts (new)
- server/scripts/e2e-replay.test.ts (new)

Constraints:
- No server/src change at all in this task. Do not change e2e-runner.ts, test-server.ts, e2e-scripted-model.ts, fake-ollama.ts, e2e-stub-model.ts, e2e-dry-run.ts (if you truly need a new export from one of them, STOP and return BLOCKED naming it). No new dependencies. Short header comment citing FR244 (2) and the usage line.
- Do not run the replay command against a real feature end to end in this task (there are no replies yet).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-replay.test.ts scripts/e2e-scripted-model.test.ts scripts/e2e-dry-run.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (CLI flags, exports with signatures, in-process vs CLI runner choice, records source, red-run counts)
- The refusal event kinds treated as refusals, each with file:line in server/src where it is emitted
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
