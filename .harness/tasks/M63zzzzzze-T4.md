TASK M63zzzzzze-T4 — planted refusal: a test-only gate change makes the replay fail and list the gate, the step and the server's reason, with a test

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a test-only seam plus a test over an existing replay command and an existing refusal listing (T2); bounded, with a clear oracle (the replay's exit and replay.json).

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzze-rules.txt and follow it exactly.

Context:
- T1 (0442289a) server/scripts/e2e-scripted-model.ts; T2 (349adc5d) server/scripts/e2e-replay.ts: `bun scripts/e2e-replay.ts --feature <name> [--known-good <dir>] [--out-dir <folder>] [--max-ms <n>]`, own test server on a free port (never 7789/7799) in a temp home, writes replay.json / replay.md / model-requests.jsonl to the run folder, exports refusalsFrom(records, requests), replayVerdict(input), writeReplayResult(outDir, result), replayPort(probe?). Refusal kinds read from job events (plan_rejected, proposal_rejected, red_test_send_back, checks_sent_back, check_failed, off_limits_block, ...; red_gate/scenario_review/step_definition_review only when not "passed"). Each refusal lists gate, step and the server's reason.
- T3 (4a805573) saved known-good replies under .harness/e2e/known-good/e2e-word-count/ (manifest.json + 14 reply files); `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count` now exits 0, PASS in about 7.4 s, refusals [].
- The replay starts the server through server/scripts/test-server.ts in its own temp home.

Goal:
Plant a WRONG refusal by a test-only GATE change (not a changed reply — the saved replies stay byte-for-byte unchanged), so that the same replay of the same known-good replies FAILS, and replay.json / replay.md list that refusal with its gate (event kind), the step and the server's reason. Then a new test proves it.

Choose the seam in this order of preference, and say in your return which you used and why the earlier ones were not possible:
1. No server/src change: a test-only rule set only inside the replay's own temp home or test server start-up (e.g. an existing server configuration or setting that makes a real gate refuse the known-good red test or green code), switched on by a replay option or env var that only tests set, e.g. `--plant-refusal <name>` or `E2E_REPLAY_PLANT_REFUSAL=1`.
2. Only if 1 is impossible: a test hook in ONE server/src gate file, inert unless a test-only env var (e.g. `HARNESS_TEST_PLANT_REFUSAL`) is set, which makes that gate refuse with a clear reason such as "planted test refusal". It must not change behaviour when the env var is unset, and you add a test showing it is inert when unset. Never ship a rule that could fire in the real app.
Do not change any prompt text or reply schema. Do not touch kits/.

Then write a NEW test file server/scripts/e2e-replay-planted.test.ts that runs the replay (in-process or as a subprocess, with its own --out-dir under a temp folder) with the plant switched on and asserts: non-zero exit / pass false; refusals has at least one entry whose gate equals the planted gate's event kind, whose step is the expected step, and whose reason contains the planted reason text; replay.md lists them. Keep it under ~60 s. If seam 2 was used, the same file (or a second new test file) shows the hook inert when the env var is unset.

Relevant Requirements:
FR244 (2) (.harness/requirements.md 5124-5126), FR244 (4) (5117-5130), AC243 (7055-7058). Milestone criteria (verbatim):
- M63zzzzzze-AC4: "Planted refusal: a test-only gate change makes the replay fail and list the gate, the step and the server's reason; a test of the refusal listing passes (AC243, FR244 (2))."
- M63zzzzzze-AC5: "No server/src behaviour change from Baseline (test hooks only); existing test assertions unchanged; FR221 gate corpus passes; server typecheck and the focused groups pass with counts recorded (AC243, FR244 (4))."

Acceptance Criteria:
- With the plant on, the replay of the unchanged e2e-word-count replies fails, and its replay.json lists the planted refusal (gate, step, reason). Record the exact command and the run folder.
- Without the plant, `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count` still exits 0 PASS (refusals []).
- New test(s) pass; existing tests in the Tests list still pass; no existing expect line changed (existing test files only gain lines, if touched at all — prefer not to touch them).
- No server/src change unless seam 2, and then only the one inert hook.

Files Allowed To Change:
- server/scripts/e2e-replay.ts (additive: the plant option and its wiring)
- server/scripts/test-server.ts (additive only, and only if the plant needs a start-up option there)
- server/scripts/e2e-replay-planted.test.ts (new)
- ONE server/src gate file — only under seam 2, with the inert env-var hook — and one new test file next to it for the inert check
- .harness/evidence/e2e/replay-*/ (run folders the replay writes)
- .harness/evidence/M63zzzzzze-T4-worker.log (your validation log)

Constraints:
- The saved replies under .harness/e2e/known-good/ must not change.
- Run each replay as ONE foreground Bash call with timeout 600000; never background, never poll, never start a second copy; never touch 127.0.0.1:7789; never start the fix-loop driver.
- If you near your context limit with work remaining, write .harness/tasks/M63zzzzzze-T4-handoff.md and return CONTINUE.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-replay-planted.test.ts scripts/e2e-replay.test.ts scripts/e2e-scripted-model.test.ts scripts/test-server.test.ts (plus the new inert-hook test file if seam 2)
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-replay.ts --feature e2e-word-count

Return:
- Summary (seam used and why; plant switch; planted gate, step and reason)
- Planted run: command, exit, run folder, the refusal entry from replay.json verbatim
- Unplanted run: command, exit, run folder, durationMs
- Files changed
- Tests run (pass/fail counts)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
