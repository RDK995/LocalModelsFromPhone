TASK M63zzzzzze-C2 — correction for review cycle 1 OPTIONAL finding: replayVerdict names the gate refusal before the runner/model failure

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — reorder checks in one small pure function, with the test assertion stated below.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzze-rules.txt and follow it exactly (no commits, no git state changes, focused tests only, foreground, never touch 127.0.0.1:7789, never start the fix-loop driver).

Finding (read it): /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzze-cycle1.md, the "Severity: OPTIONAL" block (lines 46-50).

Context:
- server/scripts/e2e-replay.ts `replayVerdict(input)` (around lines 105-119) checks, in order: runner not passed, feature not done, refusals, model failures. When a refusal makes the run stop (the planted run), the verdict reason names the runner / scripted-model failure, not the gate.

Goal:
Move the refusals check to the FIRST position (before the runner check); keep its reason text exactly as today (`a gate refused a saved reply: gate ..., step ..., reason ...` plus "(and N more)"). Order after it unchanged: runner, feature not done, model failures, pass.

Then add a NEW test file server/scripts/e2e-replay-verdict.test.ts (do not edit existing test files) asserting: with runner `{pass:false, reason:"stopped at the first scripted-model failure: exhausted step worker turns"}`, featureState "stuck", one modelFailure, and one refusal `{gate:"check_failed", step:"worker turns", reason:"task 1: The unit check failed"}`, the verdict is pass false and reason contains "check_failed", "worker turns" and "The unit check failed", and does not contain "the runner did not pass". Red first, then green.

Relevant Requirements:
- M63zzzzzze-AC4 (verbatim): "Planted refusal: a test-only gate change makes the replay fail and list the gate, the step and the server's reason; a test of the refusal listing passes (AC243, FR244 (2))."

Acceptance Criteria:
- New test red before, green after (red output in your log).
- Existing tests in Tests pass unchanged; no existing test file edited.
- Planted replay exits non-zero and its replay.md first line now starts `FAIL e2e-word-count: a gate refused a saved reply: gate check_failed, step worker turns`.

Files Allowed To Change:
- server/scripts/e2e-replay.ts (replayVerdict only)
- server/scripts/e2e-replay-verdict.test.ts (new)
- .harness/evidence/e2e/replay-*/ (run folders the replay writes)
- .harness/evidence/M63zzzzzze-C2-worker.log (your validation log)

Constraints:
- .harness/e2e/known-good/ unchanged. No server/src change. Do not edit server/scripts/e2e-scripted-model.ts (another correction task is editing it at the same time).
- Run the replay as ONE foreground Bash call with timeout 600000. Use --out-dir /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/replay-M63zzzzzze-C2-planted.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-replay-verdict.test.ts scripts/e2e-replay.test.ts scripts/e2e-replay-planted.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-replay.ts --feature e2e-word-count --plant-refusal --out-dir /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/replay-M63zzzzzze-C2-planted

Return:
- Summary; Files changed; red output; Tests run (pass/fail counts, exit codes); planted replay exit and replay.md first line
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
