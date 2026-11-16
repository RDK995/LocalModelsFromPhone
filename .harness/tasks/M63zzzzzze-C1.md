TASK M63zzzzzze-C1 — correction for review cycle 1 IMPORTANT finding: classifyStep must report a not_asked step whose text marker matches as unexpected, not fall back to the same-keys step without a marker

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a small isolated function with a stated input and output, and the test assertion stated below.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzze-rules.txt and follow it exactly (no commits, no git state changes, focused tests only, foreground, never touch 127.0.0.1:7789, never start the fix-loop driver).

Finding (read it): /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzze-cycle1.md, the "Severity: IMPORTANT" block (lines 40-44).

Context:
- server/scripts/e2e-scripted-model.ts `classifyStep(manifest, req)` (around lines 74-87). Today it filters key matches (keys equal AND (no text marker OR the marker is in the request text)), then DROPS not_asked steps, then prefers steps with a text marker. So a request whose text matches a not_asked step's marker (e.g. manifest step "feature checks rewrite", not_asked, text "The last answer was turned down") gets served by the same-keys asked step without a marker ("feature checks"), and later reads as `exhausted step "feature checks"`.

Goal:
Apply text precedence BEFORE the not_asked filter:
1. keyMatches as today.
2. If any keyMatch has a text marker (that matched), restrict the pool to those text-marked matches; otherwise the pool is all keyMatches.
3. If every step in the pool is not_asked (or the pool is empty), return `{ step: null, keys, detail }` with detail `unexpected step: keys "<keys>" match only not_asked step(s) <names>` (pool names) — or the existing "no step matches keys" text when there are no key matches at all.
4. Otherwise drop not_asked from the pool; if more than one remains -> the existing "ambiguous between" detail; else return that step.
Behaviour for every case the existing tests cover must be unchanged.

Then add a NEW test file server/scripts/e2e-scripted-model-notasked.test.ts (do not edit the existing e2e-scripted-model.test.ts) that:
- calls classifyStep directly with a manifest holding an asked step `{step:"checks", match:{keys:"feature,scenarios"}}` and a not_asked step `{step:"checks rewrite", match:{keys:"feature,scenarios", text:"The last answer was turned down"}, not_asked:true}`; a request with those format keys and a message containing "The last answer was turned down" must give step null and a detail containing "unexpected" and "checks rewrite"; the same request without that text must give step "checks".
- and, through startScriptedModel over a temp known-good folder (follow how e2e-scripted-model.test.ts builds folders and posts /api/chat), the texted request gets HTTP 500 and failures() holds one `kind: "unexpected"` entry whose detail names "checks rewrite".
Write the test first and see it fail (red), then fix (green).

Relevant Requirements:
- M63zzzzzze-AC2 (verbatim): "Scripted model: unit tests show it serving the saved replies by step in order, recording requests, and failing a replay that asks an unexpected or exhausted step, naming the step (AC243, FR244 (2))."

Acceptance Criteria:
- New test fails before the fix and passes after (record the red run output in your log).
- Existing tests in Tests pass unchanged; no existing test file edited.
- The default replay of the unchanged known-good replies still exits 0 PASS with refusals [] and modelFailures [].

Files Allowed To Change:
- server/scripts/e2e-scripted-model.ts (classifyStep only)
- server/scripts/e2e-scripted-model-notasked.test.ts (new)
- .harness/evidence/e2e/replay-*/ (run folder the replay writes)
- .harness/evidence/M63zzzzzze-C1-worker.log (your validation log)

Constraints:
- .harness/e2e/known-good/ unchanged. No server/src change. Do not edit server/scripts/e2e-replay.ts (another correction task is editing it at the same time).
- Run the replay as ONE foreground Bash call with timeout 600000.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-scripted-model-notasked.test.ts scripts/e2e-scripted-model.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-replay.ts --feature e2e-word-count

Return:
- Summary; Files changed; red output; Tests run (pass/fail counts, exit codes); replay exit, run folder, pass/reason line
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
