TASK

Goal:
When the red gate's dry run reports undefined steps on a step-definition attempt (server/src/jobs/jobs.ts, the `else` branch after `if (gate.ok)` around lines 1995-2015 where `previous = formatFailures(gate.failures, gate.output, 4000)`), the feedback for the next attempt (`previous`) additionally holds:
- an "Unmatched feature steps:" list, one `- <step>` line per distinct step the gate reported undefined (failures with kind "undefined", or kind "dry_run" whose detail says the step is undefined; use `failure.step`; deduplicate, keep order), using the same heading text "Unmatched feature steps:" as the step-matching check's message at ~1953; and
- LITERAL_SLASH_HINT (from stepDefinitions.ts) on its own line when any written step definition (the attempt's written step files' texts) holds a slash-only TypeScript expression. Add and export a small helper in server/src/jobs/stepDefinitions.ts, e.g. `writtenSlashOnly(texts: readonly string[], language: Language): boolean`, that uses `extractStepDefinitions` + the existing `slashOnlyUnmodelled`.
Append these after the formatted failures (do not let the 4000-char truncation cut them off). When the gate reports no undefined step, `previous` is exactly as today. Nothing else changes: the 4 attempts, the stuck reason, stepsTried, the red_gate event detail, FR131's send-back, the review, the gate's pass/fail rule.

Relevant Requirements:
FR146 (2) and (4) in .harness/requirements.md (~lines 1798-1829). Diagnosis: .harness/evidence/e2e/2026-11-07T19-36-53-905Z-0yexq1/diagnosis.md ("Proposed fix", second part).

Acceptance Criteria:
- M63zz-AC3: new tests in server/src/http/jobsRedGate.test.ts inside describe("step definitions and the red gate"), modelled on the existing "a retry succeeds: the second request carries the first attempt's gate failure" test and the M63zr-AC3 tests:
  (i) first reply = a step file with `Then("something (unrelated)", ...)` (parentheses keep the step-matching check silent, as the existing `reachesGateUndefined` fixture does) PLUS a slash-only definition such as `Then("an a/b thing", ...)`, second reply `good` -> the gate event for attempt 1 reports undefined; the second request's last user message contains "Unmatched feature steps", the line `the greeting shouts "HELLO, ANN!"` (the undefined step), and LITERAL_SLASH_HINT; attempt 2 passes.
  (ii) first reply = existing `reachesGateUndefined`, second `good` -> second message contains "Unmatched feature steps" and the undefined step, and does NOT contain LITERAL_SLASH_HINT.
  Name both with "M63zz-AC3". Existing tests (4 attempts -> stuck, the stuck reason text, "a retry succeeds") pass unchanged.
- A unit test in server/src/jobs/stepDefinitions.test.ts for the new helper (true for a TS file with `Then("a/b x", ...)`, false for `{string}`-only, `(…)`-holding or Python definitions). Name with "M63zz".
- No existing expect line in any test file changes.

Relevant Files:
- server/src/jobs/jobs.ts (~1925-2020; import line 28)
- server/src/jobs/stepDefinitions.ts (unmatchedNewSteps, slashOnlyUnmodelled, LITERAL_SLASH_HINT ~415-470)
- server/src/jobs/redGate.ts (GateFailure kinds), redGateTypescript.ts ~231 and ~271, redGatePython.ts ~251 and ~297 (how undefined steps are reported; read only)
- server/src/http/jobsRedGate.test.ts
- server/src/jobs/stepDefinitions.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.ts
- server/src/http/jobsRedGate.test.ts (additions only)
- server/src/jobs/stepDefinitions.test.ts (additions only)

Constraints:
- Previous task (T1, already committed) changed unmatchedNewSteps so slash-only TS expressions match only by Cucumber alternation; build on the current code.
- Follow existing repository patterns; Red -> Green -> Refactor.
- Do not change unrelated behaviour. No new dependencies. Do not weaken tests; no existing expect line may change - if one would need to, STOP and return BLOCKED naming it.
- Do not touch .harness/evidence, do not commit, never git stash/reset/restore/checkout/clean. Do not start or restart any server; never touch 127.0.0.1:7789.
- Do not run the full test suite. Foreground only.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts src/http/jobsRedGate.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
